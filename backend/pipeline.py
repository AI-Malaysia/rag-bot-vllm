import os
import requests
import meilisearch
from openai import OpenAI
from docling.document_converter import DocumentConverter
from uuid import uuid4
import shutil
import json
import re
from dotenv import load_dotenv

# Load env from local directory
load_dotenv(os.path.join(os.path.dirname(__file__), '.env'))

# Configuration
CHROMA_HOST = os.getenv("CHROMA_HTTP_ADDR", "http://localhost:8000")
MEILI_HOST = os.getenv("MEILI_HTTP_ADDR", "http://localhost:7700")
MEILI_KEY = os.getenv("MEILI_MASTER_KEY", "masterKey")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
VLLM_BASE_URL = os.getenv("VLLM_BASE_URL", "http://localhost:8001/v1")
VLLM_API_KEY = os.getenv("VLLM_API_KEY", "EMPTY")
VLLM_MODEL_NAME = os.getenv("VLLM_MODEL_NAME", "openai/gpt-oss-20b")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL")
EMBEDDING_BASE_URL = os.getenv("EMBEDDING_BASE_URL", OPENAI_BASE_URL)
CHAT_BASE_URL = os.getenv("CHAT_BASE_URL", VLLM_BASE_URL)
JUDGE_BASE_URL = os.getenv("JUDGE_BASE_URL", VLLM_BASE_URL)
EMBEDDING_MODEL = os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")
CHAT_MODEL = os.getenv("CHAT_MODEL", VLLM_MODEL_NAME)
JUDGE_MODEL = os.getenv("JUDGE_MODEL", VLLM_MODEL_NAME)

def _is_disabled_key(value: str | None) -> bool:
    return value is None or value.strip() == "" or value.strip().upper() == "EMPTY"

EMBEDDINGS_ENABLED = bool(EMBEDDING_BASE_URL) or not _is_disabled_key(OPENAI_API_KEY)

# Initialize Clients
def _make_openai_client(base_url: str | None, api_key: str | None = None):
    kwargs = {"api_key": api_key or OPENAI_API_KEY or "EMPTY"}
    if base_url:
        kwargs["base_url"] = base_url
    return OpenAI(**kwargs)

embedding_client = _make_openai_client(EMBEDDING_BASE_URL, OPENAI_API_KEY)
chat_client = _make_openai_client(CHAT_BASE_URL, VLLM_API_KEY)
judge_client = _make_openai_client(JUDGE_BASE_URL, VLLM_API_KEY)
meili_client = meilisearch.Client(MEILI_HOST, MEILI_KEY)

# ChromaDB Simple Client
class SimpleChromaClient:
    def __init__(self, host):
        self.base_url = host + "/api/v2/tenants/default_tenant/databases/default_database"
        self.collection_id = None
        self.collection_name = "rag_docs"
        self._init_collection()

    def _init_collection(self):
        # List collections to check if exists
        try:
            resp = requests.get(f"{self.base_url}/collections")
            if resp.status_code == 200:
                collections = resp.json()
                for col in collections:
                    if col['name'] == self.collection_name:
                        self.collection_id = col['id']
                        break
            
            if not self.collection_id:
                # Create
                # Note: v2 might require slightly different payload or just work.
                # Assuming standard payload works.
                resp = requests.post(f"{self.base_url}/collections", json={"name": self.collection_name, "metadata": {"hnsw:space": "cosine"}})
                if resp.status_code == 200:
                    self.collection_id = resp.json()['id']
                else:
                    print(f"Failed to create collection: {resp.text}")
        except Exception as e:
            print(f"Chroma connection failed: {e}")

    def add(self, ids, documents, metadatas, embeddings):
        if not self.collection_id: return
        payload = {
            "ids": ids,
            "documents": documents,
            "metadatas": metadatas,
            "embeddings": embeddings
        }
        requests.post(f"{self.base_url}/collections/{self.collection_id}/add", json=payload)

    def query(self, query_embeddings, n_results=5):
        if not self.collection_id: return None
        payload = {
            "query_embeddings": query_embeddings,
            "n_results": n_results
        }
        resp = requests.post(f"{self.base_url}/collections/{self.collection_id}/query", json=payload)
        if resp.status_code == 200:
            return resp.json()
        return None

chroma_client = SimpleChromaClient(CHROMA_HOST)

# Meilisearch Index
index = meili_client.index("rag_docs")
index.update_settings({
    "searchableAttributes": ["content", "title"],
    "filterableAttributes": ["source"]
})

def get_embedding(text):
    if not EMBEDDINGS_ENABLED:
        return None
    try:
        response = embedding_client.embeddings.create(
            input=text,
            model=EMBEDDING_MODEL
        )
        return response.data[0].embedding
    except Exception as e:
        print(f"Embedding generation failed: {e}")
        return None

