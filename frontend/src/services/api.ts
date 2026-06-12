import { 
  Conversation, Message, Agent, Memory, Task, Automation, 
  ResearchReport, MarketingContent, CRMContact, Lead, CalendarEvent, UploadedFile, SystemLog
} from '../types';

const API_BASE = '/api';

function getHeaders() {
  const token = localStorage.getItem('animesh_auth_token');
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {})
  };
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = `${API_BASE}${path}`;
  const headers = getHeaders();
  
  const response = await fetch(url, {
    ...options,
    headers: {
      ...headers,
      ...options.headers
    }
  });

  if (response.status === 401) {
    localStorage.removeItem('animesh_auth_token');
    window.location.reload();
    throw new Error('Unauthorized');
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.detail || 'API request failed');
  }

  return response.json() as Promise<T>;
}

export const api = {
  // Auth
  auth: {
    login: async (username: string, password: string): Promise<string> => {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      if (!res.ok) {
        throw new Error('Invalid credentials');
      }
      const data = await res.json() as { access_token: string };
      localStorage.setItem('animesh_auth_token', data.access_token);
      return data.access_token;
    },
    logout: () => {
      localStorage.removeItem('animesh_auth_token');
      window.location.reload();
    },
    getCurrentUser: async () => request<{ username: string; is_active: boolean }>('/auth/me')
  },

  // Chat
  chat: {
    getConversations: () => request<Conversation[]>('/chat/conversations'),
    createConversation: (id: string, title: string, model: string) => 
      request<Conversation>('/chat/conversations', {
        method: 'POST',
        body: JSON.stringify({ id, title, model })
      }),
    getConversation: (id: string) => request<Conversation>(`/chat/conversations/${id}`),
    updateConversation: (id: string, updates: Partial<Conversation>) =>
      request<Conversation>(`/chat/conversations/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      }),
    deleteConversation: (id: string) => 
      request<{ status: string }>(`/chat/conversations/${id}`, { method: 'DELETE' }),
    sendMessage: (convId: string, content: string, useConsensus = false, useSelfCorrection = false) =>
      request<Message>(`/chat/conversations/${convId}/messages`, {
        method: 'POST',
        body: JSON.stringify({ content, is_voice: false, use_consensus: useConsensus, use_self_correction: useSelfCorrection })
      }),
    getModels: () => request<string[]>('/chat/models'),
    getOllamaStatus: () => request<{ running: boolean; models: string[]; base_url: string }>('/chat/models/status'),
    deleteModel: (model: string) =>
      request<{ status: string }>(`/chat/models/${encodeURIComponent(model)}`, { method: 'DELETE' }),
    pullModelStream: async (model: string, onProgress: (data: any) => void) => {
      const token = localStorage.getItem('animesh_auth_token');
      const res = await fetch(`${API_BASE}/chat/models/pull`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {})
        },
        body: JSON.stringify({ model })
      });
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';
        for (const line of lines) {
          if (line.trim()) {
            try {
              const parsed = JSON.parse(line);
              onProgress(parsed);
            } catch (e) {
              // Not JSON or partial chunk
            }
          }
        }
      }
    }
  },

  // Agents
  agents: {
    getAgents: () => request<Agent[]>('/agents'),
    updateAgent: (id: string, updates: Partial<Agent>) =>
      request<Agent>(`/agents/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
  },

  // Memory
  memory: {
    getMemories: (category?: string) => 
      request<Memory[]>(`/memory${category ? `?category=${encodeURIComponent(category)}` : ''}`),
    createMemory: (category: string, content: string, tags?: string) =>
      request<Memory>('/memory', {
        method: 'POST',
        body: JSON.stringify({ category, content, tags })
      }),
    deleteMemory: (id: number) => 
      request<{ status: string }>(`/memory/${id}`, { method: 'DELETE' })
  },

  // Research
  research: {
    getReports: () => request<ResearchReport[]>('/research/reports')
  },

  // Marketing
  marketing: {
    getContent: () => request<MarketingContent[]>('/marketing/content'),
    createContent: (platform: string, contentType: string, textContent: string) =>
      request<MarketingContent>('/marketing/content', {
        method: 'POST',
        body: JSON.stringify({ platform, content_type: contentType, text_content: textContent })
      }),
    updateContent: (id: number, updates: Partial<MarketingContent>) =>
      request<MarketingContent>(`/marketing/content/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      })
  },

  // CRM & Leads
  crm: {
    getContacts: () => request<CRMContact[]>('/crm/contacts'),
    createContact: (contact: Partial<CRMContact>) =>
      request<CRMContact>('/crm/contacts', {
        method: 'POST',
        body: JSON.stringify(contact)
      }),
    updateContact: (id: number, updates: Partial<CRMContact>) =>
      request<CRMContact>(`/crm/contacts/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      }),
    deleteContact: (id: number) =>
      request<{ status: string }>(`/crm/contacts/${id}`, { method: 'DELETE' }),
      
    getLeads: () => request<Lead[]>('/crm/leads'),
    createLead: (lead: Partial<Lead>) =>
      request<Lead>('/crm/leads', {
        method: 'POST',
        body: JSON.stringify(lead)
      }),
    updateLead: (id: number, updates: Partial<Lead>) =>
      request<Lead>(`/crm/leads/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      }),
    deleteLead: (id: number) =>
      request<{ status: string }>(`/crm/leads/${id}`, { method: 'DELETE' })
  },

  // Integrations
  integrations: {
    getGmailInbox: () => request<any[]>('/integrations/gmail/inbox'),
    sendEmail: async (to: string, subject: string, body: string): Promise<any> => {
      const formData = new FormData();
      formData.append('to', to);
      formData.append('subject', subject);
      formData.append('body', body);
      const token = localStorage.getItem('animesh_auth_token');
      const res = await fetch(`${API_BASE}/integrations/gmail/send`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      return res.json();
    },
    sendTelegram: (message: string, chatId?: string) =>
      request<any>('/integrations/telegram/send', {
        method: 'POST',
        body: JSON.stringify({ message, chat_id: chatId })
      }),
    getSheetsData: (sheetName?: string) => 
      request<any[]>(`/integrations/sheets/data${sheetName ? `?sheet_name=${encodeURIComponent(sheetName)}` : ''}`),
      
    getCalendarEvents: () => request<CalendarEvent[]>('/integrations/calendar/events'),
    createCalendarEvent: (event: Partial<CalendarEvent>) =>
      request<CalendarEvent>('/integrations/calendar/events', {
        method: 'POST',
        body: JSON.stringify(event)
      }),
    deleteCalendarEvent: (id: string) =>
      request<any>(`/integrations/calendar/events/${id}`, { method: 'DELETE' }),
    getGmailAuthUrl: () =>
      request<{ url: string }>('/integrations/gmail/auth-url'),
    toggleTelegramWebhook: (enabled: boolean) =>
      request<any>('/integrations/telegram/webhook/toggle', { method: 'POST', body: JSON.stringify({ enabled }) }),
    mapSheetsColumns: (mapping: any) =>
      request<any>('/integrations/sheets/map', { method: 'POST', body: JSON.stringify({ mapping }) }),
    syncCalendar: () =>
      request<any>('/integrations/calendar/sync', { method: 'POST' }),
    triggerN8n: (event: string, payload: any) =>
      request<any>('/integrations/n8n/trigger', { method: 'POST', body: JSON.stringify({ event, payload }) })
  },

  // Automation
  automation: {
    getWorkflows: () => request<Automation[]>('/automation/workflows'),
    createWorkflow: (workflow: Partial<Automation>) =>
      request<Automation>('/automation/workflows', {
        method: 'POST',
        body: JSON.stringify(workflow)
      }),
    updateWorkflow: (id: number, updates: Partial<Automation>) =>
      request<Automation>(`/automation/workflows/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      }),
    deleteWorkflow: (id: number) =>
      request<any>(`/automation/workflows/${id}`, { method: 'DELETE' })
  },

  // Tasks
  tasks: {
    getTasks: () => request<Task[]>('/tasks'),
    createTask: (task: Partial<Task>) =>
      request<Task>('/tasks', {
        method: 'POST',
        body: JSON.stringify(task)
      }),
    updateTask: (id: number, updates: Partial<Task>) =>
      request<Task>(`/tasks/${id}`, {
        method: 'PUT',
        body: JSON.stringify(updates)
      }),
    deleteTask: (id: number) =>
      request<any>(`/tasks/${id}`, { method: 'DELETE' })
  },

  // Files
  files: {
    getFiles: () => request<UploadedFile[]>('/files'),
    uploadFile: async (file: File): Promise<UploadedFile> => {
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('animesh_auth_token');
      const res = await fetch(`${API_BASE}/files/upload`, {
        method: 'POST',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
        body: formData
      });
      if (!res.ok) throw new Error('File upload failed');
      return res.json() as Promise<UploadedFile>;
    }
  },

  // Settings & Logs
  settings: {
    getLogs: () => request<SystemLog[]>('/settings/logs')
  }
};
