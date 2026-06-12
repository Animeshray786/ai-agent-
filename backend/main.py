import uvicorn
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.routers.api import api_router
from app.models import models
from app.core import auth

# Initialize Database tables
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Animesh AI Assistant API",
    description="Backend services for the fully-private, multi-agent AI dashboard",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create static & upload directories
static_dir = os.path.join(os.path.dirname(__file__), "static")
uploads_dir = os.path.join(os.path.dirname(__file__), "uploads")
os.makedirs(static_dir, exist_ok=True)
os.makedirs(uploads_dir, exist_ok=True)

# Mount static files (audio files, attachments, uploaded files)
app.mount("/static", StaticFiles(directory=static_dir), name="static")

# Include master API router
app.include_router(api_router, prefix="/api")

# Database Seeding on Startup
@app.on_event("startup")
def seed_database():
    db = SessionLocal()
    try:
        # 1. Seed Admin User
        admin = db.query(models.User).filter(models.User.username == "admin").first()
        if not admin:
            hashed_pw = auth.get_password_hash("admin")
            admin_user = models.User(username="admin", password_hash=hashed_pw, is_active=True)
            db.add(admin_user)
            db.commit()
            print("Seeded: Admin user.")

        # 2. Seed default Agents
        agents_data = [
            {
                "id": "main",
                "name": "Main Assistant Agent",
                "system_prompt": "You are the central brain of the Animesh AI Assistant. Help coordinating other agents, manage daily tasks, answer questions, write code, and respond to voice prompts.",
                "capabilities": '["General Chat", "Task Management", "Code Generation", "Voice Commands"]',
                "temperature": 0.7
            },
            {
                "id": "research",
                "name": "Research Agent",
                "system_prompt": "You are a web intelligence and competitor analysis agent. You run searches, crawl pages, extract SEO keywords, audit competitor websites, and assemble SWOT matrix reports.",
                "capabilities": '["Competitor Analysis", "SEO Audit", "Trend Analysis", "SWOT Matrix Generation"]',
                "temperature": 0.5
            },
            {
                "id": "marketing",
                "name": "Marketing Agent",
                "system_prompt": "You are a creative copywriter and content strategist. You write engaging copy for platforms like LinkedIn, Instagram, X, Facebook, and generate email marketing campaigns based on educational or promo templates.",
                "capabilities": '["LinkedIn Posts", "Email Campaigns", "Ad Copywriting", "Content Scheduler"]',
                "temperature": 0.8
            },
            {
                "id": "sales",
                "name": "Sales Agent",
                "system_prompt": "You are a CRM management and lead scoring assistant. You capture leads, evaluate intent, score pipeline values, draft follow-up messaging, and maintain lead status logs.",
                "capabilities": '["Lead Scoring", "Follow-up Drafts", "CRM Pipeline Logs", "Deal Analysis"]',
                "temperature": 0.6
            },
            {
                "id": "automation",
                "name": "Automation Agent",
                "system_prompt": "You are an automated triggers and actions orchestrator. You connect incoming alerts (emails, chat messages, form submits) to instant notifications or sheet logs.",
                "capabilities": '["n8n Integration", "Google Sheet Triggers", "Telegram Alerts", "Auto-tasking"]',
                "temperature": 0.3
            }
        ]

        for agent in agents_data:
            existing = db.query(models.Agent).filter(models.Agent.id == agent["id"]).first()
            if not existing:
                db_agent = models.Agent(**agent)
                db.add(db_agent)
                db.commit()
                print(f"Seeded: Agent '{agent['id']}'.")

        # 3. Seed some initial Leads & Contacts
        lead_contact = db.query(models.CRMContact).filter(models.CRMContact.email == "lead1@example.com").first()
        if not lead_contact:
            # Contact
            contact = models.CRMContact(
                name="Animesh Sengupta",
                email="lead1@example.com",
                phone="+91-9876543210",
                company="AS TechLabs",
                tags="enterprise,hot",
                notes="Interested in scaling multi-agent local setups.",
                status="lead"
            )
            db.add(contact)
            db.commit()
            db.refresh(contact)
            
            # Lead
            lead = models.Lead(
                contact_id=contact.id,
                source="Website Referral",
                interest="Local LLMs, Multi-Agent custom build",
                score="hot",
                pipeline_stage="Interested",
                value=4500.00,
                notes="Wants an on-premise installation running deepseek-r1."
            )
            db.add(lead)
            db.commit()
            print("Seeded: Initial contact and lead.")

        # 4. Seed initial tasks
        if db.query(models.Task).count() == 0:
            tasks_data = [
                {"title": "Review Lead pipeline with Sales Agent", "description": "Score incoming cold leads and schedule next follow-up sequences.", "priority": "high", "status": "pending"},
                {"title": "Draft marketing launch post", "description": "Generate educational content post for the new self-hosted dashboard launch.", "priority": "medium", "status": "pending"},
                {"title": "Synchronize Google Sheets database", "description": "Export the latest customer contact list to Google Sheet backup.", "priority": "low", "status": "completed"}
            ]
            for t in tasks_data:
                db.add(models.Task(**t))
            db.commit()
            print("Seeded: Default tasks.")
            
        # 5. Seed initial calendar events
        if db.query(models.CalendarEvent).count() == 0:
            import datetime as dt
            today = dt.datetime.utcnow().replace(hour=14, minute=0, second=0, microsecond=0)
            events = [
                models.CalendarEvent(
                    id="evt_1",
                    title="AI Assistant Kickoff Sync",
                    description="Align on project specification and review agents capabilities.",
                    start_time=today,
                    end_time=today + dt.timedelta(hours=1),
                    location="Virtual Room 1",
                    meeting_link="https://meet.google.com/abc-defg-hij"
                ),
                models.CalendarEvent(
                    id="evt_2",
                    title="Marketing Strategy Call",
                    description="Outline LinkedIn content calendar and review lead conversion benchmarks.",
                    start_time=today + dt.timedelta(days=1, hours=2),
                    end_time=today + dt.timedelta(days=1, hours=3),
                    location="Virtual Room 2",
                    meeting_link="https://meet.google.com/xyz-uvw-rst"
                )
            ]
            for ev in events:
                db.add(ev)
            db.commit()
            print("Seeded: Default calendar events.")
            
        # 6. Seed initial automation workflows
        if db.query(models.Automation).count() == 0:
            autos = [
                models.Automation(
                    name="Sync New Leads to Google Sheets",
                    trigger_type="lead_created",
                    trigger_config='{"pipeline_stage": "New Lead"}',
                    action_type="update_sheet",
                    action_config='{"sheet_name": "ActiveLeads", "columns": ["name", "email", "value"]}',
                    is_active=True
                ),
                models.Automation(
                    name="Telegram Alert on High Value Deals",
                    trigger_type="lead_created",
                    trigger_config='{"score": "hot", "min_value": 3000}',
                    action_type="send_telegram",
                    action_config='{"channel": "SalesAlerts", "template": "🚨 High-value Lead Alert: {{name}} has registered interest in {{interest}} (Value: ${{value}})"}',
                    is_active=True
                )
            ]
            for au in autos:
                db.add(au)
            db.commit()
            print("Seeded: Default automation workflows.")

        # Seed initial log
        db_log = models.SystemLog(
            level="info",
            component="SystemStartup",
            message="Animesh AI Assistant backend service successfully launched."
        )
        db.add(db_log)
        db.commit()

    finally:
        db.close()

if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
