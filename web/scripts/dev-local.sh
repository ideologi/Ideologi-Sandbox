#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
CRON_DIR="${IDEOLOGI_CRON_DIR:-$(cd "$ROOT_DIR/.." && pwd)/cron}"
ENV_FILE="$ROOT_DIR/.env.local"
APP_PORT="${APP_PORT:-3000}"
CRON_PORT="${CRON_PORT:-3001}"
RUN_MIGRATIONS="${RUN_MIGRATIONS:-1}"

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  COMPOSE=(docker compose)
elif command -v docker-compose >/dev/null 2>&1; then
  COMPOSE=(docker-compose)
else
  echo "Docker Compose is required. Install Docker Desktop or docker compose v2." >&2
  exit 1
fi

if [ ! -d "$CRON_DIR" ]; then
  echo "Cron service not found at: $CRON_DIR" >&2
  echo "Set IDEOLOGI_CRON_DIR=/path/to/cron and retry." >&2
  exit 1
fi

cd "$ROOT_DIR"

if [ ! -f "$ENV_FILE" ]; then
  cp "$ROOT_DIR/.env.example" "$ENV_FILE"
  echo "Created .env.local from .env.example."
  echo "Provider placeholders are enough to start local infra, but real external-service credentials are required for full app flows."
fi

set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

echo "Starting local Postgres and Redis..."
"${COMPOSE[@]}" up -d postgres redis

echo "Waiting for Postgres..."
until "${COMPOSE[@]}" exec -T postgres pg_isready -U ideologi -d ideologi >/dev/null 2>&1; do
  sleep 1
done

echo "Waiting for Redis..."
until "${COMPOSE[@]}" exec -T redis redis-cli ping >/dev/null 2>&1; do
  sleep 1
done

if [ "$RUN_MIGRATIONS" = "1" ]; then
  echo "Running database migrations..."
  pnpm db:migrate
fi

cleanup() {
  if [ -n "${APP_PID:-}" ] && kill -0 "$APP_PID" >/dev/null 2>&1; then
    kill "$APP_PID" >/dev/null 2>&1 || true
  fi
  if [ -n "${CRON_PID:-}" ] && kill -0 "$CRON_PID" >/dev/null 2>&1; then
    kill "$CRON_PID" >/dev/null 2>&1 || true
  fi
}
trap cleanup EXIT INT TERM

echo "Starting Next app on http://localhost:$APP_PORT ..."
(
  cd "$ROOT_DIR"
  pnpm exec next dev --port "$APP_PORT"
) &
APP_PID=$!

echo "Starting cron service on http://localhost:$CRON_PORT ..."
(
  cd "$CRON_DIR"
  PORT="$CRON_PORT" \
  API_BASE_URL="${API_BASE_URL:-http://localhost:$APP_PORT}" \
  API_KEY="${API_KEY:-${CRON_SECRET:-local-cron-secret}}" \
  REDIS_URL="${REDIS_URL:-redis://localhost:6379}" \
  RESEND_API_KEY="${RESEND_API_KEY:-local-resend-key}" \
  BOTTLENECK_ID="${BOTTLENECK_ID:-email-service-local}" \
  pnpm dev
) &
CRON_PID=$!

echo "Local stack is running."
echo "Next app:     http://localhost:$APP_PORT"
echo "Cron health:  http://localhost:$CRON_PORT/api/health"
echo "Postgres:     localhost:5432"
echo "Redis:        localhost:6379"
echo "Press Ctrl+C to stop the Node services. Docker services stay running; use pnpm infra:down to stop them."

while true; do
  if ! kill -0 "$APP_PID" >/dev/null 2>&1; then
    wait "$APP_PID"
    exit $?
  fi
  if ! kill -0 "$CRON_PID" >/dev/null 2>&1; then
    wait "$CRON_PID"
    exit $?
  fi
  sleep 2
done
