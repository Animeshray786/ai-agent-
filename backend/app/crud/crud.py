from sqlalchemy.orm import Session
from app.models import models
from app.schemas import schemas
from datetime import datetime
from typing import List, Optional

# User CRUD
def get_user_by_username(db: Session, username: str) -> Optional[models.User]:
    return db.query(models.User).filter(models.User.username == username).first()

def create_user(db: Session, user_in: schemas.UserCreate, password_hash: str) -> models.User:
    db_user = models.User(username=user_in.username, password_hash=password_hash)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# Conversation CRUD
def get_conversations(db: Session, skip: int = 0, limit: int = 100) -> List[models.Conversation]:
    return db.query(models.Conversation).order_by(models.Conversation.is_pinned.desc(), models.Conversation.updated_at.desc()).offset(skip).limit(limit).all()

def get_conversation(db: Session, conversation_id: str) -> Optional[models.Conversation]:
    return db.query(models.Conversation).filter(models.Conversation.id == conversation_id).first()

def create_conversation(db: Session, conv_in: schemas.ConversationCreate) -> models.Conversation:
    db_conv = models.Conversation(
        id=conv_in.id,
        title=conv_in.title,
        model=conv_in.model,
        folder_name=conv_in.folder_name
    )
    db.add(db_conv)
    db.commit()
    db.refresh(db_conv)
    return db_conv

def update_conversation(db: Session, conversation_id: str, conv_in: schemas.ConversationUpdate) -> Optional[models.Conversation]:
    db_conv = get_conversation(db, conversation_id)
    if not db_conv:
        return None
    for key, value in conv_in.model_dump(exclude_unset=True).items():
        setattr(db_conv, key, value)
    db.commit()
    db.refresh(db_conv)
    return db_conv

def delete_conversation(db: Session, conversation_id: str) -> bool:
    db_conv = get_conversation(db, conversation_id)
    if not db_conv:
        return False
    db.delete(db_conv)
    db.commit()
    return True

# Message CRUD
def get_messages_by_conversation(db: Session, conversation_id: str) -> List[models.Message]:
    return db.query(models.Message).filter(models.Message.conversation_id == conversation_id).order_by(models.Message.created_at.asc()).all()

def create_message(db: Session, conversation_id: str, message_in: schemas.MessageCreate, role: str) -> models.Message:
    db_message = models.Message(
        conversation_id=conversation_id,
        role=role,
        content=message_in.content,
        is_voice=message_in.is_voice,
        attachment_url=message_in.attachment_url
    )
    db.add(db_message)
    # Update conversation's updated_at field
    db_conv = get_conversation(db, conversation_id)
    if db_conv:
        db_conv.updated_at = datetime.utcnow()
    db.commit()
    db.refresh(db_message)
    return db_message

# Memory CRUD
def get_memories(db: Session, category: Optional[str] = None, skip: int = 0, limit: int = 100) -> List[models.Memory]:
    query = db.query(models.Memory)
    if category:
        query = query.filter(models.Memory.category == category)
    return query.order_by(models.Memory.created_at.desc()).offset(skip).limit(limit).all()

def create_memory(db: Session, memory_in: schemas.MemoryCreate, vector_id: Optional[str] = None) -> models.Memory:
    db_memory = models.Memory(
        category=memory_in.category,
        content=memory_in.content,
        tags=memory_in.tags,
        importance=memory_in.importance,
        vector_id=vector_id
    )
    db.add(db_memory)
    db.commit()
    db.refresh(db_memory)
    return db_memory

def delete_memory(db: Session, memory_id: int) -> bool:
    db_memory = db.query(models.Memory).filter(models.Memory.id == memory_id).first()
    if not db_memory:
        return False
    db.delete(db_memory)
    db.commit()
    return True

# Agent CRUD
def get_agents(db: Session) -> List[models.Agent]:
    return db.query(models.Agent).all()

def get_agent(db: Session, agent_id: str) -> Optional[models.Agent]:
    return db.query(models.Agent).filter(models.Agent.id == agent_id).first()

def create_agent(db: Session, agent_in: schemas.AgentCreate) -> models.Agent:
    db_agent = models.Agent(
        id=agent_in.id,
        name=agent_in.name,
        system_prompt=agent_in.system_prompt,
        capabilities=agent_in.capabilities,
        temperature=agent_in.temperature
    )
    db.add(db_agent)
    db.commit()
    db.refresh(db_agent)
    return db_agent

def update_agent(db: Session, agent_id: str, agent_in: schemas.AgentUpdate) -> Optional[models.Agent]:
    db_agent = get_agent(db, agent_id)
    if not db_agent:
        return None
    for key, value in agent_in.model_dump(exclude_unset=True).items():
        setattr(db_agent, key, value)
    db.commit()
    db.refresh(db_agent)
    return db_agent

