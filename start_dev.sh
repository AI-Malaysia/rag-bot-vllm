#!/bin/bash

# Kill any running instances function
cleanup() {
    echo "Stopping services..."
    pkill -f "python backend/main.py"
    pkill -f "vite"
    exit
}

# Trap SIGINT
trap cleanup SIGINT

# Start Infrastructure
echo "Starting Infrastructure (Docker)..."
# Ensure the Docker frontend is not running to avoid port conflicts with local dev
docker stop rag-bot-vllm-frontend-1 2>/dev/null || true
docker compose up -d vllm chromadb meilisearch

# Start Backend
echo "Starting Backend..."
source .venv/bin/activate
cd backend
# Run in background
nohup ../.venv/bin/python main.py > ../backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend running (PID: $BACKEND_PID)"
cd ..

# Start Frontend
echo "Starting Frontend..."
cd frontend
# Check if node_modules exists, install if not
if [ ! -d "node_modules" ]; then
    echo "Installing frontend dependencies..."
    npm install
fi

# Run in background
nohup npm run dev -- --port 3000 > ../frontend.log 2>&1 &
FRONTEND_PID=$!
echo "Frontend running (PID: $FRONTEND_PID)"
cd ..

echo "App launched! Backend: http://localhost:8888, Frontend: http://localhost:3000"
echo "Logs available in backend.log and frontend.log"
