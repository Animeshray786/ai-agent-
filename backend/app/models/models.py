from sqlalchemy import Column, Integer, String, Boolean, DateTime, Text, Float, ForeignKey
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    password_hash = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Conversation(Base):
    __tablename__ = "conversations"
    id = Column(String, primary_key=True, index=True)
    title = Column(String, default="New Conversation")
    model = Column(String, default="deepseek-r1:8b")
    is_pinned = Column(Boolean, default=False)
    folder_name = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    messages = relationship("Message", back_populates="conversation", cascade="all, delete-orphan")

class Message(Base):
    __tablename__ = "messages"
    id = Column(Integer, primary_key=True, index=True)
    conversation_id = Column(String, ForeignKey("conversations.id"), nullable=False)
    role = Column(String, nullable=False)  # user, assistant, system
    content = Column(Text, nullable=False)
    is_voice = Column(Boolean, default=False)
    attachment_url = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    conversation = relationship("Conversation", back_populates="messages")

class Memory(Base):
    __tablename__ = "memories"
    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)  # Personal Preferences, Business Information, Projects, Contacts, Tasks, Notes, Learning History
    content = Column(Text, nullable=False)
    tags = Column(String, nullable=True)  # Comma-separated tags
    importance = Column(Integer, default=3)  # 1-5
    frequency = Column(Integer, default=1)
    recency = Column(Float, default=1.0)
    vector_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Agent(Base):
    __tablename__ = "agents"
    id = Column(String, primary_key=True, index=True)  # main, research, marketing, sales, automation
    name = Column(String, nullable=False)
    system_prompt = Column(Text, nullable=False)
    capabilities = Column(Text, nullable=True)  # JSON string
    is_active = Column(Boolean, default=True)
    temperature = Column(Float, default=0.7)
    created_at = Column(DateTime, default=datetime.utcnow)

class Task(Base):
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default="pending")  # pending, in_progress, completed
    due_date = Column(DateTime, nullable=True)
    priority = Column(String, default="medium")  # low, medium, high
    agent_id = Column(String, ForeignKey("agents.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class Automation(Base):
    __tablename__ = "automations"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    trigger_type = Column(String, nullable=False)  # lead_created, email_received, telegram_received, calendar_created
    trigger_config = Column(Text, nullable=True)  # JSON string
    action_type = Column(String, nullable=False)  # send_email, send_telegram, update_sheet, create_task, generate_report
    action_config = Column(Text, nullable=True)  # JSON string
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class ResearchReport(Base):
    __tablename__ = "research_reports"
    id = Column(Integer, primary_key=True, index=True)
    query = Column(String, nullable=False)
    report_type = Column(String, default="General")  # Competitor, SWOT, Trend, Keyword, General
    content = Column(Text, nullable=False)  # Markdown
    sources = Column(Text, nullable=True)  # JSON string
    created_at = Column(DateTime, default=datetime.utcnow)

class MarketingContent(Base):
    __tablename__ = "marketing_content"
    id = Column(Integer, primary_key=True, index=True)
    platform = Column(String, nullable=False)  # Instagram, Facebook, LinkedIn, X, Email, Ads, Landing Page
    content_type = Column(String, nullable=False)  # Promotional, Educational, Storytelling, Launch, Testimonial
    text_content = Column(Text, nullable=False)
    scheduled_time = Column(DateTime, nullable=True)
    status = Column(String, default="draft")  # draft, scheduled, published
    created_at = Column(DateTime, default=datetime.utcnow)

class CRMContact(Base):
    __tablename__ = "crm_contacts"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=True)
    phone = Column(String, nullable=True)
    company = Column(String, nullable=True)
    tags = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    status = Column(String, default="lead")  # lead, customer
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    leads = relationship("Lead", back_populates="contact", cascade="all, delete-orphan")

class Lead(Base):
    __tablename__ = "leads"
    id = Column(Integer, primary_key=True, index=True)
    contact_id = Column(Integer, ForeignKey("crm_contacts.id"), nullable=False)
    source = Column(String, default="direct")
    interest = Column(String, nullable=True)
    score = Column(String, default="warm")  # hot, warm, cold
    pipeline_stage = Column(String, default="New Lead")  # New Lead, Contacted, Interested, Demo Scheduled, Converted, Lost
    value = Column(Float, default=0.0)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    contact = relationship("CRMContact", back_populates="leads")

class GmailAccount(Base):
    __tablename__ = "gmail_accounts"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    access_token = Column(Text, nullable=False)
    refresh_token = Column(Text, nullable=True)
    token_expiry = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class TelegramAccount(Base):
    __tablename__ = "telegram_accounts"
    id = Column(Integer, primary_key=True, index=True)
    bot_token = Column(String, nullable=False)
    chat_id = Column(String, nullable=False)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class CalendarEvent(Base):
    __tablename__ = "calendar_events"
    id = Column(String, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    start_time = Column(DateTime, nullable=False)
    end_time = Column(DateTime, nullable=False)
    location = Column(String, nullable=True)
    meeting_link = Column(String, nullable=True)
    status = Column(String, default="confirmed")
    created_at = Column(DateTime, default=datetime.utcnow)

class UploadedFile(Base):
    __tablename__ = "uploaded_files"
    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String, nullable=False)
    filepath = Column(String, nullable=False)
    file_size = Column(Integer, nullable=False)
    file_type = Column(String, nullable=False)
    summary = Column(Text, nullable=True)
    vector_id = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class SystemLog(Base):
    __tablename__ = "system_logs"
    id = Column(Integer, primary_key=True, index=True)
    level = Column(String, default="info")  # info, warning, error
    message = Column(Text, nullable=False)
    component = Column(String, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
