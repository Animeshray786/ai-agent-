from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Dict, Any
from datetime import datetime

# Auth Schemas
class UserCreate(BaseModel):
    username: str
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: int
    username: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None

# Chat Schemas
class MessageCreate(BaseModel):
    content: str
    is_voice: Optional[bool] = False
    attachment_url: Optional[str] = None
    use_consensus: Optional[bool] = False
    use_self_correction: Optional[bool] = False

class ModelPullRequest(BaseModel):
    model: str


class MessageResponse(BaseModel):
    id: int
    conversation_id: str
    role: str
    content: str
    is_voice: bool
    attachment_url: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

class ConversationCreate(BaseModel):
    id: str
    title: Optional[str] = "New Conversation"
    model: Optional[str] = "deepseek-r1:8b"
    folder_name: Optional[str] = None

class ConversationUpdate(BaseModel):
    title: Optional[str] = None
    is_pinned: Optional[bool] = None
    folder_name: Optional[str] = None

class ConversationResponse(BaseModel):
    id: str
    title: str
    model: str
    is_pinned: bool
    folder_name: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    messages: List[MessageResponse] = []

    class Config:
        from_attributes = True

# Memory Schemas
class MemoryCreate(BaseModel):
    category: str
    content: str
    tags: Optional[str] = None
    importance: Optional[int] = 3

class MemoryResponse(BaseModel):
    id: int
    category: str
    content: str
    tags: Optional[str] = None
    importance: int
    frequency: int
    recency: float
    created_at: datetime

    class Config:
        from_attributes = True

# Agent Schemas
class AgentCreate(BaseModel):
    id: str
    name: str
    system_prompt: str
    capabilities: Optional[str] = None
    temperature: Optional[float] = 0.7

class AgentUpdate(BaseModel):
    name: Optional[str] = None
    system_prompt: Optional[str] = None
    capabilities: Optional[str] = None
    is_active: Optional[bool] = None
    temperature: Optional[float] = None

class AgentResponse(BaseModel):
    id: str
    name: str
    system_prompt: str
    capabilities: Optional[str] = None
    is_active: bool
    temperature: float
    created_at: datetime

    class Config:
        from_attributes = True

# Task Schemas
class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    status: Optional[str] = "pending"
    due_date: Optional[datetime] = None
    priority: Optional[str] = "medium"
    agent_id: Optional[str] = None

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    due_date: Optional[datetime] = None
    priority: Optional[str] = None
    agent_id: Optional[str] = None

class TaskResponse(BaseModel):
    id: int
    title: str
    description: Optional[str] = None
    status: str
    due_date: Optional[datetime] = None
    priority: str
    agent_id: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Automation Schemas
class AutomationCreate(BaseModel):
    name: str
    trigger_type: str
    trigger_config: Optional[str] = None
    action_type: str
    action_config: Optional[str] = None

class AutomationUpdate(BaseModel):
    name: Optional[str] = None
    trigger_type: Optional[str] = None
    trigger_config: Optional[str] = None
    action_type: Optional[str] = None
    action_config: Optional[str] = None
    is_active: Optional[bool] = None

class AutomationResponse(BaseModel):
    id: int
    name: str
    trigger_type: str
    trigger_config: Optional[str] = None
    action_type: str
    action_config: Optional[str] = None
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

# Research Schemas
class ResearchRequest(BaseModel):
    query: str
    report_type: Optional[str] = "General"  # Competitor, SWOT, Trend, Keyword, General

class ResearchReportResponse(BaseModel):
    id: int
    query: str
    report_type: str
    content: str
    sources: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Marketing Schemas
class MarketingCreate(BaseModel):
    platform: str
    content_type: str
    text_content: str
    scheduled_time: Optional[datetime] = None
    status: Optional[str] = "draft"

class MarketingUpdate(BaseModel):
    platform: Optional[str] = None
    content_type: Optional[str] = None
    text_content: Optional[str] = None
    scheduled_time: Optional[datetime] = None
    status: Optional[str] = None

class MarketingResponse(BaseModel):
    id: int
    platform: str
    content_type: str
    text_content: str
    scheduled_time: Optional[datetime] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

# CRM & Lead Schemas
class CRMContactCreate(BaseModel):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = "lead"

class CRMContactUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None
    status: Optional[str] = None

class CRMContactResponse(BaseModel):
    id: int
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    company: Optional[str] = None
    tags: Optional[str] = None
    notes: Optional[str] = None
    status: str
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True

class LeadCreate(BaseModel):
    contact_id: int
    source: Optional[str] = "direct"
    interest: Optional[str] = None
    score: Optional[str] = "warm"
    pipeline_stage: Optional[str] = "New Lead"
    value: Optional[float] = 0.0
    notes: Optional[str] = None

class LeadUpdate(BaseModel):
    source: Optional[str] = None
    interest: Optional[str] = None
    score: Optional[str] = None
    pipeline_stage: Optional[str] = None
    value: Optional[float] = None
    notes: Optional[str] = None

class LeadResponse(BaseModel):
    id: int
    contact_id: int
    source: str
    interest: Optional[str] = None
    score: str
    pipeline_stage: str
    value: float
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime
    contact: Optional[CRMContactResponse] = None

    class Config:
        from_attributes = True

# Integration Schemas
class TelegramSendRequest(BaseModel):
    message: str
    chat_id: Optional[str] = None

class CalendarEventCreate(BaseModel):
    id: Optional[str] = None
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    location: Optional[str] = None
    meeting_link: Optional[str] = None

class CalendarEventResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    start_time: datetime
    end_time: datetime
    location: Optional[str] = None
    meeting_link: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True

# File Schemas
class UploadedFileResponse(BaseModel):
    id: int
    filename: str
    filepath: str
    file_size: int
    file_type: str
    summary: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True

# Log Schemas
class SystemLogResponse(BaseModel):
    id: int
    level: str
    message: str
    component: str
    timestamp: datetime

    class Config:
        from_attributes = True
