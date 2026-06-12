import React, { useState, useEffect, useRef } from 'react';
import { 
  Home, MessageSquare, Shield, Brain, Search, Sparkles, Send, Mic, Copy, RotateCcw, 
  Trash2, User, Settings as SettingsIcon, Bell, Activity, Plus, FileText, CheckSquare, 
  Mail, Send as TelegramIcon, Grid, Calendar as CalendarIcon, Play, RefreshCw, BarChart2,
  TrendingUp, Award, Layers, Paperclip, ChevronRight, AlertTriangle, ArrowRight, UserCheck,
  CheckCircle, Clock, Volume2, CloudLightning, Download, Upload, LogOut
} from 'lucide-react';
import { api } from './services/api';
import { 
  Conversation, Message, Agent, Memory, Task, Automation, 
  ResearchReport, MarketingContent, CRMContact, Lead, CalendarEvent, UploadedFile, SystemLog 
} from './types';

// Main App Component
export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(!!localStorage.getItem('animesh_auth_token'));
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [currentTab, setCurrentTab] = useState('home');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeModel, setActiveModel] = useState('deepseek-r1:8b');
  const [availableModels, setAvailableModels] = useState<string[]>([]);
  const [systemStatus, setSystemStatus] = useState<'online' | 'offline'>('online');
  const [notifications, setNotifications] = useState<string[]>(["Welcome back, Admin. All local agents are loaded."]);

  // Core lists
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversation, setCurrentConversation] = useState<Conversation | null>(null);
  const [agents, setAgents] = useState<Agent[]>([]);
  const [memories, setMemories] = useState<Memory[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [leads, setLeads] = useState<Lead[]>([]);
  const [contacts, setContacts] = useState<CRMContact[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [workflows, setWorkflows] = useState<Automation[]>([]);
  const [uploadedFiles, setUploadedFiles] = useState<UploadedFile[]>([]);
  const [researchReports, setResearchReports] = useState<ResearchReport[]>([]);
  const [marketingContent, setMarketingContent] = useState<MarketingContent[]>([]);
  const [logs, setLogs] = useState<SystemLog[]>([]);

  // Action variables
  const [chatInput, setChatInput] = useState('');
  const [isChatLoading, setIsChatLoading] = useState(false);
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(null);

  // Expanded Feature States
  const [modelToPull, setModelToPull] = useState('');
  const [pullProgress, setPullProgress] = useState<{ status: string; completed?: number; total?: number; percent?: number } | null>(null);
  const [isPulling, setIsPulling] = useState(false);

  const [selectedAgentId, setSelectedAgentId] = useState('main');
  const [editingPrompt, setEditingPrompt] = useState('');

  const [activeTheme, setActiveTheme] = useState(() => localStorage.getItem('animesh_accent_theme') || 'purple-glow');

  const [useConsensus, setUseConsensus] = useState(false);
  const [useSelfCorrection, setUseSelfCorrection] = useState(false);

  const [isWsStreaming, setIsWsStreaming] = useState(false);
  const [wsTranscripts, setWsTranscripts] = useState('');
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const [telegramWebhookEnabled, setTelegramWebhookEnabled] = useState(false);
  const [sheetsMapping, setSheetsMapping] = useState({ name: 'Column A', email: 'Column B', phone: 'Column C', value: 'Column D' });
  const [n8nUrl, setN8nUrl] = useState('http://localhost:5678/webhook/leads');
  
  // Create state
  const [newMemoryCategory, setNewMemoryCategory] = useState('Personal Preferences');
  const [newMemoryContent, setNewMemoryContent] = useState('');
  const [newMemoryTags, setNewMemoryTags] = useState('');

  const [newLeadName, setNewLeadName] = useState('');
  const [newLeadEmail, setNewLeadEmail] = useState('');
  const [newLeadPhone, setNewLeadPhone] = useState('');
  const [newLeadValue, setNewLeadValue] = useState(1000);
  const [newLeadInterest, setNewLeadInterest] = useState('');

  const [newCalendarTitle, setNewCalendarTitle] = useState('');
  const [newCalendarStart, setNewCalendarStart] = useState('');
  const [newCalendarEnd, setNewCalendarEnd] = useState('');
  const [calendarConflictWarning, setCalendarConflictWarning] = useState<string | null>(null);

  const [newWorkflowName, setNewWorkflowName] = useState('');
  const [newWorkflowTrigger, setNewWorkflowTrigger] = useState('lead_created');
  const [newWorkflowAction, setNewWorkflowAction] = useState('send_telegram');

  const [newPostPlatform, setNewPostPlatform] = useState('LinkedIn');
  const [newPostType, setNewPostType] = useState('Educational');
  const [newPostPrompt, setNewPostPrompt] = useState('');

  const [researchQuery, setResearchQuery] = useState('');
  const [researchType, setResearchType] = useState('Competitor');

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<'low' | 'medium' | 'high'>('medium');

  const chatEndRef = useRef<HTMLDivElement>(null);

  const ACCENT_THEMES = [
    { id: 'cyber-blue',    name: 'Cyber Blue',    colors: { '50': '#eff6ff', '100': '#dbeafe', '500': '#3b82f6', '600': '#2563eb', '700': '#1d4ed8', '900': '#1e3a8a' } },
    { id: 'neon-emerald',  name: 'Neon Emerald',  colors: { '50': '#ecfdf5', '100': '#d1fae5', '500': '#10b981', '600': '#059669', '700': '#047857', '900': '#064e3b' } },
    { id: 'purple-glow',   name: 'Purple Glow',   colors: { '50': '#faf5ff', '100': '#f3e8ff', '500': '#a855f7', '600': '#9333ea', '700': '#7e22ce', '900': '#581c87' } },
    { id: 'rose-quartz',   name: 'Rose Quartz',   colors: { '50': '#fff1f2', '100': '#ffe4e6', '500': '#f43f5e', '600': '#e11d48', '700': '#be123c', '900': '#881337' } }
  ];

  /** Convert a 6-digit hex colour to "R, G, B" channel string for rgba() usage */
  const hexToRgbChannels = (hex: string): string => {
    const h = hex.replace('#', '');
    const r = parseInt(h.substring(0, 2), 16);
    const g = parseInt(h.substring(2, 4), 16);
    const b = parseInt(h.substring(4, 6), 16);
    return `${r}, ${g}, ${b}`;
  };

  const applyThemeColors = (themeId: string) => {
    const selected = ACCENT_THEMES.find(t => t.id === themeId);
    if (!selected) return;
    const root = document.documentElement;
    Object.entries(selected.colors).forEach(([key, val]) => {
      // Hex var – used by legacy JS reads
      root.style.setProperty(`--primary-${key}`, val);
      // RGB channel var – required by Tailwind opacity modifiers (e.g. primary-500/60)
      root.style.setProperty(`--primary-${key}-rgb`, hexToRgbChannels(val));
    });
    localStorage.setItem('animesh_accent_theme', themeId);
    setActiveTheme(themeId);
  };


  // Fetch initial data
  useEffect(() => {
    applyThemeColors(activeTheme);
    if (isAuthenticated) {
      loadInitialData();
    }
  }, [isAuthenticated]);

  const loadInitialData = async () => {
    try {
      setSystemStatus('online');
      // Use the richer status endpoint to distinguish "Ollama offline" from "no models"
      let modelsList: string[] = [];
      try {
        const ollamaStatus = await api.chat.getOllamaStatus();
        modelsList = ollamaStatus.models;
        if (!ollamaStatus.running) {
          addNotification('⚠️ Ollama is not running. Responses will use local mock mode.');
          setSystemStatus('offline');
        } else if (modelsList.length === 0) {
          addNotification('⚠️ Ollama is running but no models are installed. Pull a model to enable AI.');
        }
      } catch {
        // Auth might not be set up yet – ignore
        modelsList = [];
      }
      setAvailableModels(modelsList);
      if (modelsList.length > 0) setActiveModel(modelsList[0]);

      const convs = await api.chat.getConversations();
      setConversations(convs);
      if (convs.length > 0) {
        // Load the first conversation as default
        const detail = await api.chat.getConversation(convs[0].id);
        setCurrentConversation(detail);
      }

      const ags = await api.agents.getAgents();
      setAgents(ags);
      const activeAgent = ags.find(a => a.id === selectedAgentId);
      if (activeAgent) {
        setEditingPrompt(activeAgent.system_prompt);
      }

      const mems = await api.memory.getMemories();
      setMemories(mems);

      const tks = await api.tasks.getTasks();
      setTasks(tks);

      const lds = await api.crm.getLeads();
      setLeads(lds);

      const cts = await api.crm.getContacts();
      setContacts(cts);

      const evts = await api.integrations.getCalendarEvents();
      setCalendarEvents(evts);

      const wfs = await api.automation.getWorkflows();
      setWorkflows(wfs);

      const fls = await api.files.getFiles();
      setUploadedFiles(fls);

      const rps = await api.research.getReports();
      setResearchReports(rps);

      const mks = await api.marketing.getContent();
      setMarketingContent(mks);

      const systemLogs = await api.settings.getLogs();
      setLogs(systemLogs);

    } catch (e) {
      console.error("Error loading data", e);
      setSystemStatus('offline');
    }
  };

  // Model downloader & Pulling operations
  const handlePullModel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelToPull.trim() || isPulling) return;
    setIsPulling(true);
    setPullProgress({ status: 'Connecting to Ollama...' });
    try {
      await api.chat.pullModelStream(modelToPull.trim(), (data) => {
        let percent = 0;
        if (data.completed && data.total) {
          percent = Math.round((data.completed / data.total) * 100);
        }
        setPullProgress({
          status: data.status || 'downloading',
          completed: data.completed,
          total: data.total,
          percent: percent || undefined
        });
      });
      setPullProgress({ status: 'Success! Model pulled successfully.' });
      const updated = await api.chat.getModels();
      setAvailableModels(updated);
      setModelToPull('');
      addNotification(`Successfully pulled model: ${modelToPull}`);
    } catch (e: any) {
      setPullProgress({ status: `Error: ${e.message || e}` });
    } finally {
      setIsPulling(false);
    }
  };

  const handleDeleteModel = async (modelName: string) => {
    if (!confirm(`Are you sure you want to delete ${modelName}?`)) return;
    try {
      await api.chat.deleteModel(modelName);
      addNotification(`Deleted model ${modelName}`);
      const updated = await api.chat.getModels();
      setAvailableModels(updated);
    } catch (e) {
      alert('Failed to delete model');
    }
  };

  // Prompt template manager operations
  const handleAgentChange = (agentId: string) => {
    setSelectedAgentId(agentId);
    const active = agents.find(a => a.id === agentId);
    if (active) setEditingPrompt(active.system_prompt);
  };

  const handleSavePrompt = async () => {
    try {
      await api.agents.updateAgent(selectedAgentId, { system_prompt: editingPrompt });
      addNotification(`Updated system prompt for agent: ${selectedAgentId}`);
      alert("System prompt updated successfully!");
      // Reload agents
      const ags = await api.agents.getAgents();
      setAgents(ags);
    } catch (e) {
      alert("Failed to save system prompt.");
    }
  };

  // Real-time voice streaming operations
  const startVoiceStreaming = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx({ sampleRate: 16000 });
      audioCtxRef.current = audioCtx;
      
      const source = audioCtx.createMediaStreamSource(stream);
      
      const wsUrl = `ws://${window.location.hostname}:8000/api/voice/stream`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setIsWsStreaming(true);
        setWsTranscripts('');
        addNotification("Voice WebSocket connection opened.");
      };

      ws.onmessage = (event) => {
        const parsed = JSON.parse(event.data);
        if (parsed.transcription) {
          setWsTranscripts(prev => prev + ' ' + parsed.transcription);
          setChatInput(prev => prev ? prev + ' ' + parsed.transcription : parsed.transcription);
        }
      };

      const proc = audioCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = proc;
      source.connect(proc);
      proc.connect(audioCtx.destination);

      proc.onaudioprocess = (e) => {
        if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
          const input = e.inputBuffer.getChannelData(0);
          const pcm16 = new Int16Array(input.length);
          for (let i = 0; i < input.length; i++) {
            pcm16[i] = Math.max(-1, Math.min(1, input[i])) * 0x7FFF;
          }
          wsRef.current.send(pcm16.buffer);
        }
      };
    } catch (err) {
      console.error("Failed to start voice stream", err);
      alert("Could not access microphone for streaming.");
    }
  };

  const stopVoiceStreaming = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach(t => t.stop());
      micStreamRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close();
      audioCtxRef.current = null;
    }
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setIsWsStreaming(false);
    addNotification("Voice WebSocket connection closed.");
  };

  // Integration connect handlers
  const handleGmailConnect = async () => {
    try {
      const res = await api.integrations.getGmailAuthUrl();
      const newWin = window.open(res.url, "Gmail Auth", "width=600,height=600");
      if (newWin) {
        const timer = setInterval(() => {
          if (newWin.closed) {
            clearInterval(timer);
            addNotification("Gmail OAuth callback complete.");
            alert("Gmail connected successfully!");
            loadInitialData();
          }
        }, 1000);
      }
    } catch (e) {
      alert("Failed to trigger Gmail OAuth");
    }
  };

  const handleTelegramWebhookToggle = async () => {
    try {
      const nextState = !telegramWebhookEnabled;
      await api.integrations.toggleTelegramWebhook(nextState);
      setTelegramWebhookEnabled(nextState);
      addNotification(`Telegram live webhook set to: ${nextState ? 'ENABLED' : 'DISABLED'}`);
    } catch (e) {
      alert("Failed to toggle Telegram webhook");
    }
  };

  const handleSyncCalendar = async () => {
    try {
      await api.integrations.syncCalendar();
      addNotification("Calendar bi-directional synchronization complete.");
      alert("Bi-directional Google Calendar sync successful! Cached records updated.");
      loadInitialData();
    } catch (e) {
      alert("Failed to sync calendar");
    }
  };

  const handleSaveSheetsMapping = async () => {
    try {
      await api.integrations.mapSheetsColumns(sheetsMapping);
      addNotification("Google Sheets column map configurations saved.");
      alert("Google Sheets mapping saved successfully!");
    } catch (e) {
      alert("Failed to save sheets mapping");
    }
  };

  const handleTestN8N = async () => {
    try {
      await api.integrations.triggerN8n("lead_created", { name: "Animesh Test", email: "test@animesh.ai", value: 12000 });
      addNotification("Sent test lead creation webhook to n8n flow.");
      alert("n8n Trigger test webhook fired successfully!");
    } catch (e) {
      alert("Failed to fire n8n trigger");
    }
  };

  // Auth operations
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    try {
      await api.auth.login(username, password);
      setIsAuthenticated(true);
    } catch (err: any) {
      setLoginError(err.message || 'Login failed. Please enter admin/admin');
    }
  };

  const handleLogout = () => {
    api.auth.logout();
    setIsAuthenticated(false);
  };

  // Chat operations
  const handleNewConversation = async () => {
    const id = crypto.randomUUID();
    const title = `Chat: ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    try {
      const conv = await api.chat.createConversation(id, title, activeModel);
      setConversations([conv, ...conversations]);
      setCurrentConversation(conv);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || !currentConversation || isChatLoading) return;

    const userMessageContent = chatInput;
    setChatInput('');
    setIsChatLoading(true);

    // Optimistically update UI
    const tempUserMsg: Message = {
      id: Date.now(),
      conversation_id: currentConversation.id,
      role: 'user',
      content: userMessageContent,
      is_voice: false,
      created_at: new Date().toISOString()
    };
    
    const updatedMsgs = [...currentConversation.messages, tempUserMsg];
    setCurrentConversation({
      ...currentConversation,
      messages: updatedMsgs
    });

    try {
      const responseMsg = await api.chat.sendMessage(currentConversation.id, userMessageContent, useConsensus, useSelfCorrection);
      setCurrentConversation({
        ...currentConversation,
        messages: [...updatedMsgs, responseMsg]
      });
      // Refresh database records since memories, logs and actions might have triggered
      loadInitialData();
    } catch (e) {
      console.error(e);
    } finally {
      setIsChatLoading(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentConversation?.messages]);

  const selectConversation = async (id: string) => {
    try {
      const detail = await api.chat.getConversation(id);
      setCurrentConversation(detail);
    } catch (e) {
      console.error(e);
    }
  };

  const deleteConversation = async (id: string) => {
    try {
      await api.chat.deleteConversation(id);
      const remaining = conversations.filter(c => c.id !== id);
      setConversations(remaining);
      if (currentConversation?.id === id) {
        setCurrentConversation(remaining.length > 0 ? remaining[0] : null);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Memory operations
  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryContent.trim()) return;
    try {
      await api.memory.createMemory(newMemoryCategory, newMemoryContent, newMemoryTags);
      setNewMemoryContent('');
      setNewMemoryTags('');
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  const handleDeleteMemory = async (id: number) => {
    try {
      await api.memory.deleteMemory(id);
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  // CRM & Leads Operations
  const handleAddLead = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLeadName.trim()) return;
    try {
      // 1. Create CRM contact
      const contact = await api.crm.createContact({
        name: newLeadName,
        email: newLeadEmail,
        phone: newLeadPhone,
        notes: newLeadInterest,
        status: 'lead'
      });
      // 2. Create associated lead card
      await api.crm.createLead({
        contact_id: contact.id,
        interest: newLeadInterest,
        value: newLeadValue,
        score: 'warm',
        pipeline_stage: 'New Lead'
      });
      setNewLeadName('');
      setNewLeadEmail('');
      setNewLeadPhone('');
      setNewLeadInterest('');
      loadInitialData();
      addNotification("New lead captured and stored.");
    } catch (e) {
      console.error(e);
    }
  };

  const updateLeadStage = async (id: number, stage: string) => {
    try {
      await api.crm.updateLead(id, { pipeline_stage: stage });
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteLead = async (id: number) => {
    try {
      await api.crm.deleteLead(id);
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  // Calendar Event Operations
  const handleAddCalendarEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCalendarTitle.trim() || !newCalendarStart || !newCalendarEnd) return;
    try {
      const start = new Date(newCalendarStart);
      const end = new Date(newCalendarEnd);
      await api.integrations.createCalendarEvent({
        title: newCalendarTitle,
        start_time: start.toISOString(),
        end_time: end.toISOString()
      });
      setNewCalendarTitle('');
      setNewCalendarStart('');
      setNewCalendarEnd('');
      loadInitialData();
      addNotification(`Event '${newCalendarTitle}' scheduled successfully.`);
    } catch (e) {
      console.error(e);
    }
  };

  // Check scheduling conflicts
  useEffect(() => {
    if (newCalendarStart && newCalendarEnd) {
      const start = new Date(newCalendarStart).getTime();
      const end = new Date(newCalendarEnd).getTime();
      
      const hasConflict = calendarEvents.some(evt => {
        const est = new Date(evt.start_time).getTime();
        const eet = new Date(evt.end_time).getTime();
        return (start < eet && end > est);
      });

      if (hasConflict) {
        setCalendarConflictWarning("⚠️ Schedule conflict detected! Suggest rescheduling.");
      } else {
        setCalendarConflictWarning(null);
      }
    } else {
      setCalendarConflictWarning(null);
    }
  }, [newCalendarStart, newCalendarEnd, calendarEvents]);

  // Marketing operations
  const handleGenerateCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostPrompt.trim()) return;
    try {
      setIsChatLoading(true);
      await api.marketing.createContent(newPostPlatform, newPostType, newPostPrompt);
      setNewPostPrompt('');
      loadInitialData();
      addNotification("Marketing draft generated and saved to content calendar.");
    } catch (e) {
      console.error(e);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Research operations
  const handleRequestResearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!researchQuery.trim()) return;
    try {
      setIsChatLoading(true);
      // We send it to chat to execute the Research agent
      await api.chat.sendMessage("research_conv", `Perform ${researchType} research: ${researchQuery}`);
      setResearchQuery('');
      loadInitialData();
      addNotification("Web research audit completed and logged in Reports history.");
    } catch (e) {
      console.error(e);
    } finally {
      setIsChatLoading(false);
    }
  };

  // Workflow operations
  const handleAddWorkflow = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkflowName.trim()) return;
    try {
      await api.automation.createWorkflow({
        name: newWorkflowName,
        trigger_type: newWorkflowTrigger,
        action_type: newWorkflowAction,
        is_active: true
      });
      setNewWorkflowName('');
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  // Task operations
  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    try {
      await api.tasks.createTask({
        title: newTaskTitle,
        priority: newTaskPriority,
        status: 'pending'
      });
      setNewTaskTitle('');
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  const toggleTaskStatus = async (task: Task) => {
    const nextStatus = task.status === 'completed' ? 'pending' : 'completed';
    try {
      await api.tasks.updateTask(task.id, { status: nextStatus });
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  const deleteTask = async (id: number) => {
    try {
      await api.tasks.deleteTask(id);
      loadInitialData();
    } catch (e) {
      console.error(e);
    }
  };

  // File Upload operations
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await api.files.uploadFile(file);
      loadInitialData();
      addNotification(`Uploaded and summarized file: ${file.name}`);
    } catch (e) {
      console.error(e);
    }
  };

  // Agent Settings update
  const handleUpdateAgentPrompt = async (agentId: string, systemPrompt: string, temp: number) => {
    try {
      await api.agents.updateAgent(agentId, { system_prompt: systemPrompt, temperature: temp });
      loadInitialData();
      addNotification(`Successfully updated ${agentId} agent prompts.`);
    } catch (e) {
      console.error(e);
    }
  };

  // Notifications helper
  const addNotification = (text: string) => {
    setNotifications([text, ...notifications.slice(0, 4)]);
  };

  // Voice Web speech synthesis fallback
  const handleSpeak = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      window.speechSynthesis.speak(utterance);
    }
  };

  // Voice Recognition Web Speech fallback
  const startVoiceInput = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert("Web Speech API is not supported in this browser. Please use standard typing.");
      return;
    }
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      addNotification("Listening for voice command...");
    };

    recognition.onresult = (event: any) => {
      const speechToText = event.results[0][0].transcript;
      setChatInput(speechToText);
      addNotification(`Voice input captured: "${speechToText}"`);
    };

    recognition.onerror = (e: any) => {
      console.error(e);
      addNotification("Voice recognition error.");
    };

    recognition.start();
  };


  // Login View
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-950 p-4">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(99,102,241,0.15)_0,transparent_100%)] pointer-events-none" />
        <div className="w-full max-w-md glass-panel p-8 relative z-10 border-indigo-500/30">
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-gradient-to-tr from-primary-600 to-indigo-600 rounded-2xl flex items-center justify-center shadow-lg shadow-primary-500/25 mb-4">
              <Sparkles className="w-8 h-8 text-white glow-animation" />
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight bg-gradient-to-r from-white via-slate-200 to-indigo-400 bg-clip-text text-transparent">
              Animesh AI Assistant
            </h1>
            <p className="text-slate-400 mt-2 text-sm">Private Local-First AI Command Center</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            {loginError && (
              <div className="bg-rose-500/10 border border-rose-500/30 text-rose-300 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                <span>{loginError}</span>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Username</label>
              <input 
                type="text" 
                className="w-full glass-input"
                placeholder="admin" 
                value={username}
                onChange={e => setUsername(e.target.value)} 
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Password</label>
              <input 
                type="password" 
                className="w-full glass-input" 
                placeholder="••••••••" 
                value={password}
                onChange={e => setPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="w-full glass-button-primary mt-2 flex items-center justify-center gap-2">
              <span>Initialize Command Center</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          <div className="text-center mt-6 text-xs text-slate-500">
            Powered by Ollama • DeepSeek-R1 • Private SQLite Database
          </div>
        </div>
      </div>
    );
  }

  // Dashboard layout
  return (
    <div className="flex h-screen bg-slate-950 overflow-hidden text-slate-100">
      {/* Background Neon Glows */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-600/5 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-10 right-1/4 w-96 h-96 bg-purple-600/5 rounded-full blur-3xl pointer-events-none" />

      {/* Sidebar Navigation */}
      <aside className="w-64 bg-slate-950/80 border-r border-slate-800/80 flex flex-col z-20 backdrop-blur-lg">
        <div className="p-6 flex items-center gap-3 border-b border-slate-900">
          <div className="w-9 h-9 bg-gradient-to-tr from-primary-600 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg shadow-primary-500/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-sm leading-tight text-white tracking-wide">Animesh AI</h2>
            <span className="text-xs text-slate-400">Assistant Hub</span>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-4 py-6 space-y-1.5 scrollbar-thin">
          {[
            { id: 'home', label: 'Home Dashboard', icon: Home },
            { id: 'chat', label: 'AI Conversations', icon: MessageSquare },
            { id: 'agents', label: 'Multi-Agents', icon: Shield },
            { id: 'memory', label: 'Long-term Memory', icon: Brain },
            { id: 'research', label: 'Web Intelligence', icon: TrendingUp },
            { id: 'marketing', label: 'Marketing Agent', icon: Award },
            { id: 'crm', label: 'CRM Contacts', icon: UserCheck },
            { id: 'leads', label: 'Leads & Pipeline', icon: Layers },
            { id: 'gmail', label: 'Gmail Account', icon: Mail },
            { id: 'telegram', label: 'Telegram Bot', icon: TelegramIcon },
            { id: 'sheets', label: 'Google Sheets', icon: Grid },
            { id: 'calendar', label: 'Calendar Manager', icon: CalendarIcon },
            { id: 'automation', label: 'Workflows', icon: CloudLightning },
            { id: 'tasks', label: 'Task List', icon: CheckSquare },
            { id: 'files', label: 'File Manager', icon: FileText },
            { id: 'settings', label: 'System Settings', icon: SettingsIcon },
          ].map(item => {
            const Icon = item.icon;
            const active = currentTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setCurrentTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm transition-all duration-200 ${
                  active 
                    ? 'bg-gradient-to-r from-primary-600/20 to-indigo-600/10 text-white font-medium border border-primary-500/30 shadow-inner' 
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900/50'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-primary-400' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-900 space-y-4">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-300">
              AD
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">Administrator</p>
              <p className="text-[10px] text-slate-500 truncate">Local Session</p>
            </div>
            <button onClick={handleLogout} className="text-slate-500 hover:text-rose-400 transition-colors">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Workspace Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Navbar */}
        <header className="h-16 bg-slate-950/40 border-b border-slate-800/80 backdrop-blur-md flex items-center justify-between px-8 z-10">
          <div className="flex items-center gap-6 flex-1 max-w-md">
            <div className="relative w-full">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="text" 
                placeholder="Global command search..." 
                className="w-full glass-input pl-10 py-1.5 text-xs" 
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
              />
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Active Model */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 glow-animation" />
              <span className="text-slate-400">Model:</span>
              <span className="font-semibold text-slate-200">{activeModel}</span>
            </div>

            {/* System Status */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs">
              <span className={`w-1.5 h-1.5 rounded-full ${systemStatus === 'online' ? 'bg-emerald-500' : 'bg-rose-500'}`} />
              <span className="text-slate-400">Status:</span>
              <span className="font-semibold text-slate-200 capitalize">{systemStatus}</span>
            </div>

            {/* Notification Bell */}
            <div className="relative group">
              <button className="relative p-2 rounded-lg hover:bg-slate-900 text-slate-400 hover:text-white transition-colors">
                <Bell className="w-4.5 h-4.5" />
                <span className="absolute top-1 right-1 w-2 h-2 bg-rose-500 rounded-full" />
              </button>
              <div className="absolute right-0 mt-2 w-80 glass-panel border-slate-800 p-4 hidden group-hover:block z-50 shadow-2xl">
                <h4 className="font-bold text-xs text-white uppercase tracking-wider mb-2">Notification Logs</h4>
                <div className="space-y-2">
                  {notifications.map((n, i) => (
                    <div key={i} className="text-[11px] text-slate-300 border-b border-slate-900 pb-1.5 last:border-0">
                      {n}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Content Body */}
        <main className="flex-1 overflow-y-auto p-8 relative scrollbar-thin">
          
          {/* TAB 1: HOME DASHBOARD */}
          {currentTab === 'home' && (
            <div className="space-y-8 animate-fade-in">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-3xl font-extrabold text-white tracking-tight">System Command Hub</h1>
                  <p className="text-slate-400 text-sm mt-1">Real-time status updates and overview widgets.</p>
                </div>
              </div>

              {/* Grid Widgets */}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-6">
                {[
                  { title: "Conversations", value: conversations.length, label: "Private Chats", icon: MessageSquare, color: "text-indigo-400" },
                  { title: "CRM Leads", value: leads.length, label: "Pipeline Deals", icon: Layers, color: "text-cyber-blue" },
                  { title: "Stored Memories", value: memories.length, label: "Long-term Facts", icon: Brain, color: "text-cyber-purple" },
                  { title: "Pending Tasks", value: tasks.filter(t => t.status !== 'completed').length, label: "Actions items", icon: CheckSquare, color: "text-cyber-rose" },
                  { title: "Active Agents", value: agents.length, label: "Local Services", icon: Shield, color: "text-cyber-emerald" },
                  { title: "Workflows", value: workflows.length, label: "Triggers Active", icon: CloudLightning, color: "text-cyber-amber" },
                ].map((w, i) => {
                  const Icon = w.icon;
                  return (
                    <div key={i} className="glass-panel p-5 border-slate-800/80 hover:scale-[1.02] transition-transform">
                      <div className="flex justify-between items-start mb-3">
                        <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500">{w.title}</span>
                        <Icon className={`w-4 h-4 ${w.color}`} />
                      </div>
                      <h3 className="text-2xl font-bold text-white leading-none">{w.value}</h3>
                      <p className="text-slate-400 text-[11px] mt-1.5">{w.label}</p>
                    </div>
                  );
                })}
              </div>

              {/* Grid Contents */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* 1. Today's Tasks */}
                <div className="glass-panel p-6 border-slate-800">
                  <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-900">
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <CheckSquare className="w-4 h-4 text-rose-500" />
                      <span>Today's Actions</span>
                    </h3>
                    <button onClick={() => setCurrentTab('tasks')} className="text-xs text-primary-400 hover:underline">View All</button>
                  </div>
                  <div className="space-y-3.5">
                    {tasks.slice(0, 4).map((t, i) => (
                      <div key={i} className="flex items-center gap-3">
                        <button onClick={() => toggleTaskStatus(t)} className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${t.status === 'completed' ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-700 hover:border-slate-500'}`}>
                          {t.status === 'completed' && <CheckCircle className="w-3.5 h-3.5" />}
                        </button>
                        <span className={`text-xs flex-1 truncate ${t.status === 'completed' ? 'line-through text-slate-500' : 'text-slate-300'}`}>{t.title}</span>
                        <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded border border-opacity-30 ${t.priority === 'high' ? 'bg-rose-500/10 text-rose-400 border-rose-500' : t.priority === 'medium' ? 'bg-amber-500/10 text-amber-400 border-amber-500' : 'bg-slate-500/10 text-slate-400 border-slate-500'}`}>{t.priority}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 2. Lead Pipeline Stage Summary */}
                <div className="glass-panel p-6 border-slate-800">
                  <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-900">
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <Layers className="w-4 h-4 text-blue-500" />
                      <span>CRM Pipeline Deals</span>
                    </h3>
                    <button onClick={() => setCurrentTab('leads')} className="text-xs text-primary-400 hover:underline">View Pipeline</button>
                  </div>
                  <div className="space-y-4">
                    {leads.slice(0, 3).map((l, i) => (
                      <div key={i} className="flex items-center justify-between text-xs p-2 rounded bg-slate-950/40 border border-slate-900">
                        <div>
                          <p className="font-semibold text-slate-200">{l.contact?.name || "Unknown Lead"}</p>
                          <p className="text-[10px] text-slate-500">{l.interest || "Consulting"}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-white">${l.value}</p>
                          <span className="text-[9px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/30 uppercase font-bold">{l.pipeline_stage}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Calendar & Meetings */}
                <div className="glass-panel p-6 border-slate-800">
                  <div className="flex justify-between items-center mb-4 pb-3 border-b border-slate-900">
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <CalendarIcon className="w-4 h-4 text-purple-500" />
                      <span>Calendar Agenda</span>
                    </h3>
                    <button onClick={() => setCurrentTab('calendar')} className="text-xs text-primary-400 hover:underline">Open Schedule</button>
                  </div>
                  <div className="space-y-3.5">
                    {calendarEvents.slice(0, 3).map((c, i) => (
                      <div key={i} className="flex items-start gap-3 text-xs">
                        <Clock className="w-4 h-4 text-purple-400 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-semibold text-slate-200">{c.title}</p>
                          <p className="text-[10px] text-slate-500">{new Date(c.start_time).toLocaleString()}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CHAT INTERFACE */}
          {currentTab === 'chat' && (
            <div className="h-[calc(100vh-8.5rem)] flex gap-8 animate-fade-in">
              {/* Left column: Conversations history list */}
              <div className="w-80 glass-panel border-slate-800/80 flex flex-col overflow-hidden">
                <div className="p-4 border-b border-slate-900 flex justify-between items-center">
                  <h3 className="font-bold text-xs uppercase tracking-wider text-slate-400">Conversations</h3>
                  <button onClick={handleNewConversation} className="p-1.5 hover:bg-slate-900 rounded-lg text-primary-400 hover:text-white transition-colors">
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex-1 overflow-y-auto p-3 space-y-2">
                  {conversations.map(c => (
                    <div 
                      key={c.id} 
                      onClick={() => selectConversation(c.id)}
                      className={`group flex items-center justify-between p-3 rounded-xl cursor-pointer border transition-all ${
                        currentConversation?.id === c.id 
                          ? 'bg-slate-900 border-primary-500/30' 
                          : 'border-transparent hover:bg-slate-900/40 hover:border-slate-800'
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-slate-200 truncate">{c.title}</p>
                        <span className="text-[9px] text-slate-500">{c.model}</span>
                      </div>
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteConversation(c.id);
                        }} 
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-500 hover:text-rose-400 rounded transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right column: Main Chat Area */}
              <div className="flex-1 glass-panel border-slate-800/80 flex flex-col overflow-hidden">
                {currentConversation ? (
                  <>
                    <div className="p-4 border-b border-slate-900 flex justify-between items-center bg-slate-950/20">
                      <div>
                        <h3 className="text-sm font-bold text-white">{currentConversation.title}</h3>
                        <span className="text-[10px] text-slate-500">Model: {currentConversation.model}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button 
                          onClick={() => handleSpeak(currentConversation.messages[currentConversation.messages.length - 1]?.content || "")}
                          className="p-2 hover:bg-slate-900 rounded-lg text-slate-400 hover:text-white transition-colors"
                          title="Speak last response"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Messages Body */}
                    <div className="flex-1 overflow-y-auto p-6 space-y-6">
                      {currentConversation.messages.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-center max-w-sm mx-auto space-y-4">
                          <div className="w-12 h-12 rounded-full bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                            <Brain className="w-6 h-6" />
                          </div>
                          <h4 className="font-bold text-sm text-slate-200">Personal AI assistant initialized.</h4>
                          <p className="text-xs text-slate-500">Send an instruction to query your research agent, schedule meetings, score pipeline leads, or trigger system rules.</p>
                        </div>
                      ) : (
                        currentConversation.messages.map((m, i) => (
                          <div key={i} className={`flex gap-4 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            {m.role !== 'user' && (
                              <div className="w-8 h-8 rounded-lg bg-indigo-600/20 flex items-center justify-center border border-indigo-500/30 text-indigo-400 flex-shrink-0">
                                <Sparkles className="w-4 h-4" />
                              </div>
                            )}
                            <div className={`max-w-[70%] p-4 rounded-2xl text-xs leading-relaxed border ${
                              m.role === 'user' 
                                ? 'bg-primary-600/10 border-primary-500/30 text-slate-100 rounded-tr-none' 
                                : 'bg-slate-900/80 border-slate-800 text-slate-200 rounded-tl-none shadow-sm shadow-black/10'
                            }`}>
                              <div className="whitespace-pre-line prose prose-invert max-w-none">
                                {m.content}
                              </div>
                              <div className="flex justify-between items-center mt-3 pt-2 border-t border-slate-900 text-[9px] text-slate-500">
                                <span>{new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                                <div className="flex gap-2">
                                  <button onClick={() => navigator.clipboard.writeText(m.content)} className="hover:text-slate-300" title="Copy text">
                                    <Copy className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>
                            </div>
                            {m.role === 'user' && (
                              <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 text-slate-400 flex-shrink-0">
                                <User className="w-4 h-4" />
                              </div>
                            )}
                          </div>
                        ))
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    {/* Advanced Chat Controls */}
                    <div className="px-6 py-2 border-t border-slate-900 flex flex-wrap gap-4 items-center bg-slate-950/40 text-xs">
                      <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-white transition-colors">
                        <input 
                          type="checkbox" 
                          checked={useConsensus} 
                          onChange={e => setUseConsensus(e.target.checked)} 
                          className="rounded border-slate-800 bg-slate-950 text-primary-500 focus:ring-primary-500/30"
                        />
                        <span>Consensus Panel (3 Agents Vote)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer text-slate-400 hover:text-white transition-colors">
                        <input 
                          type="checkbox" 
                          checked={useSelfCorrection} 
                          onChange={e => setUseSelfCorrection(e.target.checked)} 
                          className="rounded border-slate-800 bg-slate-950 text-primary-500 focus:ring-primary-500/30"
                        />
                        <span>Agent Self-Correction Loop</span>
                      </label>
                      <div className="flex-1" />
                      {isWsStreaming ? (
                        <button 
                          type="button" 
                          onClick={stopVoiceStreaming} 
                          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 text-rose-400 border border-rose-500/30 font-semibold animate-pulse"
                        >
                          <span className="w-2 h-2 rounded-full bg-rose-500" />
                          <span>Stop WebSocket Stream</span>
                        </button>
                      ) : (
                        <button 
                          type="button" 
                          onClick={startVoiceStreaming} 
                          className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/30 font-semibold hover:bg-primary-500/20 transition-all"
                        >
                          <Mic className="w-3.5 h-3.5" />
                          <span>WebSocket Stream Voice</span>
                        </button>
                      )}
                    </div>

                    {/* Chat Input Bar */}
                    <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-900 flex items-center gap-3">
                      <button 
                        type="button" 
                        onClick={startVoiceInput}
                        className="p-3 hover:bg-slate-900 rounded-xl text-slate-400 hover:text-white transition-colors"
                        title="Voice Input"
                      >
                        <Mic className="w-4.5 h-4.5" />
                      </button>
                      <input 
                        type="text" 
                        placeholder="Ask anything, score a deal or draft posts..." 
                        className="flex-1 glass-input py-3" 
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        disabled={isChatLoading}
                      />
                      <button 
                        type="submit" 
                        className="glass-button-primary p-3 flex items-center justify-center"
                        disabled={isChatLoading}
                      >
                        {isChatLoading ? <RefreshCw className="w-4.5 h-4.5 animate-spin" /> : <Send className="w-4.5 h-4.5" />}
                      </button>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center">
                    <button onClick={handleNewConversation} className="glass-button-primary flex items-center gap-2">
                      <Plus className="w-4 h-4" />
                      <span>Start New Conversation</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: MULTI-AGENT MANAGEMENT */}
          {currentTab === 'agents' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Local AI Agent Orchestrator</h1>
                <p className="text-slate-400 text-sm mt-1">Configure individual agents triggers, system prompts, and temperatures.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {agents.map(agent => (
                  <div key={agent.id} className="glass-panel border-slate-800 p-6 flex flex-col justify-between hover:shadow-indigo-500/5 hover:border-indigo-500/20">
                    <div>
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-bold text-sm text-white">{agent.name}</h3>
                          <span className="text-[9px] uppercase tracking-wider text-slate-500">{agent.id} agent</span>
                        </div>
                        <span className={`cyber-badge px-2 py-0.5 ${agent.is_active ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500' : 'bg-rose-500/10 text-rose-400 border-rose-500'}`}>
                          {agent.is_active ? 'active' : 'inactive'}
                        </span>
                      </div>

                      <div className="space-y-4">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1">System Instructions</label>
                          <textarea 
                            className="w-full h-32 glass-input text-xs p-2 leading-relaxed" 
                            defaultValue={agent.system_prompt}
                            onBlur={(e) => handleUpdateAgentPrompt(agent.id, e.target.value, agent.temperature)}
                          />
                        </div>
                        
                        <div>
                          <div className="flex justify-between text-[10px] uppercase font-bold text-slate-500 mb-1">
                            <span>Temperature</span>
                            <span>{agent.temperature}</span>
                          </div>
                          <input 
                            type="range" 
                            min="0" 
                            max="1" 
                            step="0.1" 
                            defaultValue={agent.temperature} 
                            className="w-full accent-primary-500"
                            onMouseUp={(e) => handleUpdateAgentPrompt(agent.id, agent.system_prompt, parseFloat((e.target as HTMLInputElement).value))}
                          />
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-900">
                      <span className="text-[10px] uppercase font-bold text-slate-500 block mb-2">Capabilities</span>
                      <div className="flex flex-wrap gap-1.5">
                        {JSON.parse(agent.capabilities || '[]').map((cap: string, i: number) => (
                          <span key={i} className="text-[9px] bg-slate-900 border border-slate-800 text-slate-400 px-2 py-0.5 rounded-full">{cap}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: LONG-TERM MEMORY */}
          {currentTab === 'memory' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Associative Long-Term Memory</h1>
                <p className="text-slate-400 text-sm mt-1">Manage semantic vector embeddings extracted automatically from conversations.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Manual memory creation form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4 flex items-center gap-2">
                    <Plus className="w-4 h-4 text-indigo-400" />
                    <span>Store New Fact</span>
                  </h3>
                  <form onSubmit={handleAddMemory} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Memory Category</label>
                      <select className="w-full glass-input" value={newMemoryCategory} onChange={e => setNewMemoryCategory(e.target.value)}>
                        {["Personal Preferences", "Business Information", "Projects", "Contacts", "Tasks", "Notes", "Learning History"].map(cat => (
                          <option key={cat} value={cat} className="bg-slate-900">{cat}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Fact details</label>
                      <textarea 
                        rows={4} 
                        className="w-full glass-input" 
                        placeholder="e.g. Animesh sengupta prefers local deepseek-r1:8b for code analysis."
                        value={newMemoryContent}
                        onChange={e => setNewMemoryContent(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Tags (comma-separated)</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="coding,preferences,profile"
                        value={newMemoryTags}
                        onChange={e => setNewMemoryTags(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Commit Memory</button>
                  </form>
                </div>

                {/* Stored memories list */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Memory Records</h3>
                  <div className="space-y-4">
                    {memories.map(mem => (
                      <div key={mem.id} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 hover:border-indigo-500/20 transition-all flex justify-between items-start gap-4">
                        <div>
                          <div className="flex gap-2 items-center mb-1">
                            <span className="text-[9px] px-2 py-0.5 bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 font-bold uppercase rounded-full">{mem.category}</span>
                            <span className="text-[9px] text-slate-500">Score: {mem.importance}★</span>
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{mem.content}</p>
                          {mem.tags && (
                            <div className="flex gap-1.5 mt-2.5">
                              {mem.tags.split(',').map((t, i) => (
                                <span key={i} className="text-[9px] bg-slate-900 border border-slate-800 text-slate-500 px-2 py-0.5 rounded-full">#{t.trim()}</span>
                              ))}
                            </div>
                          )}
                        </div>
                        <button onClick={() => handleDeleteMemory(mem.id)} className="text-slate-500 hover:text-rose-400 transition-colors p-1">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: WEB INTELLIGENCE / RESEARCH REPORTS */}
          {currentTab === 'research' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Competitor & Web Intelligence</h1>
                <p className="text-slate-400 text-sm mt-1">Request SWOT profile matrices, keyword strategies, and competitor audits from the Research Agent.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Query Input */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">New Audit Request</h3>
                  <form onSubmit={handleRequestResearch} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Intelligence Type</label>
                      <select className="w-full glass-input" value={researchType} onChange={e => setResearchType(e.target.value)}>
                        {["Competitor", "SWOT", "Trend", "Keyword", "General"].map(t => (
                          <option key={t} value={t} className="bg-slate-900">{t} Audit</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Target Domain or Query Topic</label>
                      <textarea 
                        rows={4} 
                        className="w-full glass-input" 
                        placeholder="e.g. Perform competitor analysis on Vercel v0 for local code synthesis platforms."
                        value={researchQuery}
                        onChange={e => setResearchQuery(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="w-full glass-button-primary flex items-center justify-center gap-2" disabled={isChatLoading}>
                      {isChatLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                      <span>Launch Research Scraper</span>
                    </button>
                  </form>
                </div>

                {/* Reports History */}
                <div className="lg:col-span-2 space-y-6">
                  <div className="glass-panel p-6 border-slate-800">
                    <h3 className="font-bold text-sm text-white mb-6">Generated Intelligence Logs</h3>
                    <div className="space-y-4">
                      {researchReports.map(rep => (
                        <div key={rep.id} className="p-5 rounded-xl bg-slate-950/40 border border-slate-900 space-y-3">
                          <div className="flex justify-between items-center pb-2.5 border-b border-slate-900">
                            <div>
                              <h4 className="font-bold text-xs text-white">{rep.query}</h4>
                              <span className="text-[9px] text-slate-500">{new Date(rep.created_at).toLocaleString()}</span>
                            </div>
                            <span className="text-[9px] px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/30 uppercase font-bold rounded-full">{rep.report_type} Report</span>
                          </div>
                          <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap max-h-48 overflow-y-auto pr-2 scrollbar-thin">
                            {rep.content}
                          </div>
                          <div className="text-[9px] text-slate-500 flex gap-2">
                            <span className="font-semibold text-slate-400">Sources indexed:</span>
                            <span>{JSON.parse(rep.sources || '[]').join(', ')}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: MARKETING CALENDAR */}
          {currentTab === 'marketing' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Copywriting & Marketing Assistant</h1>
                <p className="text-slate-400 text-sm mt-1">Generate educational, promo, or product launch drafts using Platform Templates.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Generation Form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Draft Campaign</h3>
                  <form onSubmit={handleGenerateCampaign} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Social Platform</label>
                      <select className="w-full glass-input" value={newPostPlatform} onChange={e => setNewPostPlatform(e.target.value)}>
                        {["LinkedIn", "Instagram", "Facebook", "X", "Email Campaign", "Ad Copy"].map(p => (
                          <option key={p} value={p} className="bg-slate-900">{p}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Template Format</label>
                      <select className="w-full glass-input" value={newPostType} onChange={e => setNewPostType(e.target.value)}>
                        {["Promotional", "Educational", "Storytelling", "Product Launch", "Testimonial"].map(t => (
                          <option key={t} value={t} className="bg-slate-900">{t} Style</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Creative Outline (Prompt)</label>
                      <textarea 
                        rows={4} 
                        className="w-full glass-input" 
                        placeholder="e.g. Write an educational post demonstrating why local ChromaDB and SQLite is faster for offline data storage than MongoDB."
                        value={newPostPrompt}
                        onChange={e => setNewPostPrompt(e.target.value)}
                      />
                    </div>
                    <button type="submit" className="w-full glass-button-primary flex items-center justify-center gap-2" disabled={isChatLoading}>
                      {isChatLoading ? <RefreshCw className="w-4.5 h-4.5 animate-spin" /> : <Sparkles className="w-4.5 h-4.5" />}
                      <span>Synthesize Marketing Draft</span>
                    </button>
                  </form>
                </div>

                {/* Drafts Calendar Schedule */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Marketing Content Calendar</h3>
                  <div className="space-y-4">
                    {marketingContent.map(post => (
                      <div key={post.id} className="p-5 rounded-xl bg-slate-950/40 border border-slate-900 space-y-3">
                        <div className="flex justify-between items-center">
                          <div className="flex gap-2">
                            <span className="text-[9px] px-2.5 py-0.5 bg-purple-500/10 text-purple-400 border border-purple-500/30 uppercase font-bold rounded-full">{post.platform}</span>
                            <span className="text-[9px] px-2.5 py-0.5 bg-slate-900 border border-slate-800 text-slate-400 uppercase font-bold rounded-full">{post.content_type}</span>
                          </div>
                          <span className="text-[9px] uppercase font-semibold text-slate-500">{post.status}</span>
                        </div>
                        <div className="text-xs text-slate-300 leading-relaxed whitespace-pre-wrap">
                          {post.text_content}
                        </div>
                        <div className="text-[9px] text-slate-500 pt-2 border-t border-slate-900">
                          Created on: {new Date(post.created_at).toLocaleString()}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: CRM CONTACTS */}
          {currentTab === 'crm' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">CRM Contacts Directory</h1>
                <p className="text-slate-400 text-sm mt-1">Manage database of customers, corporate entities, leads, and custom status logs.</p>
              </div>

              <div className="glass-panel p-6 border-slate-800">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                        <th className="pb-3 pl-4">Name</th>
                        <th className="pb-3">Email Address</th>
                        <th className="pb-3">Phone</th>
                        <th className="pb-3">Company</th>
                        <th className="pb-3">Tags</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3 pr-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {contacts.map(c => (
                        <tr key={c.id} className="hover:bg-slate-900/30">
                          <td className="py-3.5 pl-4 font-semibold text-slate-200">{c.name}</td>
                          <td className="py-3.5 text-slate-300">{c.email || 'N/A'}</td>
                          <td className="py-3.5 text-slate-400">{c.phone || 'N/A'}</td>
                          <td className="py-3.5 text-slate-300">{c.company || 'N/A'}</td>
                          <td className="py-3.5">
                            <div className="flex gap-1">
                              {(c.tags || 'contacts').split(',').map((tag, i) => (
                                <span key={i} className="text-[8px] bg-slate-950 border border-slate-800 text-slate-500 px-2 py-0.5 rounded-full">{tag.trim()}</span>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5">
                            <span className={`text-[9px] px-2 py-0.5 font-bold uppercase rounded border ${c.status === 'customer' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' : 'bg-blue-500/10 text-cyber-blue border-blue-500/30'}`}>
                              {c.status}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 text-right">
                            <button onClick={async () => {
                              try {
                                await api.crm.deleteContact(c.id);
                                loadInitialData();
                              } catch (e) { console.error(e); }
                            }} className="text-slate-500 hover:text-rose-400">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: LEADS & PIPELINE */}
          {currentTab === 'leads' && (
            <div className="space-y-8 animate-fade-in">
              <div className="flex justify-between items-center">
                <div>
                  <h1 className="text-3xl font-extrabold text-white tracking-tight">Sales Lead Pipeline</h1>
                  <p className="text-slate-400 text-sm mt-1">Track pipeline stage values, deal statuses, and score indexes.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
                {/* 1. Add Lead Form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Capture New Deal</h3>
                  <form onSubmit={handleAddLead} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Contact Name</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="John Doe" 
                        value={newLeadName}
                        onChange={e => setNewLeadName(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Email Address</label>
                      <input 
                        type="email" 
                        className="w-full glass-input" 
                        placeholder="john@example.com" 
                        value={newLeadEmail}
                        onChange={e => setNewLeadEmail(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Phone Number</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="+91-000000000" 
                        value={newLeadPhone}
                        onChange={e => setNewLeadPhone(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Product Interest</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="Local LLM Server" 
                        value={newLeadInterest}
                        onChange={e => setNewLeadInterest(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Estimated Deal Value ($)</label>
                      <input 
                        type="number" 
                        className="w-full glass-input" 
                        value={newLeadValue}
                        onChange={e => setNewLeadValue(parseInt(e.target.value))}
                      />
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Create Lead Card</button>
                  </form>
                </div>

                {/* 2. Pipeline Stages Board */}
                <div className="lg:col-span-3 grid grid-cols-1 md:grid-cols-3 gap-6">
                  {["New Lead", "Interested", "Demo Scheduled", "Converted"].map(stage => {
                    const stageLeads = leads.filter(l => l.pipeline_stage === stage);
                    return (
                      <div key={stage} className="glass-panel p-4 border-slate-900/80 bg-slate-950/20 flex flex-col space-y-4">
                        <div className="flex justify-between items-center pb-2 border-b border-slate-900">
                          <h4 className="font-bold text-xs uppercase tracking-wider text-slate-400">{stage}</h4>
                          <span className="text-[10px] px-2 py-0.5 bg-slate-900 text-slate-400 font-bold rounded">{stageLeads.length}</span>
                        </div>

                        <div className="flex-1 space-y-3 overflow-y-auto max-h-[500px]">
                          {stageLeads.map(lead => (
                            <div key={lead.id} className="p-4 rounded-xl bg-slate-950/60 border border-slate-800 hover:border-primary-500/30 transition-all space-y-3.5">
                              <div>
                                <h5 className="font-bold text-xs text-white">{lead.contact?.name || "Unknown"}</h5>
                                <span className="text-[9px] text-slate-500 block truncate">{lead.interest}</span>
                              </div>
                              
                              <div className="flex justify-between items-center text-[10px]">
                                <span className="font-bold text-indigo-400">${lead.value}</span>
                                <span className={`text-[8px] uppercase px-1.5 py-0.5 rounded font-bold ${lead.score === 'hot' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'}`}>{lead.score}</span>
                              </div>

                              <div className="flex justify-between gap-1 pt-2 border-t border-slate-900">
                                {stage !== "Converted" && (
                                  <button 
                                    onClick={() => updateLeadStage(lead.id, stage === "New Lead" ? "Interested" : stage === "Interested" ? "Demo Scheduled" : "Converted")}
                                    className="text-[9px] text-primary-400 hover:underline flex items-center gap-0.5"
                                  >
                                    <span>Advance</span>
                                    <ChevronRight className="w-3 h-3" />
                                  </button>
                                )}
                                <button onClick={() => deleteLead(lead.id)} className="text-[9px] text-slate-500 hover:text-rose-400">Delete</button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* TAB 9: GMAIL INTEGRATION */}
          {currentTab === 'gmail' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Gmail Control Hub</h1>
                <p className="text-slate-400 text-sm mt-1">Read summaries, generate quick AI reply suggestions, and compose draft emails.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Send/Draft Email form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Compose Mail</h3>
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    const target = e.target as any;
                    await api.integrations.sendEmail(target.to.value, target.subject.value, target.body.value);
                    target.reset();
                    addNotification("Email sent successfully.");
                  }} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Recipient (To)</label>
                      <input type="email" name="to" className="w-full glass-input" placeholder="client@example.com" required />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Subject</label>
                      <input type="text" name="subject" className="w-full glass-input" placeholder="Project updates" required />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Message Body</label>
                      <textarea rows={5} name="body" className="w-full glass-input" placeholder="Hi..." required />
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Transmit Email</button>
                  </form>
                </div>

                {/* Inbox summary */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Inbox AI Summaries</h3>
                  <div className="space-y-5">
                    {[
                      { sender: "John Doe <john@example.com>", subject: "Lead inquiry", summary: "Requesting pricing for custom local AI setup. High interest in Offline DeepSeek server.", category: "Important" },
                      { sender: "GitHub Alerts <alerts@github.com>", subject: "Security vulnerabilities", summary: "A dependency error has been detected. Prompt action requested.", category: "Updates" },
                      { sender: "Netflix <promo@netflix.com>", subject: "Sci-fi listings", summary: "Marketing newsletter with sci-fi movies, trailers, and suggestions.", category: "Promotions" }
                    ].map((mail, i) => (
                      <div key={i} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 space-y-2">
                        <div className="flex justify-between items-center">
                          <span className="text-[9px] px-2 py-0.5 bg-slate-900 border border-slate-850 text-indigo-400 font-bold rounded-full">{mail.category}</span>
                          <span className="text-[10px] text-slate-500">1 hour ago</span>
                        </div>
                        <div>
                          <h4 className="font-bold text-xs text-white">{mail.subject}</h4>
                          <p className="text-[10px] text-slate-400">{mail.sender}</p>
                        </div>
                        <p className="text-xs text-slate-300 bg-slate-950/60 p-2.5 rounded border border-slate-900/60 leading-relaxed">
                          <strong>AI Summary:</strong> {mail.summary}
                        </p>
                        <div className="flex justify-end gap-2 pt-1.5">
                          <button 
                            onClick={() => {
                              alert(`Suggested Draft: "Hi, thank you for reaching out! Let's arrange a sync this Thursday at 11:30 AM to discuss local AI solutions..."`);
                            }}
                            className="text-[10px] text-primary-400 hover:underline"
                          >
                            Suggest Auto-Reply
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 10: TELEGRAM INTEGRATION */}
          {currentTab === 'telegram' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Telegram Alerts & Bot logs</h1>
                <p className="text-slate-400 text-sm mt-1">Configure bot webhooks, send direct messages, and inspect lead conversion alerts.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                {/* Send Alert Form */}
                <div className="glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-4">Send System Notice</h3>
                  <form onSubmit={async (e) => {
                    e.preventDefault();
                    const target = e.target as any;
                    await api.integrations.sendTelegram(target.message.value);
                    target.reset();
                    addNotification("Telegram message transmitted.");
                  }} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Custom Alert Text</label>
                      <textarea rows={4} name="message" className="w-full glass-input" placeholder="🚨 Alert: Lead conversion sequence triggered on local server..." required />
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Send Message</button>
                  </form>
                </div>

                {/* Simulated notifications sent */}
                <div className="glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-4">Alert Trigger History</h3>
                  <div className="space-y-3.5 text-xs">
                    {[
                      { text: "🚨 High-value Lead Alert: Animesh Sengupta registered interest in 'Local LLMs'", time: "45 min ago" },
                      { text: "📅 Sync Task Created: 'Review Lead pipeline with Sales Agent'", time: "2 hours ago" },
                      { text: "📊 Google Sheets update successfully exported (3 rows updated).", time: "1 day ago" }
                    ].map((alertItem, i) => (
                      <div key={i} className="flex justify-between items-start p-3.5 bg-slate-950/40 border border-slate-900 rounded-xl">
                        <span className="text-slate-300 flex-1 pr-4 leading-normal">{alertItem.text}</span>
                        <span className="text-[10px] text-slate-500 flex-shrink-0">{alertItem.time}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 11: GOOGLE SHEETS */}
          {currentTab === 'sheets' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Google Sheets Synced Data</h1>
                <p className="text-slate-400 text-sm mt-1">Export, import, and sync database contents directly to your active Google Spreadsheets.</p>
              </div>

              <div className="glass-panel p-6 border-slate-800">
                <div className="flex justify-between items-center mb-6">
                  <div>
                    <h3 className="font-bold text-sm text-white">Active Spreadsheet</h3>
                    <p className="text-[11px] text-slate-500">Connected sheet ID: {"animesh_leads_sync"}</p>
                  </div>
                  <button onClick={loadInitialData} className="glass-button-secondary flex items-center gap-2 text-xs">
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Fetch Sheet Rows</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 font-bold uppercase tracking-wider">
                        <th className="pb-3 pl-4">Name</th>
                        <th className="pb-3">Email Address</th>
                        <th className="pb-3">Phone</th>
                        <th className="pb-3">Status</th>
                        <th className="pb-3 pr-4">Source</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-900">
                      {[
                        ["Alice Johnson", "alice@example.com", "+1-234-567-890", "Interested", "Website"],
                        ["Bob Smith", "bob@example.com", "+1-987-654-321", "Demo Scheduled", "Cold Outreach"],
                        ["Charlie Brown", "charlie@example.com", "+1-555-666-777", "New Lead", "Telegram Bot"]
                      ].map((row, i) => (
                        <tr key={i} className="hover:bg-slate-900/30">
                          <td className="py-3.5 pl-4 font-semibold text-slate-200">{row[0]}</td>
                          <td className="py-3.5 text-slate-300">{row[1]}</td>
                          <td className="py-3.5 text-slate-400">{row[2]}</td>
                          <td className="py-3.5">
                            <span className="text-[9px] px-2 py-0.5 bg-blue-500/10 text-blue-400 font-bold uppercase rounded border border-blue-500/20">{row[3]}</span>
                          </td>
                          <td className="py-3.5 pr-4 text-slate-400">{row[4]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 12: CALENDAR MANAGER */}
          {currentTab === 'calendar' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Google Calendar & AI Scheduler</h1>
                <p className="text-slate-400 text-sm mt-1">Manage corporate appointments with intelligent meeting slot recommendations and conflict alarms.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Quick Add Form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Book Meeting</h3>
                  <form onSubmit={handleAddCalendarEvent} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Meeting Title</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="Strategy Consultation" 
                        value={newCalendarTitle}
                        onChange={e => setNewCalendarTitle(e.target.value)}
                        required 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Start Date & Time</label>
                      <input 
                        type="datetime-local" 
                        className="w-full glass-input" 
                        value={newCalendarStart}
                        onChange={e => setNewCalendarStart(e.target.value)}
                        required 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">End Date & Time</label>
                      <input 
                        type="datetime-local" 
                        className="w-full glass-input" 
                        value={newCalendarEnd}
                        onChange={e => setNewCalendarEnd(e.target.value)}
                        required 
                      />
                    </div>

                    {calendarConflictWarning && (
                      <div className="bg-amber-500/10 border border-amber-500/30 text-amber-400 p-3 rounded-lg text-xs leading-relaxed">
                        {calendarConflictWarning}
                      </div>
                    )}

                    <button type="submit" className="w-full glass-button-primary">Schedule Event</button>
                  </form>
                </div>

                {/* Calendar Schedule list */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <div className="flex justify-between items-center mb-6">
                    <h3 className="font-bold text-sm text-white">Upcoming Events Agenda</h3>
                    <div className="flex gap-2">
                      {["Today", "Week", "Month"].map(v => (
                        <button key={v} className="text-[10px] uppercase font-bold border border-slate-800 bg-slate-900/60 px-3 py-1 rounded text-slate-400 hover:text-white transition-colors">{v}</button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-4">
                    {calendarEvents.map(evt => (
                      <div key={evt.id} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 flex justify-between items-center">
                        <div className="space-y-1">
                          <h4 className="font-bold text-xs text-white">{evt.title}</h4>
                          <div className="flex items-center gap-3 text-[10px] text-slate-500">
                            <span className="flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>{new Date(evt.start_time).toLocaleString()} - {new Date(evt.end_time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                            {evt.location && <span>📍 {evt.location}</span>}
                          </div>
                        </div>
                        
                        <button 
                          onClick={async () => {
                            try {
                              await api.integrations.deleteCalendarEvent(evt.id);
                              loadInitialData();
                            } catch (e) { console.error(e); }
                          }} 
                          className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 13: WORKFLOW AUTOMATION */}
          {currentTab === 'automation' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Workflows & n8n triggers</h1>
                <p className="text-slate-400 text-sm mt-1">Connect trigger events to target pipeline actions directly on the local server.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Workflow Builder Form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Design Automation</h3>
                  <form onSubmit={handleAddWorkflow} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Rule Name</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="Sync new hot deals" 
                        value={newWorkflowName}
                        onChange={e => setNewWorkflowName(e.target.value)}
                        required 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Event Trigger (When...)</label>
                      <select className="w-full glass-input" value={newWorkflowTrigger} onChange={e => setNewWorkflowTrigger(e.target.value)}>
                        <option value="lead_created" className="bg-slate-900">New CRM Lead Created</option>
                        <option value="email_received" className="bg-slate-900">Important Email Received</option>
                        <option value="telegram_received" className="bg-slate-900">Telegram Bot Message Received</option>
                        <option value="calendar_created" className="bg-slate-900">Calendar Sync Event Created</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">System Action (Do...)</label>
                      <select className="w-full glass-input" value={newWorkflowAction} onChange={e => setNewWorkflowAction(e.target.value)}>
                        <option value="send_email" className="bg-slate-900">Draft suggestion in Gmail</option>
                        <option value="send_telegram" className="bg-slate-900">Send Telegram Channel alert</option>
                        <option value="update_sheet" className="bg-slate-900">Append row in Google Sheet</option>
                        <option value="create_task" className="bg-slate-900">Generate high-priority Task</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Deploy Automation Rule</button>
                  </form>
                </div>

                {/* Workflow List */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Active Workflows</h3>
                  <div className="space-y-4">
                    {workflows.map(wf => (
                      <div key={wf.id} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 flex justify-between items-center">
                        <div>
                          <h4 className="font-bold text-xs text-white">{wf.name}</h4>
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            When <strong className="text-slate-300">{wf.trigger_type}</strong> then <strong className="text-indigo-400">{wf.action_type}</strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-[8px] font-bold px-2 py-0.5 rounded border border-opacity-30 ${wf.is_active ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500' : 'bg-slate-500/10 text-slate-400 border-slate-500'}`}>
                            {wf.is_active ? 'ACTIVE' : 'PAUSED'}
                          </span>
                          <button 
                            onClick={async () => {
                              try {
                                await api.automation.deleteWorkflow(wf.id);
                                loadInitialData();
                              } catch (e) { console.error(e); }
                            }}
                            className="text-slate-500 hover:text-rose-400 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Visual Automation Canvas */}
              <div className="glass-panel p-6 border-slate-800 space-y-4">
                <div>
                  <h3 className="font-bold text-sm text-white">Visual Automation Canvas</h3>
                  <p className="text-slate-500 text-[11px]">Dynamic trigger-action connector node graph representing active workflows.</p>
                </div>
                <div className="relative h-64 bg-slate-950/80 border border-slate-900 rounded-xl overflow-hidden flex items-center justify-between px-12">
                  {/* SVG overlay for connection lines */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none">
                    <path d="M 170 80 Q 250 80, 250 80 T 330 80" stroke="url(#accentGrad)" strokeWidth="3" fill="none" className="glow-animation" />
                    <path d="M 170 180 Q 250 180, 250 180 T 330 180" stroke="url(#accentGrad)" strokeWidth="3" fill="none" className="glow-animation" />
                    <defs>
                      <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="var(--primary-500)" />
                        <stop offset="100%" stopColor="#4f46e5" />
                      </linearGradient>
                    </defs>
                  </svg>
                  
                  {/* Left Column: Triggers */}
                  <div className="flex flex-col gap-8 z-10">
                    <div className="w-44 p-3 bg-slate-900 border border-slate-800 rounded-xl text-center shadow-lg">
                      <span className="text-[9px] font-bold text-primary-400 uppercase tracking-widest block mb-1">Trigger</span>
                      <h4 className="font-bold text-xs text-white">New Lead Created</h4>
                      <p className="text-[9px] text-slate-500 mt-1">CRM Database Event</p>
                    </div>
                    
                    <div className="w-44 p-3 bg-slate-900 border border-slate-800 rounded-xl text-center shadow-lg">
                      <span className="text-[9px] font-bold text-primary-400 uppercase tracking-widest block mb-1">Trigger</span>
                      <h4 className="font-bold text-xs text-white">Email Received</h4>
                      <p className="text-[9px] text-slate-500 mt-1">Gmail IMAP Check</p>
                    </div>
                  </div>
                  
                  {/* Connection Node Circle */}
                  <div className="w-8 h-8 rounded-full bg-slate-900 border-2 border-primary-500 flex items-center justify-center text-xs text-primary-400 font-bold z-10 glow-animation">
                    ★
                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex flex-col gap-8 z-10">
                    <div className="w-44 p-3 bg-slate-900 border border-slate-800 rounded-xl text-center shadow-lg">
                      <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest block mb-1">Action</span>
                      <h4 className="font-bold text-xs text-white">Send Telegram Msg</h4>
                      <p className="text-[9px] text-slate-500 mt-1">Telegram Bot API</p>
                    </div>
                    
                    <div className="w-44 p-3 bg-slate-900 border border-slate-800 rounded-xl text-center shadow-lg">
                      <span className="text-[9px] font-bold text-indigo-400 uppercase tracking-widest block mb-1">Action</span>
                      <h4 className="font-bold text-xs text-white">Draft Gmail Suggest</h4>
                      <p className="text-[9px] text-slate-500 mt-1">Gmail SMTP Relay</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 14: TASK LIST */}
          {currentTab === 'tasks' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Today's System Tasks</h1>
                <p className="text-slate-400 text-sm mt-1">Manage business items, deadlines, and agent assigned priorities.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Add task Form */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Create Action Item</h3>
                  <form onSubmit={handleAddTask} className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Task Title</label>
                      <input 
                        type="text" 
                        className="w-full glass-input" 
                        placeholder="Draft follow-up emails..." 
                        value={newTaskTitle}
                        onChange={e => setNewTaskTitle(e.target.value)}
                        required 
                      />
                    </div>
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Task Priority</label>
                      <select className="w-full glass-input" value={newTaskPriority} onChange={e => setNewTaskPriority(e.target.value as any)}>
                        <option value="low" className="bg-slate-900">Low Priority</option>
                        <option value="medium" className="bg-slate-900">Medium Priority</option>
                        <option value="high" className="bg-slate-900">High Priority</option>
                      </select>
                    </div>
                    <button type="submit" className="w-full glass-button-primary">Save Task</button>
                  </form>
                </div>

                {/* Task Checklist */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Action Checklist</h3>
                  <div className="space-y-4">
                    {tasks.map(t => (
                      <div key={t.id} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 flex justify-between items-center">
                        <div className="flex items-center gap-3">
                          <button onClick={() => toggleTaskStatus(t)} className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${t.status === 'completed' ? 'bg-emerald-500 border-emerald-400 text-slate-950' : 'border-slate-700 hover:border-slate-500'}`}>
                            {t.status === 'completed' && <CheckCircle className="w-3.5 h-3.5" />}
                          </button>
                          <span className={`text-xs font-semibold ${t.status === 'completed' ? 'line-through text-slate-500' : 'text-slate-300'}`}>{t.title}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`text-[8px] font-bold px-2 py-0.5 rounded border border-opacity-30 ${t.priority === 'high' ? 'bg-rose-500/10 text-rose-400 border-rose-500' : t.priority === 'medium' ? 'bg-amber-500/10 text-amber-400 border-amber-500' : 'bg-slate-500/10 text-slate-400 border-slate-500'}`}>
                            {t.priority.toUpperCase()}
                          </span>
                          <button onClick={() => deleteTask(t.id)} className="text-slate-500 hover:text-rose-400 p-1">
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 15: FILE MANAGER */}
          {currentTab === 'files' && (
            <div className="space-y-8 animate-fade-in">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">Local File Manager</h1>
                <p className="text-slate-400 text-sm mt-1">Upload and analyze PDF, DOCX, CSV, and TXT files for semantic search memory injection.</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Upload Panel */}
                <div className="glass-panel p-6 border-slate-800 h-fit">
                  <h3 className="font-bold text-sm text-white mb-4">Submit Document</h3>
                  <div className="border border-dashed border-slate-800 rounded-xl p-8 text-center flex flex-col items-center justify-center space-y-4 hover:border-primary-500/50 transition-all relative">
                    <Upload className="w-8 h-8 text-slate-500 glow-animation" />
                    <div>
                      <p className="text-xs font-semibold text-slate-300">Drag files here or click to browse</p>
                      <p className="text-[10px] text-slate-500 mt-1">PDF, DOCX, CSV, TXT (Max: 50MB)</p>
                    </div>
                    <input 
                      type="file" 
                      className="absolute inset-0 opacity-0 cursor-pointer" 
                      onChange={handleFileUpload}
                    />
                  </div>
                </div>

                {/* Uploaded Files list */}
                <div className="lg:col-span-2 glass-panel p-6 border-slate-800">
                  <h3 className="font-bold text-sm text-white mb-6">Processed Documents</h3>
                  <div className="space-y-4">
                    {uploadedFiles.map(file => (
                      <div key={file.id} className="p-4 rounded-xl bg-slate-950/40 border border-slate-900 space-y-2">
                        <div className="flex justify-between items-center">
                          <h4 className="font-bold text-xs text-white">{file.filename}</h4>
                          <span className="text-[9px] text-slate-500">{(file.file_size / 1024).toFixed(1)} KB</span>
                        </div>
                        <p className="text-xs text-slate-400 bg-slate-950/40 p-2.5 rounded border border-slate-900/60 leading-normal">
                          {file.summary}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 16: SETTINGS */}
          {currentTab === 'settings' && (
            <div className="space-y-8 animate-fade-in pb-16">
              <div>
                <h1 className="text-3xl font-extrabold text-white tracking-tight">System Configuration & Integrations</h1>
                <p className="text-slate-400 text-sm mt-1">Configure Ollama LLM downloads, OAuth integrations, system prompt templates and accent styles.</p>
              </div>

              {/* Theme Accent Picker */}
              <div className="glass-panel p-6 border-slate-800 space-y-4">
                <div>
                  <h3 className="font-bold text-sm text-white">Visual Branding Accent</h3>
                  <p className="text-slate-500 text-[11px]">Select a curated accent preset for your dashboard aesthetics.</p>
                </div>
                <div className="flex gap-4">
                  {[
                    { name: 'Cyber Blue', p500: '#38bdf8', p600: '#0284c7' },
                    { name: 'Neon Emerald', p500: '#34d399', p600: '#059669' },
                    { name: 'Purple Glow', p500: '#c084fc', p600: '#7c3aed' },
                    { name: 'Rose Quartz', p500: '#f472b6', p600: '#db2777' }
                  ].map((theme) => (
                    <button
                      key={theme.name}
                      onClick={() => {
                        document.documentElement.style.setProperty('--primary-500', theme.p500);
                        document.documentElement.style.setProperty('--primary-600', theme.p600);
                        addNotification(`Theme preset changed to ${theme.name}`);
                      }}
                      className="px-4 py-2 text-xs rounded-xl border border-slate-800 bg-slate-900/60 text-slate-300 hover:text-white hover:border-primary-500/50 transition-all font-semibold"
                    >
                      {theme.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* 1. Ollama Model Downloader */}
                <div className="glass-panel p-6 border-slate-800 h-fit space-y-6">
                  <div>
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <Download className="w-4 h-4 text-primary-400" />
                      <span>Ollama Model Downloader</span>
                    </h3>
                    <p className="text-slate-500 text-[11px] mt-0.5">Search and pull weights directly from Ollama library.</p>
                  </div>

                  <form onSubmit={handlePullModel} className="space-y-3">
                    <input 
                      type="text" 
                      className="w-full glass-input text-xs" 
                      placeholder="e.g. llama3.2:1b, deepseek-r1:1.5b"
                      value={modelToPull}
                      onChange={e => setModelToPull(e.target.value)}
                      disabled={isPulling}
                    />
                    <button 
                      type="submit" 
                      className="w-full glass-button-primary text-xs"
                      disabled={isPulling}
                    >
                      {isPulling ? 'Pulling Weights...' : 'Pull LLM Model'}
                    </button>
                  </form>

                  {/* Download Progress Tracker */}
                  {pullProgress && (
                    <div className="p-3 bg-slate-950/60 border border-slate-900 rounded-xl space-y-2 text-xs">
                      <div className="flex justify-between font-semibold">
                        <span className="text-[10px] uppercase text-slate-500">Status</span>
                        <span className="text-slate-300">{pullProgress.status}</span>
                      </div>
                      {pullProgress.percent !== undefined && (
                        <div className="space-y-1">
                          <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                            <div className="bg-primary-500 h-full transition-all duration-350" style={{ width: `${pullProgress.percent}%` }} />
                          </div>
                          <div className="flex justify-between text-[9px] text-slate-500">
                            <span>{pullProgress.percent}% completed</span>
                            {pullProgress.completed && pullProgress.total && (
                              <span>{(pullProgress.completed / (1024 * 1024)).toFixed(1)}MB / {(pullProgress.total / (1024 * 1024)).toFixed(1)}MB</span>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Stored Models List with Delete */}
                  <div className="space-y-2 pt-4 border-t border-slate-900">
                    <label className="text-[10px] uppercase font-bold text-slate-500 block">Active Local Models</label>
                    <div className="max-h-36 overflow-y-auto space-y-1.5 scrollbar-thin">
                      {availableModels.map(m => (
                        <div key={m} className="flex justify-between items-center p-2 rounded bg-slate-950/40 border border-slate-900 text-xs">
                          <span className="font-semibold text-slate-300">{m}</span>
                          <button 
                            onClick={() => handleDeleteModel(m)}
                            className="text-[10px] text-rose-400 hover:text-rose-300 font-semibold"
                          >
                            Delete
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 2. Prompt Template Manager */}
                <div className="glass-panel p-6 border-slate-800 h-fit space-y-6">
                  <div>
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <SettingsIcon className="w-4 h-4 text-indigo-400" />
                      <span>Prompt Template Manager</span>
                    </h3>
                    <p className="text-slate-500 text-[11px] mt-0.5">Customize default instructions for multi-agent workflows.</p>
                  </div>

                  <div className="space-y-4">
                    <div>
                      <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Select Agent Profile</label>
                      <select 
                        className="w-full glass-input"
                        value={selectedAgentId}
                        onChange={e => handleAgentChange(e.target.value)}
                      >
                        <option value="">-- Choose Agent --</option>
                        {agents.map(a => (
                          <option key={a.id} value={a.id} className="bg-slate-900">{a.name}</option>
                        ))}
                      </select>
                    </div>

                    {selectedAgentId && (
                      <div className="space-y-3">
                        <div>
                          <label className="text-[10px] uppercase font-bold text-slate-500 block mb-1.5">Instructions Template</label>
                          <textarea 
                            rows={6}
                            className="w-full glass-input text-xs"
                            value={editingPrompt}
                            onChange={e => setEditingPrompt(e.target.value)}
                          />
                        </div>
                        <button 
                          onClick={handleSavePrompt}
                          className="w-full glass-button-primary text-xs"
                        >
                          Save Instructions
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Integrations Connect Wizard */}
                <div className="glass-panel p-6 border-slate-800 h-fit space-y-6">
                  <div>
                    <h3 className="font-bold text-sm text-white flex items-center gap-2">
                      <CloudLightning className="w-4 h-4 text-emerald-400" />
                      <span>Integrations Connect Wizard</span>
                    </h3>
                    <p className="text-slate-500 text-[11px] mt-0.5">Securely map webhooks, OAuth connections and APIs.</p>
                  </div>

                  <div className="space-y-4.5 text-xs">
                    {/* Gmail Connect */}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-900">
                      <div>
                        <h4 className="font-bold text-white">Gmail API Account</h4>
                        <p className="text-[9px] text-slate-500">OAuth2 login authentication</p>
                      </div>
                      <button onClick={handleGmailConnect} className="px-3 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/20 font-semibold">
                        Connect Account
                      </button>
                    </div>

                    {/* Telegram Webhooks */}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-900">
                      <div>
                        <h4 className="font-bold text-white">Telegram Live Webhook</h4>
                        <p className="text-[9px] text-slate-500">Toggle webhook polling events</p>
                      </div>
                      <button onClick={handleTelegramWebhookToggle} className={`px-3 py-1 rounded border font-semibold ${
                        telegramWebhookEnabled 
                          ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' 
                          : 'bg-slate-900 text-slate-400 border-slate-800'
                      }`}>
                        {telegramWebhookEnabled ? 'ENABLED' : 'DISABLED'}
                      </button>
                    </div>

                    {/* Google Sheets Column Mapper */}
                    <div className="space-y-2 pb-3 border-b border-slate-900">
                      <div>
                        <h4 className="font-bold text-white">Google Sheets Columns Map</h4>
                        <p className="text-[9px] text-slate-500">Map local DB columns to live Spreadsheet columns</p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <input 
                          type="text" 
                          placeholder="Map SQLite column" 
                          className="glass-input text-[10px] py-1"
                          value={sheetsMapping.dbColumn}
                          onChange={e => setSheetsMapping({ ...sheetsMapping, dbColumn: e.target.value })}
                        />
                        <input 
                          type="text" 
                          placeholder="Google Sheet header" 
                          className="glass-input text-[10px] py-1"
                          value={sheetsMapping.sheetHeader}
                          onChange={e => setSheetsMapping({ ...sheetsMapping, sheetHeader: e.target.value })}
                        />
                      </div>
                      <button onClick={handleSaveSheetsMapping} className="w-full py-1.5 rounded bg-slate-900 border border-slate-800 hover:text-white font-semibold text-[10px]">
                        Save Sheets Mapping
                      </button>
                    </div>

                    {/* Google Calendar Sync */}
                    <div className="flex justify-between items-center pb-3 border-b border-slate-900">
                      <div>
                        <h4 className="font-bold text-white">Calendar Bidirectional Sync</h4>
                        <p className="text-[9px] text-slate-500">Sync slots and alert conflict triggers</p>
                      </div>
                      <button onClick={handleSyncCalendar} className="px-3 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20 font-semibold">
                        Sync Now
                      </button>
                    </div>

                    {/* Slack webhook display */}
                    <div className="pb-3 border-b border-slate-900 space-y-1">
                      <h4 className="font-bold text-white">Slack Event Listener URL</h4>
                      <div className="p-2 bg-slate-950 border border-slate-900 rounded font-mono text-[9px] text-slate-400 select-all truncate">
                        http://localhost:8000/api/integrations/slack/webhook
                      </div>
                    </div>

                    {/* n8n trigger */}
                    <div className="flex justify-between items-center">
                      <div>
                        <h4 className="font-bold text-white">n8n Automation Flow</h4>
                        <p className="text-[9px] text-slate-500">Test trigger webhook connection</p>
                      </div>
                      <button onClick={handleTestN8N} className="px-3 py-1 rounded bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 hover:bg-indigo-500/20 font-semibold">
                        Trigger Test
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Console System Logs */}
              <div className="glass-panel p-6 border-slate-800 flex flex-col h-[400px]">
                <h3 className="font-bold text-sm text-white mb-4">System Audits Console Logs</h3>
                <div className="flex-1 overflow-y-auto p-4 rounded-xl bg-slate-950 font-mono text-[10px] text-slate-300 border border-slate-900 space-y-2.5">
                  {logs.map((log, i) => (
                    <div key={i} className="leading-relaxed border-b border-slate-900 pb-1.5 last:border-0">
                      <span className="text-slate-500">[{new Date(log.timestamp).toLocaleTimeString()}]</span>{' '}
                      <span className={`font-bold uppercase ${
                        log.level === 'error' ? 'text-rose-400' : log.level === 'warning' ? 'text-amber-400' : 'text-indigo-400'
                      }`}>
                        {log.level}
                      </span>{' '}
                      <span className="text-slate-400">({log.component}):</span>{' '}
                      <span className="text-slate-100">{log.message}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </main>
      </div>
    </div>
  );
}
