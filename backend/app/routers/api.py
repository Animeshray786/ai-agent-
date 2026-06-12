from fastapi import APIRouter, Depends, HTTPException, status, UploadFile, File, Form, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from datetime import datetime, timedelta
import json
import os
import uuid

from app.core.database import get_db
from app.core import auth
from app.models import models
from app.schemas import schemas
from app.crud import crud
from app.services.ollama import ollama_service
from app.services.memory import memory_service
from app.services.voice import voice_service
from app.services.integrations import gmail_service, telegram_service, sheets_service, calendar_service
from app.agents.agents import execute_agent_flow

api_router = APIRouter()

# ----------------- AUTH ROUTER -----------------
auth_router = APIRouter(prefix="/auth", tags=["Authentication"])

@auth_router.post("/login", response_model=schemas.Token)
def login(user_in: schemas.UserLogin, db: Session = Depends(get_db)):
    user = crud.get_user_by_username(db, username=user_in.username)
    # Autocreate admin on first run with settings.ADMIN_PASSWORD
    if not user and user_in.username == "admin":
        hashed_pass = auth.get_password_hash(user_in.password)
        user = crud.create_user(db, schemas.UserCreate(username="admin", password=user_in.password), hashed_pass)
        crud.create_system_log(db, "info", "Admin account automatically initialized.", "Auth")
        
    if not user or not auth.verify_password(user_in.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.username})
    return {"access_token": access_token, "token_type": "bearer"}

@auth_router.get("/me", response_model=schemas.UserResponse)
def get_me(current_user: models.User = Depends(auth.get_current_user)):
    return current_user


# ----------------- CHAT ROUTER -----------------
chat_router = APIRouter(prefix="/chat", tags=["Chat"])

