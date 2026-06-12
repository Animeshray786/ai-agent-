import json
from typing import Dict, Any, List, Optional
from app.core.config import settings
from app.services.ollama import ollama_service
from app.services.memory import memory_service
from app.services.integrations import gmail_service, telegram_service, sheets_service, calendar_service
from sqlalchemy.orm import Session
from app.models import models
from app.schemas import schemas
import httpx
from bs4 import BeautifulSoup

async def resolve_model(requested_model: str = None) -> str:
    """
    Returns the best available Ollama model name.
    If Ollama is offline (empty list returned), falls back gracefully to
    the configured default so callers can still display a meaningful name.
    """
    try:
        installed = await ollama_service.get_models()
        # get_models returns [] when Ollama is offline – only proceed if we got something
        if installed:
            if requested_model and requested_model in installed:
                return requested_model
            if requested_model:
                # Fuzzy-match by base name (e.g. "qwen2.5" matches "qwen2.5:7b")
                base_req = requested_model.split(':')[0]
                for inst in installed:
                    if inst.split(':')[0] == base_req:
                        return inst
            if settings.DEFAULT_LLM_MODEL in installed:
                return settings.DEFAULT_LLM_MODEL
            # Fuzzy-match default
            base_default = settings.DEFAULT_LLM_MODEL.split(':')[0]
            for inst in installed:
                if inst.split(':')[0] == base_default:
                    return inst
            # Fall back to first available
            return installed[0]
    except Exception:
        pass
    # Ollama offline or error – return whatever was asked for (will trigger mock)
    return requested_model or settings.DEFAULT_LLM_MODEL

class AgentRouter:
    def __init__(self):
        pass

    async def route_task(self, prompt: str) -> str:
        """Analyze prompt and route it to the appropriate agent (id)."""
        prompt_lower = prompt.lower()
        
        # Simple routing heuristics
        if any(kw in prompt_lower for kw in ["search", "research", "competitor", "market", "swot", "seo", "keyword"]):
            return "research"
        elif any(kw in prompt_lower for kw in ["post", "campaign", "instagram", "facebook", "linkedin", "marketing", "copywriting", "calendar"]):
            return "marketing"
        elif any(kw in prompt_lower for kw in ["lead", "sales", "crm", "contact", "pipeline", "deal", "pipeline_stage"]):
            return "sales"
        elif any(kw in prompt_lower for kw in ["automate", "workflow", "trigger", "action", "automation", "n8n"]):
            return "automation"
        else:
            return "main"


class BaseAgent:
    def __init__(self, agent_id: str, default_name: str, system_prompt: str):
        self.agent_id = agent_id
        self.default_name = default_name
        self.system_prompt = system_prompt

    def _get_agent_info(self, db: Session) -> models.Agent:
        # Fetch configurations from SQLite database, or create default if not present
        db_agent = db.query(models.Agent).filter(models.Agent.id == self.agent_id).first()
        if not db_agent:
            db_agent = models.Agent(
                id=self.agent_id,
                name=self.default_name,
                system_prompt=self.system_prompt,
                capabilities="[]",
                temperature=0.7
            )
            db.add(db_agent)
            db.commit()
            db.refresh(db_agent)
        return db_agent


class MainAssistantAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="main",
            default_name="Main Assistant Agent",
            system_prompt=(
                "You are the central brain of the Animesh AI Assistant. You coordinate other agents, "
                "answer general queries, help manage daily tasks, write clean code, and act as a conversational partner."
            )
        )

    async def run(self, db: Session, prompt: str, history: List[Dict[str, str]], model: str = None) -> str:
        agent_info = self._get_agent_info(db)
        
        # Pull long term memories for context
        memories = await memory_service.search_memories(db, prompt, limit=3)
        memory_ctx = ""
        if memories:
            memory_ctx = "\n[Relevant Memories recalled from Long Term Memory]:\n" + "\n".join([f"- {m['content']}" for m in memories])
            
        full_system_prompt = agent_info.system_prompt + memory_ctx
        
        # Combine messages
        messages = [{"role": "system", "content": full_system_prompt}]
        messages.extend(history)
        messages.append({"role": "user", "content": prompt})
        
        # Generate answer
        response = ""
        async for chunk in ollama_service.chat_stream(model or settings.DEFAULT_LLM_MODEL, messages, temperature=agent_info.temperature):
            response += chunk
            
        return response


class ResearchAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="research",
            default_name="Research Agent",
            system_prompt=(
                "You are a web intelligence and SEO research expert. You scrape web pages, analyze trends, "
                "perform competitor analysis, keyword research, and compile SWOT profiles."
            )
        )

    async def run(self, db: Session, prompt: str, model: str = None) -> str:
        agent_info = self._get_agent_info(db)
        
        # Scrape url if detected
        import re
        import httpx
        urls = re.findall(r'(https?://\S+)', prompt)
        scraped_text = ""
        if urls:
            url = urls[0]
            try:
                async with httpx.AsyncClient(timeout=10.0, follow_redirects=True) as client:
                    resp = await client.get(url)
                    if resp.status_code == 200:
                        html = resp.text
                        html = re.sub(r'<script.*?>.*?</script>', '', html, flags=re.DOTALL)
                        html = re.sub(r'<style.*?>.*?</style>', '', html, flags=re.DOTALL)
                        text = re.sub(r'<[^>]+>', ' ', html)
                        text = re.sub(r'\s+', ' ', text).strip()
                        scraped_text = text[:3000]
            except Exception as e:
                scraped_text = f"Failed to retrieve page: {str(e)}"

        # Detect what type of report
        report_type = "General"
        if "swot" in prompt.lower():
            report_type = "SWOT"
        elif "competitor" in prompt.lower() or "compete" in prompt.lower():
            report_type = "Competitor"
        elif "keyword" in prompt.lower() or "seo" in prompt.lower():
            report_type = "Keyword"
        elif "trend" in prompt.lower() or "market" in prompt.lower():
            report_type = "Trend"
            
        # Call Ollama to draft report
        system_ctx = (
            f"{agent_info.system_prompt}\n"
            "Format the output as a professional marketing or market intelligence report in markdown. "
            "Include headings, lists, and a SWOT or SEO metrics table where appropriate. Use rich structured formatting."
        )
        
        if scraped_text:
            user_prompt = f"Scraped content from {url}:\n\n{scraped_text}\n\nPerform {report_type} research based on this content and instructions: {prompt}"
        else:
            user_prompt = f"Perform {report_type} research based on this instruction: {prompt}"
            
        response = await ollama_service.generate_response(model or settings.DEFAULT_LLM_MODEL, user_prompt, system_ctx, agent_info.temperature)
        
        # Save report to db
        from app.crud import crud
        crud.create_research_report(
            db, 
            schemas.ResearchRequest(query=prompt, report_type=report_type), 
            content=response,
            sources=json.dumps([url if urls else "Local Knowledge Database", "Web Crawl Service"])
        )
        
        return response


class MarketingAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="marketing",
            default_name="Marketing Agent",
            system_prompt=(
                "You are a professional copywriting and marketing manager. You create social media content for "
                "Instagram, Facebook, LinkedIn, X, and email newsletters using Promotional, Educational, "
                "Storytelling, Product launch, and Testimonial templates."
            )
        )

    async def run(self, db: Session, prompt: str, model: str = None) -> str:
        agent_info = self._get_agent_info(db)
        
        # Detect platform
        platform = "LinkedIn"
        for p in ["instagram", "facebook", "linkedin", "x", "email", "ad", "landing page"]:
            if p in prompt.lower():
                platform = p.capitalize()
                break
                
        # Detect template / content type
        content_type = "Promotional"
        for ct in ["educational", "storytelling", "launch", "testimonial", "promotional"]:
            if ct in prompt.lower():
                content_type = ct.capitalize()
                break
                
        system_ctx = (
            f"{agent_info.system_prompt}\n"
            f"Draft high-engagement content for {platform} matching the '{content_type}' template guidelines."
        )
        
        response = await ollama_service.generate_response(model or settings.DEFAULT_LLM_MODEL, prompt, system_ctx, agent_info.temperature)
        
        # Save content to database as draft
        from app.crud import crud
        crud.create_marketing_content(
            db, 
            schemas.MarketingCreate(
                platform=platform, 
                content_type=content_type, 
                text_content=response, 
                status="draft"
            )
        )
        
        return response


class SalesAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="sales",
            default_name="Sales Agent & CRM Manager",
            system_prompt=(
                "You are a Sales Specialist. You manage lead acquisition, pipeline stages, score leads "
                "(Hot/Warm/Cold), write CRM customer follow-ups, and trigger sales tasks."
            )
        )

    async def run(self, db: Session, prompt: str, model: str = None) -> str:
        agent_info = self._get_agent_info(db)
        
        # Check if user wants to analyze a lead or write a follow-up
        system_ctx = (
            f"{agent_info.system_prompt}\n"
            "Analyze the lead details, assign a score (Hot/Warm/Cold), list next steps, "
            "and draft a high-converting follow-up email. Respond with a clear structured analysis."
        )
        
        response = await ollama_service.generate_response(model or settings.DEFAULT_LLM_MODEL, prompt, system_ctx, agent_info.temperature)
        return response


class AutomationAgent(BaseAgent):
    def __init__(self):
        super().__init__(
            agent_id="automation",
            default_name="Automation Workflow Builder",
            system_prompt=(
                "You orchestrate system workflows. You listen for events (lead creation, new email, Telegram message) "
                "and trigger actions (sending emails, updating google sheets, adding calendar events)."
            )
        )

    async def run(self, db: Session, prompt: str, model: str = None) -> str:
        agent_info = self._get_agent_info(db)
        
        system_ctx = (
            f"{agent_info.system_prompt}\n"
            "Interpret the automation goal, define the triggers and actions required, "
            "and supply a JSON-like representation of the workflow. Keep descriptions simple."
        )
        
        response = await ollama_service.generate_response(model or settings.DEFAULT_LLM_MODEL, prompt, system_ctx, agent_info.temperature)
        return response

# Instantiate Agents
agent_router = AgentRouter()
main_agent = MainAssistantAgent()
research_agent = ResearchAgent()
marketing_agent = MarketingAgent()
sales_agent = SalesAgent()
automation_agent = AutomationAgent()

async def execute_agent_flow(
    db: Session, 
    prompt: str, 
    history: List[Dict[str, str]] = None,
    use_consensus: bool = False,
    use_self_correction: bool = False,
    model: str = None
) -> Dict[str, Any]:
    history = history or []
    
    # Resolve the active model dynamically
    active_model = await resolve_model(model)
    
    target_agent_id = "main"
    response_text = ""
    
    if use_consensus:
        main_res = await main_agent.run(db, prompt, history, model=active_model)
        research_res = await research_agent.run(db, prompt, model=active_model)
        marketing_res = await marketing_agent.run(db, prompt, model=active_model)
        
        consensus_prompt = (
            f"You are the consensus aggregator. Review these agent suggestions and synthesize a single, "
            f"unified, cohesive, and comprehensive response.\n\n"
            f"--- DRAFT 1 (Assistant) ---\n{main_res}\n\n"
            f"--- DRAFT 2 (Research) ---\n{research_res}\n\n"
            f"--- DRAFT 3 (Marketing) ---\n{marketing_res}\n\n"
            f"Instruction: Create a balanced final answer combining the strengths of all drafts."
        )
        response_text = await ollama_service.generate_response(
            active_model, 
            consensus_prompt, 
            "You are a master synthesis agent.", 
            temperature=0.5
        )
        target_agent_id = "consensus"
    else:
        target_agent_id = await agent_router.route_task(prompt)
        
        if target_agent_id == "research":
            response_text = await research_agent.run(db, prompt, model=active_model)
        elif target_agent_id == "marketing":
            response_text = await marketing_agent.run(db, prompt, model=active_model)
        elif target_agent_id == "sales":
            response_text = await sales_agent.run(db, prompt, model=active_model)
        elif target_agent_id == "automation":
            response_text = await automation_agent.run(db, prompt, model=active_model)
        else:
            response_text = await main_agent.run(db, prompt, history, model=active_model)
            
    if use_self_correction:
        correction_prompt = (
            f"Evaluate the draft below. Identify any inaccuracies, grammatical errors, or poor structure. "
            f"Rewrite the draft, outputting ONLY the final revised version without any preamble, conversation, or comments:\n\n"
            f"{response_text}"
        )
        response_text = await ollama_service.generate_response(
            active_model,
            correction_prompt,
            "You are an expert self-correcting editor. output only the corrected version.",
            temperature=0.3
        )
        
    return {
        "agent_id": target_agent_id,
        "response": response_text
    }