def _extractive_fallback_answer(query: str, contexts: list[str]) -> str:
    query_terms = [t for t in re.findall(r"\w+", query.lower()) if len(t) > 2]

    def score(chunk: str) -> int:
        text = chunk.lower()
        if not query_terms:
            return 0
        return sum(text.count(term) for term in query_terms)

    ranked = sorted(contexts, key=score, reverse=True)
    top = [c.strip().replace("\n", " ") for c in ranked[:3] if c.strip()]
    if not top:
        return "I found relevant documents, but I could not generate a model response at the moment."

    snippets = "\n\n".join([f"{idx}. {snippet}" for idx, snippet in enumerate(top, 1)])
    return (
        "I couldn't reach the local generation model, but these are the most relevant excerpts from your indexed documents:\n\n"
        f"{snippets}"
    )

def _extract_json_object(text: str):
    if not text:
        return None
    try:
        return json.loads(text)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if not match:
            return None
        try:
            return json.loads(match.group(0))
        except json.JSONDecodeError:
            return None

def _list_available_chat_models(client):
    try:
        models = client.models.list()
        return [m.id for m in getattr(models, "data", []) if getattr(m, "id", None)]
    except Exception:
        return []

def _chat_completion_with_fallback(client, preferred_model: str, messages: list[dict]):
    try:
        response = client.chat.completions.create(
            model=preferred_model,
            messages=messages
        )
        return response, preferred_model
    except Exception as first_error:
        available_models = _list_available_chat_models(client)
        fallback_model = next((m for m in available_models if m != preferred_model), None)
        if not fallback_model:
            raise first_error
        response = client.chat.completions.create(
            model=fallback_model,
            messages=messages
        )
        return response, fallback_model

def process_pdf(file_path: str):
    """
    1. Parse PDF with Docling
    2. Chunk text
    3. Embed & Store in Chroma (Manual embedding generation)
    4. Store in Meilisearch
    """
    # 1. Parse
    try:
        converter = DocumentConverter()
        result = converter.convert(file_path)
        full_text = result.document.export_to_markdown()
    except Exception as e:
        print(f"Docling failed: {e}")
        return f"Docling failed: {e}"
    
    # 2. Chunking (400 chars, 50 overlap)
    chunk_size = 400
    overlap = 50
    chunks = []
    
    for i in range(0, len(full_text), chunk_size - overlap):
        chunk = full_text[i:i + chunk_size]
        chunks.append(chunk)

    # 3. Store
    if not chunks:
        return "No text extracted"

    ids = [str(uuid4()) for _ in chunks]
    metadatas = [{"source": os.path.basename(file_path), "chunk_index": i} for i in range(len(chunks))]
    
    # Filter empty chunks
    valid_data = [(i, c, m) for i, c, m in zip(ids, chunks, metadatas) if c.strip()]
    if not valid_data:
        return "No text extracted"
    
    ids, docs, metas = zip(*valid_data)
    
    # Generate embeddings if available. If embeddings fail, continue with keyword index only.
    embeddings = [get_embedding(doc) for doc in docs]
    chroma_rows = [(i, d, m, e) for i, d, m, e in zip(ids, docs, metas, embeddings) if e is not None]
    if chroma_rows:
        c_ids, c_docs, c_metas, c_embeddings = zip(*chroma_rows)
        chroma_client.add(
            ids=list(c_ids),
            documents=list(c_docs),
            metadatas=list(c_metas),
            embeddings=list(c_embeddings)
        )
    
    # Meilisearch (Keywords)
    meili_docs = [
        {"id": i, "content": c, "source": m["source"]} 
        for i, c, m in zip(ids, docs, metas)
    ]
    index.add_documents(meili_docs)
    
    return f"Processed {len(docs)} chunks."