# Task CRUD
def get_tasks(db: Session, status: Optional[str] = None, skip: int = 0, limit: int = 100) -> List[models.Task]:
    query = db.query(models.Task)
    if status:
        query = query.filter(models.Task.status == status)
    return query.order_by(models.Task.due_date.asc()).offset(skip).limit(limit).all()

def create_task(db: Session, task_in: schemas.TaskCreate) -> models.Task:
    db_task = models.Task(
        title=task_in.title,
        description=task_in.description,
        status=task_in.status,
        due_date=task_in.due_date,
        priority=task_in.priority,
        agent_id=task_in.agent_id
    )
    db.add(db_task)
    db.commit()
    db.refresh(db_task)
    return db_task

def update_task(db: Session, task_id: int, task_in: schemas.TaskUpdate) -> Optional[models.Task]:
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not db_task:
        return None
    for key, value in task_in.model_dump(exclude_unset=True).items():
        setattr(db_task, key, value)
    db.commit()
    db.refresh(db_task)
    return db_task

def delete_task(db: Session, task_id: int) -> bool:
    db_task = db.query(models.Task).filter(models.Task.id == task_id).first()
    if not db_task:
        return False
    db.delete(db_task)
    db.commit()
    return True

# Automation CRUD
def get_automations(db: Session) -> List[models.Automation]:
    return db.query(models.Automation).all()

def create_automation(db: Session, auto_in: schemas.AutomationCreate) -> models.Automation:
    db_auto = models.Automation(
        name=auto_in.name,
        trigger_type=auto_in.trigger_type,
        trigger_config=auto_in.trigger_config,
        action_type=auto_in.action_type,
        action_config=auto_in.action_config
    )
    db.add(db_auto)
    db.commit()
    db.refresh(db_auto)
    return db_auto

def update_automation(db: Session, auto_id: int, auto_in: schemas.AutomationUpdate) -> Optional[models.Automation]:
    db_auto = db.query(models.Automation).filter(models.Automation.id == auto_id).first()
    if not db_auto:
        return None
    for key, value in auto_in.model_dump(exclude_unset=True).items():
        setattr(db_auto, key, value)
    db.commit()
    db.refresh(db_auto)
    return db_auto

def delete_automation(db: Session, auto_id: int) -> bool:
    db_auto = db.query(models.Automation).filter(models.Automation.id == auto_id).first()
    if not db_auto:
        return False
    db.delete(db_auto)
    db.commit()
    return True

# Research Report CRUD
def get_research_reports(db: Session, skip: int = 0, limit: int = 50) -> List[models.ResearchReport]:
    return db.query(models.ResearchReport).order_by(models.ResearchReport.created_at.desc()).offset(skip).limit(limit).all()

def create_research_report(db: Session, report_in: schemas.ResearchRequest, content: str, sources: Optional[str] = None) -> models.ResearchReport:
    db_report = models.ResearchReport(
        query=report_in.query,
        report_type=report_in.report_type,
        content=content,
        sources=sources
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)
    return db_report

# Marketing Content CRUD
def get_marketing_contents(db: Session, status: Optional[str] = None) -> List[models.MarketingContent]:
    query = db.query(models.MarketingContent)
    if status:
        query = query.filter(models.MarketingContent.status == status)
    return query.order_by(models.MarketingContent.created_at.desc()).all()

def create_marketing_content(db: Session, content_in: schemas.MarketingCreate) -> models.MarketingContent:
    db_content = models.MarketingContent(
        platform=content_in.platform,
        content_type=content_in.content_type,
        text_content=content_in.text_content,
        scheduled_time=content_in.scheduled_time,
        status=content_in.status
    )
    db.add(db_content)
    db.commit()
    db.refresh(db_content)
    return db_content

def update_marketing_content(db: Session, content_id: int, content_in: schemas.MarketingUpdate) -> Optional[models.MarketingContent]:
    db_content = db.query(models.MarketingContent).filter(models.MarketingContent.id == content_id).first()
    if not db_content:
        return None
    for key, value in content_in.model_dump(exclude_unset=True).items():
        setattr(db_content, key, value)
    db.commit()
    db.refresh(db_content)
    return db_content

# CRM Contact CRUD
def get_crm_contacts(db: Session, skip: int = 0, limit: int = 100) -> List[models.CRMContact]:
    return db.query(models.CRMContact).order_by(models.CRMContact.name.asc()).offset(skip).limit(limit).all()

