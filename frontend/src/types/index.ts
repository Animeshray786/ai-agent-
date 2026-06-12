export interface User {
  id: number;
  username: string;
  is_active: boolean;
  created_at: string;
}

export interface Message {
  id: number;
  conversation_id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  is_voice: boolean;
  attachment_url?: string;
  created_at: string;
}

export interface Conversation {
  id: string;
  title: string;
  model: string;
  is_pinned: boolean;
  folder_name?: string;
  created_at: string;
  updated_at: string;
  messages: Message[];
}

export interface Memory {
  id: number;
  category: string;
  content: string;
  tags?: string;
  importance: number;
  frequency: number;
  recency: number;
  created_at: string;
}

export interface Agent {
  id: string;
  name: string;
  system_prompt: string;
  capabilities?: string;
  is_active: boolean;
  temperature: number;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description?: string;
  status: 'pending' | 'in_progress' | 'completed';
  due_date?: string;
  priority: 'low' | 'medium' | 'high';
  agent_id?: string;
  created_at: string;
}

export interface Automation {
  id: number;
  name: string;
  trigger_type: string;
  trigger_config?: string;
  action_type: string;
  action_config?: string;
  is_active: boolean;
  created_at: string;
}

export interface ResearchReport {
  id: number;
  query: string;
  report_type: string;
  content: string;
  sources?: string;
  created_at: string;
}

export interface MarketingContent {
  id: number;
  platform: string;
  content_type: string;
  text_content: string;
  scheduled_time?: string;
  status: 'draft' | 'scheduled' | 'published';
  created_at: string;
}

export interface CRMContact {
  id: number;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  tags?: string;
  notes?: string;
  status: 'lead' | 'customer';
  created_at: string;
  updated_at: string;
}

export interface Lead {
  id: number;
  contact_id: number;
  source: string;
  interest?: string;
  score: 'hot' | 'warm' | 'cold';
  pipeline_stage: string;
  value: number;
  notes?: string;
  created_at: string;
  updated_at: string;
  contact?: CRMContact;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
  location?: string;
  meeting_link?: string;
  status: string;
  created_at: string;
}

export interface UploadedFile {
  id: number;
  filename: string;
  filepath: string;
  file_size: number;
  file_type: string;
  summary?: string;
  created_at: string;
}

export interface SystemLog {
  id: number;
  level: string;
  message: string;
  component: string;
  timestamp: string;
}
