#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting SILYCALY — Personal Calorie Intelligence..."

# Start FastAPI backend
(
  cd "$ROOT_DIR/backend"
  exec ./.venv/bin/uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
) &
BACKEND_PID=$!

# Start Vite frontend
(
  cd "$ROOT_DIR/frontend"
  exec npm run dev
) &
FRONTEND_PID=$!

cleanup() {
  echo ""
  echo "Stopping SILYCALY servers..."
  kill "$BACKEND_PID" "$FRONTEND_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

echo "  Backend API : http://127.0.0.1:8000  (Docs: http://127.0.0.1:8000/docs)"
echo "  Frontend UI : http://localhost:5173"
echo "Press Ctrl+C to stop both services."

wait
