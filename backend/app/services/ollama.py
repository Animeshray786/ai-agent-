import httpx
import json
from app.core.config import settings
from typing import AsyncGenerator, List, Dict, Any, Optional

class OllamaService:
    def __init__(self, base_url: str = None):
        self.base_url = base_url or settings.OLLAMA_BASE_URL

    async def is_running(self) -> bool:
        """Check whether the Ollama server is reachable."""
        try:
            async with httpx.AsyncClient(timeout=3.0) as client:
                r = await client.get(f"{self.base_url}/api/tags")
                return r.status_code == 200
        except Exception:
            return False

    async def get_models(self) -> List[str]:
        """
        Return list of installed model names from Ollama.
        Returns an EMPTY list (not a fallback) when Ollama is offline so that
        callers can distinguish 'no models installed' from 'Ollama is down'.
        """
        try:
            async with httpx.AsyncClient(timeout=5.0) as client:
                response = await client.get(f"{self.base_url}/api/tags")
                if response.status_code == 200:
                    data = response.json()
                    return [model["name"] for model in data.get("models", [])]
                print(f"Ollama /api/tags returned {response.status_code}")
        except Exception as e:
            print(f"Ollama not reachable: {e}")
        return []

    async def generate_response(
        self,
        model: str,
        prompt: str,
        system_prompt: Optional[str] = None,
        temperature: float = 0.7
    ) -> str:
        url = f"{self.base_url}/api/generate"
        payload: Dict[str, Any] = {
            "model": model,
            "prompt": prompt,
            "options": {
                "temperature": temperature
            },
            "stream": False
        }
        # Only include system key when there is an actual value to avoid
        # sending null which some Ollama versions reject
        if system_prompt:
            payload["system"] = system_prompt

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(url, json=payload)
                if response.status_code == 200:
                    return response.json().get("response", "")
                else:
                    print(f"Ollama returned status code {response.status_code}: {response.text}. Falling back to mock assistant mode.")
                    return self._mock_response(prompt, model)
        except Exception as e:
            # Return a local mock response when Ollama is offline so the app remains fully interactive
            print(f"Ollama connection error: {e}. Falling back to mock assistant mode.")
            return self._mock_response(prompt, model)

    async def chat_stream(
        self,
        model: str,
        messages: List[Dict[str, str]],
        temperature: float = 0.7
    ) -> AsyncGenerator[str, None]:
        url = f"{self.base_url}/api/chat"
        payload = {
            "model": model,
            "messages": messages,
            "options": {
                "temperature": temperature
            },
            "stream": True
        }

        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                async with client.stream("POST", url, json=payload) as response:
                    if response.status_code == 200:
                        async for line in response.aiter_lines():
                            if line:
                                try:
                                    data = json.loads(line)
                                    chunk = data.get("message", {}).get("content", "")
                                    if chunk:
                                        yield chunk
                                except json.JSONDecodeError:
                                    pass
                    else:
                        body = await response.aread()
                        yield f"Error from Ollama: {response.status_code} – {body.decode()[:200]}"
        except Exception as e:
            print(f"Ollama stream error: {e}. Falling back to simulated mock stream.")
            # Yield word by word to simulate streaming
            mock_reply = self._mock_response(
                messages[-1]["content"] if messages else "Hello", model
            )
            import asyncio
            for word in mock_reply.split(" "):
                await asyncio.sleep(0.05)
                yield word + " "

    async def pull_model_stream(self, model: str) -> AsyncGenerator[str, None]:
        url = f"{self.base_url}/api/pull"
        payload = {"name": model, "stream": True}
        try:
            async with httpx.AsyncClient(timeout=600.0) as client:
                async with client.stream("POST", url, json=payload) as response:
                    if response.status_code == 200:
                        async for line in response.aiter_lines():
                            if line:
                                yield line + "\n"
                    else:
                        body = await response.aread()
                        yield json.dumps({"status": f"Error: Ollama returned {response.status_code} – {body.decode()[:200]}"}) + "\n"
        except Exception as e:
            yield json.dumps({"status": f"Error connecting to Ollama: {str(e)}"}) + "\n"

    async def delete_model(self, model: str) -> bool:
        url = f"{self.base_url}/api/delete"
        payload = {"name": model}
        try:
            async with httpx.AsyncClient(timeout=30.0) as client:
                response = await client.request("DELETE", url, json=payload)
                return response.status_code in (200, 204)
        except Exception:
            return False

    async def get_embedding(self, text: str, model: str) -> List[float]:
        """
        Fetch an embedding vector from Ollama.
        Tries the new /api/embed endpoint first (Ollama ≥0.3), then falls back
        to the legacy /api/embeddings endpoint.
        """
        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                # New endpoint (Ollama ≥ 0.3)
                r = await client.post(
                    f"{self.base_url}/api/embed",
                    json={"model": model, "input": text}
                )
                if r.status_code == 200:
                    data = r.json()
                    # New API returns {"embeddings": [[...]]}
                    embeddings = data.get("embeddings")
                    if embeddings and isinstance(embeddings, list) and len(embeddings) > 0:
                        return embeddings[0]

                # Legacy endpoint fallback
                r2 = await client.post(
                    f"{self.base_url}/api/embeddings",
                    json={"model": model, "prompt": text}
                )
                if r2.status_code == 200:
                    return r2.json().get("embedding", [])
        except Exception as e:
            print(f"Ollama embedding error: {e}")
        return []

    def _mock_response(self, prompt: str, model: str) -> str:
        prompt_lower = prompt.lower()

        # Simple local AI responses for testing when Ollama is not installed
        if "lead" in prompt_lower or "crm" in prompt_lower:
            return (
                f"### [Local Mock AI: {model}]\n"
                "I analyzed your lead request. Here is a summary:\n\n"
                "1. **Lead Score**: Warm (85% interest match)\n"
                "2. **Next Best Action**: Schedule a product demonstration and send the introductory PDF.\n"
                "3. **Follow-up Draft**: 'Hi, thank you for reaching out! Let's schedule a call...'"
            )
        elif "research" in prompt_lower or "competitor" in prompt_lower:
            return (
                f"### [Local Mock AI: {model}]\n"
                "Here is the market intelligence report:\n\n"
                "- **Competitor Analysis**: Core competitors are leveraging cloud-only SaaS. Your local-first architecture is a key differentiator.\n"
                "- **SWOT Snippet**: Strengths include zero-cost hosting and full data privacy.\n"
                "- **SEO Keyword Advice**: Target high-intent queries like 'self-hosted CRM assistant' or 'offline LLM automation'."
            )
        elif "marketing" in prompt_lower or "post" in prompt_lower:
            return (
                f"### [Local Mock AI: {model}]\n"
                "Here is your drafted social media post for LinkedIn:\n\n"
                "🚀 *Unlocking fully private, self-hosted automation workflows!* \n\n"
                "We just launched our local-first AI command center, running entirely on consumer hardware. Zero API costs, absolute data ownership.\n\n"
                "#AIAssistant #SelfHosted #Privacy #DeepSeek"
            )
        elif "task" in prompt_lower or "calendar" in prompt_lower:
            return (
                f"### [Local Mock AI: {model}]\n"
                "I have verified your schedule. A conflict was detected on Thursday at 3 PM between your Demo Review and Team Standup. "
                "I recommend rescheduling the Team Standup to 4:30 PM."
            )
        else:
            return (
                f"### [Local Mock AI: {model}]\n"
                f"Thank you for your question: '{prompt[:200]}'. As a local assistant running on {model}, "
                "I am here to help you manage leads, plan campaigns, research the web, and automate workflows!\n\n"
                "> ⚠️ **Ollama is not running.** Start Ollama and pull a model (e.g. `ollama pull deepseek-r1:8b`) to enable real AI responses."
            )

ollama_service = OllamaService()
