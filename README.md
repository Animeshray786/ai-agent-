# Animesh AI Assistant - Personal private Command Center

Animesh AI Assistant is a production-grade, zero-cost, local-first multi-agent AI assistant dashboard. It allows you to run ChatGPT-style private conversations, manage long-term semantic memory databases, design trigger-action automations, schedule calendar meetings without collisions, and coordinate multiple AI agents (Main, Research, Marketing, Sales, Automation).

---

## 🌟 Primary Features
- **ChatGPT-like Conversation Hub**: Streaming responses, multi-conversation directories, voice speak playback, and manual speech transcription.
- **Associative Long-Term Memory**: Automatic context extraction, manual fact recording, ChromaDB vector embedding search.
- **Sales Lead & CRM Pipeline**: Interactive Kanban pipeline board to advance sales stages, capture deals, assign values, and score hot leads.
- **Smart Calendar Manager**: Real-time slot conflict warning system and calendar agenda listings.
- **Marketing Campaign Copywriting**: Copy generator using templates (Promotional, Educational, Testimonials) across platforms (LinkedIn, Instagram, Email).
- **Competitor & Web Intelligence**: Generate SWOT profiles and keyword analysis.
- **Unified Security**: Hashed local authentication credentials (`admin` credentials template auto-created).

---

## 🛠️ Tech Stack
- **Frontend**: React 18, TypeScript, Tailwind CSS, Lucide icons, Recharts.
- **Backend**: Python 3.10, FastAPI, SQLite (SQLAlchemy ORM), ChromaDB, Uvicorn.
- **Local AI**: Ollama (supports `deepseek-r1:8b`, `llama3:8b`, etc.).

---

## 🚀 Getting Started

### Prerequisites
1. **Ollama**: Download and install [Ollama](https://ollama.com).
2. Start Ollama and download your default model:
   ```bash
   ollama run deepseek-r1:8b
   ```

### Option A: Running with Docker (Recommended)
Launch the entire system (FastAPI + React Dashboard) with one command:
```bash
docker-compose up --build
```
- **React Dashboard**: Open [http://localhost:3000](http://localhost:3000)
- **FastAPI backend docs**: Open [http://localhost:8000/docs](http://localhost:8000/docs)
- **Admin Credentials**: Login using username `admin` and password `admin` (these are automatically seeded on startup).

---

### Option B: Running Manually (Development Mode)

#### 1. Backend Setup
1. Navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Create virtual environment and install packages:
   ```bash
   python -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   pip install -r requirements.txt
   ```
3. Run the FastAPI development server:
   ```bash
   python main.py
   ```
   *The server will start at `http://localhost:8000` and automatically populate the database schema with mock leads, tasks, and agents.*

#### 2. Frontend Setup
1. Navigate to the frontend directory:
   ```bash
   cd ../frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Boot the development dev server:
   ```bash
   npm run dev
   ```
   *Open your browser to `http://localhost:3000` to interact with the dashboard.*

---

## 🧪 Testing
To run the automated endpoint tests, run:
```bash
cd backend
pip install pytest httpx
pytest app/tests/
```