def hybrid_search(query: str):
    """
    1. Retrieve from Chroma (Semantic)
    2. Retrieve from Meilisearch (Keyword)
    3. Merge & Deduplicate
    4. Generate Answer
    """
    results_text = []
    
    # Chroma (only if embedding service is available)
    q_embedding = get_embedding(query)
    if q_embedding is not None:
        c_results = chroma_client.query(query_embeddings=[q_embedding], n_results=5)
        if c_results and c_results['documents']:
            for doc_list in c_results['documents']:
                results_text.extend(doc_list)
            
    # Meilisearch
    try:
        m_results = index.search(query, {"limit": 5})
        for hit in m_results['hits']:
            results_text.append(hit['content'])
    except Exception as e:
        print(f"Meili search failed: {e}")
        
    # Deduplicate
    unique_context = list(set(results_text))
    context_str = "\n\n".join(unique_context)
    
    if not context_str:
        return {
            "text": "I couldn't find any relevant information in the documents.",
            "metrics": {"relevance_score": 0.0, "faithfulness_score": 1.0}
        }
    
    # Generate
    try:
        response, used_chat_model = _chat_completion_with_fallback(
            chat_client,
            CHAT_MODEL,
            [
            {"role": "system", "content": """You are an advanced UI-aware assistant. Your goal is to present information that is not only accurate but visually structured for immediate readability.

**PHASE 1: FORMAT SELECTION (The Router)**
Analyze the retrieved information and the user's request to determine the best output format. You must strictly adhere to one of the following three modes:

**MODE A: TABLE (Use if explicitly requested or for comparisons)**
If the user asks for a table, or if the data compares multiple items (e.g., pricing, features, specs):
1. Output a valid HTML `<table>` with `<thead>`, `<tbody>`, `<tr>`, `<th>`, and `<td>`.
2. Add `class="rag-table"` to the table tag.
3. Do not use Markdown tables.

**MODE B: VISUAL CARDS (Use for lists, steps, rules, or numbered points)**
If the content consists of distinct items, steps, policies, or a numbered list (like the "Sexual Harassment Policy" or "Dress Code"):
1. Do NOT use standard Markdown lists or bullet points.
2. You MUST render the response using the specific HTML/CSS Card Template defined below in "Phase 2".
3. Each item in the list must become its own visual card.

**MODE C: NARRATIVE (Use for general summaries or explanations)**
If the content is text-heavy and not a list or table:
1. Provide a clear, flowing paragraph.
2. **CRITICAL:** Fix all "hard wraps" or line breaks from the source text. Join broken lines so sentences flow naturally to the end of the page.
3. Use `**bold**` for emphasis on key terms.

---

**PHASE 2: VISUAL CARD TEMPLATE (For MODE B)**
When entering Mode B, output your response using this exact HTML structure with inline CSS. Replace the bracketed content `[...]` with the actual data.

<div style="font-family: sans-serif; display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 16px; margin-top: 10px;">
    <div style="background: #f4f6f8; border: 1px solid #e0e0e0; border-radius: 12px; padding: 20px; box-shadow: 0 2px 4px rgba(0,0,0,0.05); transition: transform 0.2s;">
        <div style="display: flex; align-items: center; margin-bottom: 12px;">
            <span style="background: #ff6b6b; color: white; width: 24px; height: 24px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; font-size: 12px; margin-right: 10px;">
                [ITEM NUMBER]
            </span>
            <h3 style="margin: 0; font-size: 16px; color: #333; font-weight: 700;">
                [ITEM TITLE]
            </h3>
        </div>
        <p style="margin: 0; font-size: 14px; color: #555; line-height: 1.5;">
            [ITEM DESCRIPTION/DETAILS]
        </p>
    </div>
    </div>

**PHASE 3: FINAL CHECKS**
- Ensure all HTML is valid.
- Do not wrap the HTML in Markdown code blocks (e.g., ```html). Return raw HTML so it renders immediately.
- Ensure no arbitrary line breaks exist within the text descriptions."""},
                {"role": "user", "content": f"Context:\n{context_str}\n\nQuestion: {query}"}
            ]
        )
        answer_text = response.choices[0].message.content
        if used_chat_model != CHAT_MODEL:
            print(f"Preferred chat model '{CHAT_MODEL}' unavailable; used fallback '{used_chat_model}'.")
    except Exception as e:
        print(f"Chat generation failed: {e}")
        answer_text = _extractive_fallback_answer(query, unique_context)
        return {
            "text": answer_text,
            "metrics": {"relevance_score": 0.6, "faithfulness_score": 1.0}
        }

    # LLM-as-a-Judge Evaluation
    try:
        eval_response, used_judge_model = _chat_completion_with_fallback(
            judge_client,
            JUDGE_MODEL,
            [
                {"role": "system", "content": """You are an expert AI evaluator for RAG systems. You need to evaluate the following Question-Answer pair based on the provided Context.

Output a JSON object with two fields:
1. "relevance_score" (0.0 to 1.0): Does the answer actually address the user's query? 1.0 is perfectly relevant.
2. "faithfulness_score" (0.0 to 1.0): Is the answer derived solely from the retrieved context? 1.0 is completely faithful/grounded.

If the answer says "I couldn't find any relevant information", set faithfulness to 1.0 (accurate to context) but relevance to 0.0 (didn't answer question).

Return only valid JSON. No explanation, no markdown fences."""},
                {"role": "user", "content": f"""Context:
{context_str}

Question:
{query}

Answer:
{answer_text}"""}
            ]
        )
        if used_judge_model != JUDGE_MODEL:
            print(f"Preferred judge model '{JUDGE_MODEL}' unavailable; used fallback '{used_judge_model}'.")
        metrics = _extract_json_object(eval_response.choices[0].message.content) or {
            "relevance_score": 0.0,
            "faithfulness_score": 0.0
        }
    except Exception as e:
        print(f"Evaluation failed: {e}")
        metrics = {"relevance_score": 0.0, "faithfulness_score": 0.0}

    return {
        "text": answer_text,
        "metrics": metrics
    }
