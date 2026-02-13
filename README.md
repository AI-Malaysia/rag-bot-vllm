# RAG Bot + vLLM (Local OpenAI-Compatible Models)

This project is a localized RAG (Retrieval-Augmented Generation) chatbot that replaces hosted `gpt-4-turbo` calls with local OpenAI-compatible endpoints served by vLLM. It features a React frontend and a FastAPI backend, utilizing ChromaDB for vector search and Mielisearch for keyword search.

## 🚀 Getting Started

### 1. Prerequisites

- **Docker** & **Docker Compose**
- **NVIDIA GPU** with CUDA support (for vLLM)
- **Python 3.12+**
- **Node.js 18+**

### 2. Environment Setup

1. Copy the example environment file:
   ```bash
   cp backend/.env.example backend/.env
   ```

2. (Optional) Set your Hugging Face token if downloading gated models:
   ```bash
   export HUGGING_FACE_HUB_TOKEN=hf_your_token_here
   ```

### 3. vLLM Hosting Setup (Manual)

To run the models manually with specific configurations (as requested), use the following commands.

#### Embedding Model (`Qwen/Qwen3-VL-Embedding-2B`)
Run the embedding model on port **8000**:

```bash
docker run -it --gpus all -p 8000:8000 --ipc=host --ulimit memlock=-1 --ulimit stack=67108864 \
  nvcr.io/nvidia/vllm:26.01-py3 \
  vllm serve "Qwen/Qwen3-VL-Embedding-2B" \
  --runner pooling \
  --gpu-memory-utilization 0.10 \
  --max-model-len 8192
```

#### Chat Model (`openai/gpt-oss-20b` or similar)
Run the chat generation model on port **8001**.
*(Note: Replace `openai/gpt-oss-20b` with the actual model ID you wish to serve if different)*

```bash
docker run -it --gpus all -p 8001:8000 --ipc=host --ulimit memlock=-1 --ulimit stack=67108864 \
  nvcr.io/nvidia/vllm:26.01-py3 \
  vllm serve "openai/gpt-oss-20b" \
  --gpu-memory-utilization 0.80 \
  --max-model-len 8192
```

#### Verification
You can verify the chat model is responding using curl:

```bash
curl http://localhost:8001/v1/chat/completions \
  -H "Content-Type: application/json" \
  -d '{
        "model": "openai/gpt-oss-20b",
        "messages": [{"role": "user", "content": "who is kobe"}],
        "max_tokens": 500
      }'
```

### 4. Start Application Services

You can start the remaining infrastructure (ChromaDB, Meilisearch, Backend, Frontend) using the provided script:

```bash
./start_dev.sh
```

**Note:** The `start_dev.sh` script attempts to start a default vLLM container. If you are running vLLM manually as detailed in step 3, you may want to modify `docker-compose.yml` to remove the `vllm` service or ensure ports do not conflict.

## 📂 Project Structure

- `backend/`: FastAPI application handling RAG logic and API requests.
- `frontend/`: React + Vite application for the chat interface.
- `data/`: Persistent storage for ChromaDB and Meilisearch.

## 🛠 Troubleshooting

- **Port Conflicts:** Ensure ports `8000`, `8001`, `8888`, and `3000` are free before starting.
- **vLLM Connection:** If the backend fails to connect to vLLM, verify `VLLM_BASE_URL` in `backend/.env` matches your running vLLM instance (default: `http://localhost:8001/v1`).
