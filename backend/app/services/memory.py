import os
import uuid
from typing import List, Dict, Any, Optional
from app.core.config import settings
from app.models import models
from app.schemas import schemas
from sqlalchemy.orm import Session
import httpx

# ChromaDB import with fallback
try:
    import chromadb
    from chromadb.config import Settings as ChromaSettings
except ImportError:
    chromadb = None

class MemoryService:
    def __init__(self):
        self.chroma_client = None
        self.collection = None
        self.use_fallback = True
        self.fallback_db: List[Dict[str, Any]] = []  # Fallback memory storage
        
        if chromadb:
            try:
                # Ensure db directory exists
                os.makedirs(settings.CHROMA_DB_PATH, exist_ok=True)
                
                self.chroma_client = chromadb.PersistentClient(
                    path=settings.CHROMA_DB_PATH,
                    settings=ChromaSettings(anonymized_telemetry=False)
                )
                self.collection = self.chroma_client.get_or_create_collection(
                    name="animesh_assistant_memories"
                )
                self.use_fallback = False
                print("ChromaDB initialized successfully.")
            except Exception as e:
                print(f"Error initializing ChromaDB: {e}. Falling back to in-memory vector storage.")
                self.use_fallback = True
        else:
            print("ChromaDB package not installed. Falling back to in-memory vector storage.")
            self.use_fallback = True

    async def _get_embedding(self, text: str) -> List[float]:
        """Obtain an embedding vector, falling back to a deterministic mock when Ollama is offline."""
        try:
            from app.services.ollama import ollama_service
            installed = await ollama_service.get_models()
            if installed:
                model = settings.DEFAULT_LLM_MODEL if settings.DEFAULT_LLM_MODEL in installed else installed[0]
                embedding = await ollama_service.get_embedding(text, model)
                if embedding:
                    return embedding
        except Exception:
            pass

        # Return a deterministic mock embedding vector (384 dimensions) when Ollama is offline
        import random
        random.seed(hash(text))
        return [random.uniform(-1, 1) for _ in range(384)]

    async def add_memory(
        self, 
        db: Session, 
        category: str, 
        content: str, 
        tags: Optional[str] = None, 
        importance: int = 3
    ) -> models.Memory:
        # Create database record
        from app.crud import crud
        vector_id = str(uuid.uuid4())
        
        # Save to DB
        memory_in = schemas.MemoryCreate(
            category=category,
            content=content,
            tags=tags,
            importance=importance
        )
        db_memory = crud.create_memory(db, memory_in, vector_id=vector_id)
        
        # Save to Vector DB
        embedding = await self._get_embedding(content)
        metadata = {
            "id": str(db_memory.id),
            "category": category,
            "tags": tags or "",
            "importance": importance
        }
        
        if not self.use_fallback:
            try:
                self.collection.add(
                    ids=[vector_id],
                    embeddings=[embedding],
                    documents=[content],
                    metadatas=[metadata]
                )
            except Exception as e:
                print(f"Failed to save to ChromaDB: {e}. Saving to fallback.")
                self.fallback_db.append({
                    "id": vector_id,
                    "content": content,
                    "embedding": embedding,
                    "metadata": metadata
                })
        else:
            self.fallback_db.append({
                "id": vector_id,
                "content": content,
                "embedding": embedding,
                "metadata": metadata
            })
            
        return db_memory

    async def search_memories(
        self, 
        db: Session, 
        query: str, 
        limit: int = 5
    ) -> List[Dict[str, Any]]:
        query_embedding = await self._get_embedding(query)
        
        results = []
        if not self.use_fallback:
            try:
                chroma_results = self.collection.query(
                    query_embeddings=[query_embedding],
                    n_results=limit
                )
                if chroma_results and chroma_results["documents"]:
                    for i in range(len(chroma_results["documents"][0])):
                        doc = chroma_results["documents"][0][i]
                        meta = chroma_results["metadatas"][0][i]
                        dist = chroma_results["distances"][0][i] if "distances" in chroma_results else 0.5
                        
                        results.append({
                            "id": meta.get("id"),
                            "content": doc,
                            "category": meta.get("category"),
                            "tags": meta.get("tags"),
                            "importance": meta.get("importance"),
                            "score": 1.0 - dist
                        })
            except Exception as e:
                print(f"ChromaDB search failed: {e}. Searching fallback.")
                results = self._search_fallback(query, query_embedding, limit)
        else:
            results = self._search_fallback(query, query_embedding, limit)
            
        # Re-fetch memories from SQLite to ensure latest status
        verified_results = []
        for res in results:
            if res.get("id"):
                db_mem = db.query(models.Memory).filter(models.Memory.id == int(res["id"])).first()
                if db_mem:
                    # Update frequency and recency scoring
                    db_mem.frequency += 1
                    db_mem.recency = 1.0  # Reset recency score (highest)
                    db.commit()
                    
                    verified_results.append({
                        "id": db_mem.id,
                        "content": db_mem.content,
                        "category": db_mem.category,
                        "tags": db_mem.tags,
                        "importance": db_mem.importance,
                        "score": res.get("score", 0.8)
                    })
        return verified_results

    def _search_fallback(self, query: str, query_embedding: List[float], limit: int) -> List[Dict[str, Any]]:
        # Simple dot product search similarity simulation
        scored_memories = []
        words = set(query.lower().split())
        
        # Calculate text overlap + dummy embedding similarity
        for item in self.fallback_db:
            content = item["content"].lower()
            overlap = sum(1 for w in words if w in content)
            
            # Simple dot-product
            emb1 = item["embedding"]
            emb2 = query_embedding
            dot = sum(a * b for a, b in zip(emb1[:100], emb2[:100]))  # Partial dimensions
            
            score = (overlap * 0.5) + (dot * 0.5)
            scored_memories.append((score, item))
            
        scored_memories.sort(key=lambda x: x[0], reverse=True)
        
        results = []
        for score, item in scored_memories[:limit]:
            results.append({
                "id": item["metadata"]["id"],
                "content": item["content"],
                "category": item["metadata"]["category"],
                "tags": item["metadata"]["tags"],
                "importance": item["metadata"]["importance"],
                "score": float(score)
            })
        return results

    async def auto_extract_memories(self, db: Session, user_msg: str, bot_msg: str):
        # Scan messages for facts worth remembering using a simple ruleset, 
        # or in production call a mini LLM extractor.
        # Since we want to be fully offline/zero cost, let's implement a rule-based extraction
        # that catches phrases like: "My email is...", "I prefer...", "My business name is...", "remind me to..."
        import re
        
        lower_user = user_msg.lower()
        extracted = []
        
        # Personal Preference
        pref_match = re.search(r"i prefer ([\w\s]{3,50})", lower_user)
        if pref_match:
            extracted.append(("Personal Preferences", f"User prefers: {pref_match.group(1).strip()}", "preference,auto"))
            
        # Business/Project info
        biz_match = re.search(r"my (business|company|project) is named ([\w\s]{2,50})", lower_user)
        if biz_match:
            extracted.append(("Business Information", f"User's {biz_match.group(1)} name: {biz_match.group(2).strip()}", "business,name,auto"))
            
        # Contact info
        email_match = re.search(r"my email is ([\w\.-]+@[\w\.-]+\.\w+)", lower_user)
        if email_match:
            extracted.append(("Personal Preferences", f"User email address: {email_match.group(1)}", "email,contact,auto"))

        phone_match = re.search(r"my phone number is (\+?[\d\s-]{10,15})", lower_user)
        if phone_match:
            extracted.append(("Personal Preferences", f"User phone number: {phone_match.group(1)}", "phone,contact,auto"))
            
        # Write extracted memories to databases
        for cat, content, tags in extracted:
            # Check duplicate first
            dup = db.query(models.Memory).filter(
                models.Memory.category == cat, 
                models.Memory.content == content
            ).first()
            if not dup:
                await self.add_memory(db, category=cat, content=content, tags=tags, importance=4)

memory_service = MemoryService()
