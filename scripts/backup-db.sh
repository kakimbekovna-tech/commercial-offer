#!/usr/bin/env bash
# Dump Postgres from the docker-compose `db` service into ./backups/
# and delete dumps older than 14 days.
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKUP_DIR="${ROOT_DIR}/backups"
SERVICE_NAME="db"
RETENTION_DAYS=14

cd "$ROOT_DIR"

# Prefer docker.exe on Git Bash/WSL hosts where the Linux `docker` stub is broken.
DOCKER_BIN="docker"
if command -v docker.exe >/dev/null 2>&1; then
  DOCKER_BIN="docker.exe"
elif ! command -v docker >/dev/null 2>&1; then
  echo "docker is required" >&2
  exit 1
fi

# Load .env for POSTGRES_* if present (do not print secrets).
# Strip CR so Windows CRLF .env files do not break bash.
if [ -f "${ROOT_DIR}/.env" ]; then
  set -a
  # shellcheck disable=SC1091
  . <(tr -d '\r' < "${ROOT_DIR}/.env")
  set +a
fi

POSTGRES_USER="${POSTGRES_USER:-app}"
POSTGRES_DB="${POSTGRES_DB:-proposals_db}"

mkdir -p "$BACKUP_DIR"

STAMP="$(date +%Y%m%d-%H%M%S)"
OUT_FILE="${BACKUP_DIR}/proposals_db_${STAMP}.sql.gz"

# Do not pass an absolute -f path: Git Bash /mnt/c/... breaks Docker Desktop.
# Resolve compose from the project cwd instead.
echo "[backup] Dumping ${POSTGRES_DB} from compose service '${SERVICE_NAME}'..."
"$DOCKER_BIN" compose exec -T "$SERVICE_NAME" \
  pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists \
  | gzip -c > "$OUT_FILE"

if [ ! -s "$OUT_FILE" ] || [ "$(wc -c < "$OUT_FILE")" -lt 100 ]; then
  rm -f "$OUT_FILE"
  echo "[backup] Dump looks empty. Is the db container running?" >&2
  exit 1
fi

echo "[backup] Wrote ${OUT_FILE}"

echo "[backup] Removing dumps older than ${RETENTION_DAYS} days..."
find "$BACKUP_DIR" -type f -name 'proposals_db_*.sql.gz' -mtime +"${RETENTION_DAYS}" -print -delete || true

echo "[backup] Done."
