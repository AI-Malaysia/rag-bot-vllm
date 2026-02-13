#!/bin/bash
# Start Infrastructure
docker compose up -d chromadb meilisearch

# Start Backend
source .venv/bin/activate
echo "Starting Backend..."
nohup ./.venv/bin/python backend/main.py > backend.log 2>&1 &
BACKEND_PID=$!
echo "Backend running (PID: $BACKEND_PID)"

# Start Frontend (Vite + React)
echo "Starting Frontend..."
cd frontend
nohup npm run dev -- --host > ../frontend.log 2>&1 &
FRONTEND_PID=$!
cd ..
echo "Frontend running (PID: $FRONTEND_PID)"

echo "Services started. Use 'pkill -F <pidfile>' to stop (manual tracking needed or use Ctrl+C if running foreground)."