def create_crm_contact(db: Session, contact_in: schemas.CRMContactCreate) -> models.CRMContact:
    db_contact = models.CRMContact(
        name=contact_in.name,
        email=contact_in.email,
        phone=contact_in.phone,
        company=contact_in.company,
        tags=contact_in.tags,
        notes=contact_in.notes,
        status=contact_in.status
    )
    db.add(db_contact)
    db.commit()
    db.refresh(db_contact)
    return db_contact

def update_crm_contact(db: Session, contact_id: int, contact_in: schemas.CRMContactUpdate) -> Optional[models.CRMContact]:
    db_contact = db.query(models.CRMContact).filter(models.CRMContact.id == contact_id).first()
    if not db_contact:
        return None
    for key, value in contact_in.model_dump(exclude_unset=True).items():
        setattr(db_contact, key, value)
    db.commit()
    db.refresh(db_contact)
    return db_contact

def delete_crm_contact(db: Session, contact_id: int) -> bool:
    db_contact = db.query(models.CRMContact).filter(models.CRMContact.id == contact_id).first()
    if not db_contact:
        return False
    db.delete(db_contact)
    db.commit()
    return True

# Lead CRUD
def get_leads(db: Session, skip: int = 0, limit: int = 100) -> List[models.Lead]:
    return db.query(models.Lead).order_by(models.Lead.created_at.desc()).offset(skip).limit(limit).all()

def create_lead(db: Session, lead_in: schemas.LeadCreate) -> models.Lead:
    db_lead = models.Lead(
        contact_id=lead_in.contact_id,
        source=lead_in.source,
        interest=lead_in.interest,
        score=lead_in.score,
        pipeline_stage=lead_in.pipeline_stage,
        value=lead_in.value,
        notes=lead_in.notes
    )
    db.add(db_lead)
    db.commit()
    db.refresh(db_lead)
    return db_lead

def update_lead(db: Session, lead_id: int, lead_in: schemas.LeadUpdate) -> Optional[models.Lead]:
    db_lead = db.query(models.Lead).filter(models.Lead.id == lead_id).first()
    if not db_lead:
        return None
    for key, value in lead_in.model_dump(exclude_unset=True).items():
        setattr(db_lead, key, value)
    db.commit()
    db.refresh(db_lead)
    return db_lead

def delete_lead(db: Session, lead_id: int) -> bool:
    db_lead = db.query(models.Lead).filter(models.Lead.id == lead_id).first()
    if not db_lead:
        return False
    db.delete(db_lead)
    db.commit()
    return True

# Calendar Event CRUD
def get_calendar_events(db: Session) -> List[models.CalendarEvent]:
    return db.query(models.CalendarEvent).order_by(models.CalendarEvent.start_time.asc()).all()

def create_calendar_event(db: Session, event_in: schemas.CalendarEventCreate) -> models.CalendarEvent:
    # Use random uuid for ID if not provided
    import uuid
    evt_id = event_in.id or str(uuid.uuid4())
    db_event = models.CalendarEvent(
        id=evt_id,
        title=event_in.title,
        description=event_in.description,
        start_time=event_in.start_time,
        end_time=event_in.end_time,
        location=event_in.location,
        meeting_link=event_in.meeting_link
    )
    db.add(db_event)
    db.commit()
    db.refresh(db_event)
    return db_event

def delete_calendar_event(db: Session, event_id: str) -> bool:
    db_event = db.query(models.CalendarEvent).filter(models.CalendarEvent.id == event_id).first()
    if not db_event:
        return False
    db.delete(db_event)
    db.commit()
    return True

# File CRUD
def get_uploaded_files(db: Session) -> List[models.UploadedFile]:
    return db.query(models.UploadedFile).order_by(models.UploadedFile.created_at.desc()).all()

def create_uploaded_file(db: Session, filename: str, filepath: str, file_size: int, file_type: str, summary: Optional[str] = None) -> models.UploadedFile:
    db_file = models.UploadedFile(
        filename=filename,
        filepath=filepath,
        file_size=file_size,
        file_type=file_type,
        summary=summary
    )
    db.add(db_file)
    db.commit()
    db.refresh(db_file)
    return db_file

# Log CRUD
def get_system_logs(db: Session, limit: int = 100) -> List[models.SystemLog]:
    return db.query(models.SystemLog).order_by(models.SystemLog.timestamp.desc()).limit(limit).all()

def create_system_log(db: Session, level: str, message: str, component: str) -> models.SystemLog:
    db_log = models.SystemLog(
        level=level,
        message=message,
        component=component
    )
    db.add(db_log)
    db.commit()
    db.refresh(db_log)
    return db_log
