#!/usr/bin/env bash
# =============================================================================
# setup.sh — First-time setup for Neighborhood Library App
# Supports: macOS, Linux
# Run once:  bash scripts/setup.sh
# =============================================================================

set -e  # exit immediately if any command fails

# ── Colours ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { echo -e "${CYAN}[INFO]${RESET}  $1"; }
success() { echo -e "${GREEN}[OK]${RESET}    $1"; }
warn()    { echo -e "${YELLOW}[WARN]${RESET}  $1"; }
error()   { echo -e "${RED}[ERROR]${RESET} $1"; exit 1; }
header()  { echo -e "\n${BOLD}$1${RESET}\n$(printf '─%.0s' {1..55})"; }

# ── Detect OS ─────────────────────────────────────────────────────────────────
OS="$(uname -s)"
case "$OS" in
  Darwin) OS_NAME="macOS" ;;
  Linux)  OS_NAME="Linux" ;;
  *)      error "Unsupported OS: $OS. Use setup.bat on Windows." ;;
esac

echo ""
echo -e "${BOLD}╔══════════════════════════════════════════════════════╗${RESET}"
echo -e "${BOLD}║      Neighborhood Library App — First-time Setup     ║${RESET}"
echo -e "${BOLD}║                   Detected: $OS_NAME$(printf '%*s' $((22 - ${#OS_NAME})) '')║${RESET}"
echo -e "${BOLD}╚══════════════════════════════════════════════════════╝${RESET}"

# Move to project root (works whether called from root or scripts/)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"
info "Project root: $PROJECT_ROOT"

# ── 1. Check prerequisites ────────────────────────────────────────────────────
header "1. Checking prerequisites"

check_cmd() {
  if command -v "$1" &>/dev/null; then
    success "$1 found ($(command -v $1))"
  else
    error "$1 is not installed. Please install it first.\n       $2"
  fi
}

check_cmd python3  "https://www.python.org/downloads/"
check_cmd pip3     "https://pip.pypa.io/en/stable/installation/"
check_cmd node     "https://nodejs.org/en/download/"
check_cmd npm      "Comes with Node.js"
check_cmd psql     "https://www.postgresql.org/download/"

# Python version check (need 3.11+)
PY_VER=$(python3 -c "import sys; print(f'{sys.version_info.major}.{sys.version_info.minor}')")
PY_MAJOR=$(echo "$PY_VER" | cut -d. -f1)
PY_MINOR=$(echo "$PY_VER" | cut -d. -f2)
if [ "$PY_MAJOR" -lt 3 ] || { [ "$PY_MAJOR" -eq 3 ] && [ "$PY_MINOR" -lt 11 ]; }; then
  error "Python 3.11+ required, found $PY_VER"
fi
success "Python $PY_VER"

# Node version check (need 18+)
NODE_VER=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VER" -lt 18 ]; then
  error "Node.js 18+ required, found v$NODE_VER"
fi
success "Node.js $(node -v)"

# ── 2. Backend setup ──────────────────────────────────────────────────────────
header "2. Setting up backend (Python virtual environment)"

cd "$PROJECT_ROOT/backend"

if [ ! -d "venv" ]; then
  info "Creating virtual environment..."
  python3 -m venv venv
  success "Virtual environment created"
else
  warn "venv already exists — skipping creation"
fi

info "Installing Python dependencies..."
source venv/bin/activate
pip3 install --quiet --upgrade pip
pip3 install --quiet -r requirements.txt
success "Python dependencies installed"

# ── 3. Environment file ───────────────────────────────────────────────────────
header "3. Configuring environment"

if [ ! -f "$PROJECT_ROOT/backend/.env" ]; then
    echo ""
    info "Let's configure your PostgreSQL connection."
    echo ""

    # Ask interactively with defaults
    read -r -p "   PostgreSQL username (default: postgres): " DB_USER
    DB_USER="${DB_USER:-postgres}"

    # Read password without echoing it
    read -r -s -p "   PostgreSQL password: " DB_PASS
    echo ""

    read -r -p "   Host (default: localhost): " DB_HOST
    DB_HOST="${DB_HOST:-localhost}"

    read -r -p "   Port (default: 5432): " DB_PORT
    DB_PORT="${DB_PORT:-5432}"

    read -r -p "   Database name (default: neighborhood_library): " DB_NAME
    DB_NAME="${DB_NAME:-neighborhood_library}"

    # Write the .env file
    cat > "$PROJECT_ROOT/backend/.env" <<EOF
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@${DB_HOST}:${DB_PORT}/${DB_NAME}
EOF

    echo ""
    success ".env created with your settings:"
    echo "        DATABASE_URL=postgresql://${DB_USER}:****@${DB_HOST}:${DB_PORT}/${DB_NAME}"
else
    warn ".env already exists — skipping"
    echo "        Delete backend/.env and re-run to reconfigure."
    # Read existing values for DB creation step
    DB_URL=$(grep "DATABASE_URL" "$PROJECT_ROOT/backend/.env" | cut -d= -f2-)
    DB_USER=$(echo "$DB_URL" | sed 's|postgresql://||' | cut -d: -f1)
    DB_PASS=$(echo "$DB_URL" | sed 's|postgresql://[^:]*:||' | cut -d@ -f1)
    DB_HOST=$(echo "$DB_URL" | cut -d@ -f2 | cut -d: -f1)
    DB_PORT=$(echo "$DB_URL" | cut -d@ -f2 | cut -d: -f2 | cut -d/ -f1)
    DB_NAME=$(echo "$DB_URL" | rev | cut -d/ -f1 | rev)
fi

# ── 4. Database setup ─────────────────────────────────────────────────────────
header "4. Setting up database"

info "Creating database '${DB_NAME}' if it doesn't exist..."
PGPASSWORD="$DB_PASS" psql -U "$DB_USER" -h "$DB_HOST" -p "$DB_PORT" \
    -c "CREATE DATABASE ${DB_NAME};" 2>/dev/null \
    && success "Database '${DB_NAME}' created" \
    || warn "Database may already exist — continuing"

info "Running Alembic migrations..."
cd "$PROJECT_ROOT/backend"
source venv/bin/activate
alembic upgrade head
success "Database schema is up to date"

# ── 5. Frontend setup ─────────────────────────────────────────────────────────
header "5. Setting up frontend (Node.js dependencies)"

cd "$PROJECT_ROOT/frontend"
info "Installing npm packages (this may take a minute)..."
npm install --silent
success "Frontend dependencies installed"

# ── Done ──────────────────────────────────────────────────────────────────────
echo ""
echo -e "${GREEN}${BOLD}╔══════════════════════════════════════════════════════╗${RESET}"
echo -e "${GREEN}${BOLD}║               Setup complete! ✓                      ║${RESET}"
echo -e "${GREEN}${BOLD}╚══════════════════════════════════════════════════════╝${RESET}"
echo ""
echo -e "  Now start the app with:"
echo -e "  ${BOLD}bash scripts/run.sh${RESET}"
echo ""