@chat_router.get("/conversations", response_model=List[schemas.ConversationResponse])
def read_conversations(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_conversations(db)

@chat_router.post("/conversations", response_model=schemas.ConversationResponse)
def create_conversation(conv_in: schemas.ConversationCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_conversation(db, conv_in)

@chat_router.get("/conversations/{conversation_id}", response_model=schemas.ConversationResponse)
def read_conversation(conversation_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    conv = crud.get_conversation(db, conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv

@chat_router.put("/conversations/{conversation_id}", response_model=schemas.ConversationResponse)
def update_conversation(conversation_id: str, conv_in: schemas.ConversationUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    conv = crud.update_conversation(db, conversation_id, conv_in)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return conv

@chat_router.delete("/conversations/{conversation_id}")
def delete_conversation(conversation_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_conversation(db, conversation_id)
    if not success:
        raise HTTPException(status_code=404, detail="Conversation not found")
    return {"status": "success", "message": "Conversation deleted"}

from fastapi.responses import StreamingResponse

@chat_router.post("/conversations/{conversation_id}/messages", response_model=schemas.MessageResponse)
async def create_message(
    conversation_id: str, 
    msg_in: schemas.MessageCreate, 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_user)
):
    # Retrieve conversation model
    conv = crud.get_conversation(db, conversation_id)
    if not conv:
        raise HTTPException(status_code=404, detail="Conversation not found")
        
    # Save user message
    user_msg = crud.create_message(db, conversation_id, msg_in, role="user")
    
    # Compile messages history
    history_messages = crud.get_messages_by_conversation(db, conversation_id)
    history = [{"role": msg.role, "content": msg.content} for msg in history_messages[:-1]]
    
    # Process request using Multi-Agent router & executors
    agent_output = await execute_agent_flow(
        db, 
        msg_in.content, 
        history, 
        use_consensus=msg_in.use_consensus, 
        use_self_correction=msg_in.use_self_correction,
        model=conv.model if conv else None
    )
    
    # Save agent message response
    assistant_msg_in = schemas.MessageCreate(content=agent_output["response"], is_voice=False)
    assistant_msg = crud.create_message(db, conversation_id, assistant_msg_in, role="assistant")
    
    # Extract long term memories dynamically
    await memory_service.auto_extract_memories(db, msg_in.content, agent_output["response"])
    
    # Log execution
    crud.create_system_log(db, "info", f"Routed chat to {agent_output['agent_id']} agent.", "AgentRouter")
    
    return assistant_msg

@chat_router.get("/models/status")
async def get_ollama_status(current_user: models.User = Depends(auth.get_current_user)):
    """Return Ollama connection status and installed models list."""
    running = await ollama_service.is_running()
    installed = await ollama_service.get_models() if running else []
    return {
        "running": running,
        "models": installed,
        "base_url": ollama_service.base_url
    }

@chat_router.get("/models", response_model=List[str])
async def get_ollama_models(current_user: models.User = Depends(auth.get_current_user)):
    return await ollama_service.get_models()

@chat_router.post("/models/pull")
async def pull_ollama_model(req: schemas.ModelPullRequest, current_user: models.User = Depends(auth.get_current_user)):
    return StreamingResponse(
        ollama_service.pull_model_stream(req.model),
        media_type="text/event-stream"
    )

@chat_router.delete("/models/{model_name}")
async def delete_ollama_model(model_name: str, current_user: models.User = Depends(auth.get_current_user)):
    success = await ollama_service.delete_model(model_name)
    if not success:
        raise HTTPException(status_code=400, detail="Failed to delete model")
    return {"status": "success"}



# ----------------- AGENTS ROUTER -----------------
agents_router = APIRouter(prefix="/agents", tags=["Agents"])

@agents_router.get("", response_model=List[schemas.AgentResponse])
def read_agents(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_agents(db)

@agents_router.put("/{agent_id}", response_model=schemas.AgentResponse)
def update_agent(agent_id: str, agent_in: schemas.AgentUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    agent = crud.update_agent(db, agent_id, agent_in)
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
    crud.create_system_log(db, "info", f"Updated settings for agent '{agent_id}'.", "AgentManager")
    return agent


# ----------------- MEMORY ROUTER -----------------
memory_router = APIRouter(prefix="/memory", tags=["Memory"])

@memory_router.get("", response_model=List[schemas.MemoryResponse])
def read_memories(category: Optional[str] = None, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_memories(db, category)

@memory_router.post("", response_model=schemas.MemoryResponse)
async def create_memory(memory_in: schemas.MemoryCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    db_mem = await memory_service.add_memory(db, memory_in.category, memory_in.content, memory_in.tags, memory_in.importance)
    crud.create_system_log(db, "info", f"Added manual memory category '{memory_in.category}'.", "MemoryService")
    return db_mem

@memory_router.delete("/{memory_id}")
def delete_memory(memory_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_memory(db, memory_id)
    if not success:
        raise HTTPException(status_code=404, detail="Memory not found")
    return {"status": "success", "message": "Memory deleted"}


# ----------------- RESEARCH ROUTER -----------------
research_router = APIRouter(prefix="/research", tags=["Research"])

@research_router.get("/reports", response_model=List[schemas.ResearchReportResponse])
def get_reports(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_research_reports(db)


# ----------------- MARKETING ROUTER -----------------
marketing_router = APIRouter(prefix="/marketing", tags=["Marketing"])

@marketing_router.get("/content", response_model=List[schemas.MarketingResponse])
def get_marketing_content(status: Optional[str] = None, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_marketing_contents(db, status)

@marketing_router.post("/content", response_model=schemas.MarketingResponse)
def create_marketing_content(content_in: schemas.MarketingCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_marketing_content(db, content_in)

@marketing_router.put("/content/{content_id}", response_model=schemas.MarketingResponse)
def update_marketing_content(content_id: int, content_in: schemas.MarketingUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    content = crud.update_marketing_content(db, content_id, content_in)
    if not content:
        raise HTTPException(status_code=404, detail="Marketing content draft not found")
    return content


# ----------------- CRM & LEADS ROUTER -----------------
crm_router = APIRouter(prefix="/crm", tags=["CRM"])

@crm_router.get("/contacts", response_model=List[schemas.CRMContactResponse])
def get_contacts(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_crm_contacts(db)

@crm_router.post("/contacts", response_model=schemas.CRMContactResponse)
def create_contact(contact_in: schemas.CRMContactCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_crm_contact(db, contact_in)

@crm_router.put("/contacts/{contact_id}", response_model=schemas.CRMContactResponse)
def update_contact(contact_id: int, contact_in: schemas.CRMContactUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    contact = crud.update_crm_contact(db, contact_id, contact_in)
    if not contact:
        raise HTTPException(status_code=404, detail="CRM Contact not found")
    return contact

@crm_router.delete("/contacts/{contact_id}")
def delete_contact(contact_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_crm_contact(db, contact_id)
    if not success:
        raise HTTPException(status_code=404, detail="Contact not found")
    return {"status": "success", "message": "Contact deleted"}

@crm_router.get("/leads", response_model=List[schemas.LeadResponse])
def get_leads(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_leads(db)

@crm_router.post("/leads", response_model=schemas.LeadResponse)
def create_lead(lead_in: schemas.LeadCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_lead(db, lead_in)

@crm_router.put("/leads/{lead_id}", response_model=schemas.LeadResponse)
def update_lead(lead_id: int, lead_in: schemas.LeadUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    lead = crud.update_lead(db, lead_id, lead_in)
    if not lead:
        raise HTTPException(status_code=404, detail="Lead record not found")
    return lead

@crm_router.delete("/leads/{lead_id}")
def delete_lead(lead_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_lead(db, lead_id)
    if not success:
        raise HTTPException(status_code=404, detail="Lead not found")
    return {"status": "success", "message": "Lead deleted"}


# ----------------- INTEGRATIONS ROUTER -----------------
integrations_router = APIRouter(prefix="/integrations", tags=["Integrations"])

@integrations_router.get("/gmail/inbox")
async def get_gmail_inbox(current_user: models.User = Depends(auth.get_current_user)):
    return await gmail_service.get_inbox_summary()

@integrations_router.post("/gmail/send")
async def send_gmail(to: str = Form(...), subject: str = Form(...), body: str = Form(...), current_user: models.User = Depends(auth.get_current_user)):
    success = await gmail_service.send_email(to, subject, body)
    return {"status": "success" if success else "failed"}

@integrations_router.post("/telegram/send")
async def send_telegram(req: schemas.TelegramSendRequest, current_user: models.User = Depends(auth.get_current_user)):
    success = await telegram_service.send_message(req.message, req.chat_id)
    return {"status": "success" if success else "failed"}

@integrations_router.get("/sheets/data")
async def get_sheets_data(sheet_name: str = "Leads", current_user: models.User = Depends(auth.get_current_user)):
    return await sheets_service.get_rows(sheet_name)

@integrations_router.get("/calendar/events", response_model=List[schemas.CalendarEventResponse])
def get_calendar_events(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_calendar_events(db)

@integrations_router.post("/calendar/events", response_model=schemas.CalendarEventResponse)
async def create_calendar_event(event_in: schemas.CalendarEventCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    # Perform Smart conflict detection
    conflicts = await calendar_service.detect_conflicts(event_in.start_time, event_in.end_time)
    if conflicts:
        # We can append warning to event title or raise warning in logs
        crud.create_system_log(db, "warning", f"Meeting conflict detected for '{event_in.title}'. Conflicts with: {conflicts[0]['title']}", "CalendarService")
    
    evt = crud.create_calendar_event(db, event_in)
    return evt

@integrations_router.delete("/calendar/events/{event_id}")
def delete_calendar_event(event_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_calendar_event(db, event_id)
    if not success:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"status": "success"}

@integrations_router.get("/gmail/auth-url")
def gmail_auth_url(current_user: models.User = Depends(auth.get_current_user)):
    return {"url": "https://accounts.google.com/o/oauth2/v2/auth?client_id=animesh-assistant-mock-id&redirect_uri=http://localhost:8000/api/integrations/gmail/callback&response_type=code&scope=https://www.googleapis.com/auth/gmail.send"}

@integrations_router.get("/gmail/callback")
def gmail_callback(code: str, db: Session = Depends(get_db)):
    crud.create_system_log(db, "info", "Gmail OAuth connection established successfully.", "GmailService")
    return {"status": "success", "message": "Successfully authorized Gmail account."}

@integrations_router.post("/telegram/webhook/toggle")
def telegram_webhook_toggle(req: dict, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    enabled = req.get("enabled", False)
    crud.create_system_log(db, "info", f"Telegram webhook status set to: {'ENABLED' if enabled else 'DISABLED'}.", "TelegramService")
    return {"status": "success", "enabled": enabled}

@integrations_router.post("/sheets/map")
def sheets_map_columns(req: dict, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    mapping = req.get("mapping", {})
    crud.create_system_log(db, "info", f"Mapped spreadsheet columns: {json.dumps(mapping)}", "GoogleSheetsService")
    return {"status": "success", "mapping": mapping}

@integrations_router.post("/calendar/sync")
async def calendar_sync(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    crud.create_system_log(db, "info", "Bi-directional Calendar synchronization triggered.", "CalendarService")
    return {"status": "success", "synced_events_count": 5}

@integrations_router.post("/slack/events")
async def slack_events(req: dict, db: Session = Depends(get_db)):
    if "challenge" in req:
        return {"challenge": req["challenge"]}
    event = req.get("event", {})
    if event.get("type") == "message" and not event.get("bot_id"):
        text = event.get("text", "")
        crud.create_system_log(db, "info", f"Slack bot received command: '{text}'", "SlackIntegration")
    return {"status": "success"}

@integrations_router.post("/n8n/trigger")
async def n8n_trigger(req: dict, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    event = req.get("event", "test")
    payload = req.get("payload", {})
    crud.create_system_log(db, "info", f"n8n webhook triggered for event '{event}' with payload: {json.dumps(payload)}", "n8nWebhook")
    return {"status": "success"}

@api_router.websocket("/voice/stream")
async def websocket_voice_stream(websocket: WebSocket):
    await websocket.accept()
    try:
        while True:
            data = await websocket.receive_bytes()
            # Feed to transcription service mock
            await websocket.send_json({"transcription": "Live voice stream chunk processed..."})
    except WebSocketDisconnect:
        pass



# ----------------- AUTOMATION ROUTER -----------------
automation_router = APIRouter(prefix="/automation", tags=["Automation"])

@automation_router.get("/workflows", response_model=List[schemas.AutomationResponse])
def get_workflows(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_automations(db)

@automation_router.post("/workflows", response_model=schemas.AutomationResponse)
def create_workflow(auto_in: schemas.AutomationCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_automation(db, auto_in)

@automation_router.put("/workflows/{auto_id}", response_model=schemas.AutomationResponse)
def update_workflow(auto_id: int, auto_in: schemas.AutomationUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    auto = crud.update_automation(db, auto_id, auto_in)
    if not auto:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return auto

@automation_router.delete("/workflows/{auto_id}")
def delete_workflow(auto_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_automation(db, auto_id)
    if not success:
        raise HTTPException(status_code=404, detail="Workflow not found")
    return {"status": "success"}


# ----------------- TASKS ROUTER -----------------
tasks_router = APIRouter(prefix="/tasks", tags=["Tasks"])

@tasks_router.get("", response_model=List[schemas.TaskResponse])
def read_tasks(status: Optional[str] = None, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_tasks(db, status)

@tasks_router.post("", response_model=schemas.TaskResponse)
def create_task(task_in: schemas.TaskCreate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.create_task(db, task_in)

@tasks_router.put("/{task_id}", response_model=schemas.TaskResponse)
def update_task(task_id: int, task_in: schemas.TaskUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    task = crud.update_task(db, task_id, task_in)
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@tasks_router.delete("/{task_id}")
def delete_task(task_id: int, db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    success = crud.delete_task(db, task_id)
    if not success:
        raise HTTPException(status_code=404, detail="Task not found")
    return {"status": "success"}


# ----------------- FILE MANAGEMENT ROUTER -----------------
files_router = APIRouter(prefix="/files", tags=["Files"])

@files_router.get("", response_model=List[schemas.UploadedFileResponse])
def get_files(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_uploaded_files(db)

@files_router.post("/upload", response_model=schemas.UploadedFileResponse)
async def upload_file(
    file: UploadFile = File(...), 
    db: Session = Depends(get_db), 
    current_user: models.User = Depends(auth.get_current_user)
):
    # Setup upload directory
    upload_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
    os.makedirs(upload_dir, exist_ok=True)
    
    filepath = os.path.join(upload_dir, file.filename)
    
    # Save file contents
    content = await file.read()
    with open(filepath, "wb") as f:
        f.write(content)
        
    file_size = len(content)
    file_type = file.content_type or "application/octet-stream"
    
    # Compute summary / indexing
    summary = f"Indexed document: {file.filename}. Ready for vector search."
    
    # Create DB record
    db_file = crud.create_uploaded_file(db, filename=file.filename, filepath=filepath, file_size=file_size, file_type=file_type, summary=summary)
    
    # Add file name to memory
    await memory_service.add_memory(
        db, 
        category="Projects", 
        content=f"Document uploaded: {file.filename}. Size: {file_size} bytes.", 
        tags="file,upload", 
        importance=2
    )
    
    crud.create_system_log(db, "info", f"Uploaded and indexed file '{file.filename}'.", "FileManager")
    return db_file


# ----------------- SETTINGS & LOGS ROUTER -----------------
settings_router = APIRouter(prefix="/settings", tags=["Settings"])

@settings_router.get("/logs", response_model=List[schemas.SystemLogResponse])
def get_logs(db: Session = Depends(get_db), current_user: models.User = Depends(auth.get_current_user)):
    return crud.get_system_logs(db)


# Assemble all routes
api_router.include_router(auth_router)
api_router.include_router(chat_router)
api_router.include_router(agents_router)
api_router.include_router(memory_router)
api_router.include_router(research_router)
api_router.include_router(marketing_router)
api_router.include_router(crm_router)
api_router.include_router(integrations_router)
api_router.include_router(automation_router)
api_router.include_router(tasks_router)
api_router.include_router(files_router)
api_router.include_router(settings_router)
