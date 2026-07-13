#!/usr/bin/env bash
# =============================================================================
# run.sh - Start Neighborhood Library App (macOS / Linux)
#
# Shows backend + frontend in a SPLIT terminal using tmux.
# If tmux is not installed, falls back to two separate terminal windows.
#
# Usage:  bash scripts/run.sh
# Stop:   Ctrl+C  inside each pane  OR  type: tmux kill-session -t library
# =============================================================================

# ── Colours ───────────────────────────────────────────────────────────────────
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'
CYAN='\033[0;36m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { echo -e "${CYAN}[INFO]${RESET}  $1"; }
success() { echo -e "${GREEN}[OK]${RESET}    $1"; }
warn()    { echo -e "${YELLOW}[WARN]${RESET}  $1"; }
error()   { echo -e "${RED}[ERROR]${RESET} $1"; exit 1; }

# ── Move to project root ──────────────────────────────────────────────────────
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_ROOT"

# ── Sanity checks ─────────────────────────────────────────────────────────────
[ ! -d "backend/venv" ]         && error "backend/venv not found. Run 'bash scripts/setup.sh' first."
[ ! -f "backend/.env" ]         && error "backend/.env not found. Run 'bash scripts/setup.sh' first."
[ ! -d "frontend/node_modules" ] && error "frontend/node_modules not found. Run 'bash scripts/setup.sh' first."

echo ""
echo -e "${BOLD}======================================================${RESET}"
echo -e "${BOLD}  Neighborhood Library App - Starting${RESET}"
echo -e "${BOLD}======================================================${RESET}"
echo ""

# ── Commands for each service ─────────────────────────────────────────────────
BACKEND_CMD="cd '$PROJECT_ROOT/backend' && source venv/bin/activate && echo '' && echo '================================================' && echo '  BACKEND | FastAPI | http://localhost:8000' && echo '  Docs    | http://localhost:8000/docs' && echo '  Press Ctrl+C to stop' && echo '================================================' && echo '' && uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload"

FRONTEND_CMD="cd '$PROJECT_ROOT/frontend' && echo '' && echo '================================================' && echo '  FRONTEND | Next.js | http://localhost:3000' && echo '  Press Ctrl+C to stop' && echo '================================================' && echo '' && npm run dev"

# ── Try tmux (best: real split pane in same window) ───────────────────────────
if command -v tmux &>/dev/null; then
    info "tmux found - launching split-pane session..."

    # Kill existing session if any
    tmux kill-session -t library 2>/dev/null || true

    # Create new session, first pane = backend
    tmux new-session -d -s library -x "$(tput cols)" -y "$(tput lines)" -n "Library"

    # Split horizontally: top = backend, bottom = frontend
    tmux send-keys -t library "bash -c \"$BACKEND_CMD\"" Enter

    tmux split-window -v -t library
    tmux send-keys -t library "bash -c \"$FRONTEND_CMD\"" Enter

    # Make the split 50/50
    tmux select-layout -t library even-vertical

    # Add a status bar showing what each pane is
    tmux set-option -t library status on
    tmux set-option -t library status-style "bg=colour235,fg=colour250"
    tmux set-option -t library status-left "  Neighborhood Library  "
    tmux set-option -t library status-right " [Ctrl+C] stop pane | [Ctrl+B then D] detach "

    echo ""
    success "Split terminal opened with tmux!"
    echo ""
    echo -e "  ${BOLD}Top pane:${RESET}    BACKEND  → http://localhost:8000"
    echo -e "  ${BOLD}Bottom pane:${RESET} FRONTEND → http://localhost:3000"
    echo ""
    echo -e "  ${YELLOW}Controls:${RESET}"
    echo -e "    Ctrl+B then arrow key  = switch between panes"
    echo -e "    Ctrl+C                 = stop the service in current pane"
    echo -e "    tmux kill-session -t library  = stop everything"
    echo ""

    # Wait a few seconds then open browser
    sleep 12
    info "Opening browser at http://localhost:3000 ..."
    if command -v open &>/dev/null; then
        open http://localhost:3000          # macOS
    elif command -v xdg-open &>/dev/null; then
        xdg-open http://localhost:3000      # Linux
    fi

    # Attach to the tmux session (brings the split view to screen)
    tmux attach-session -t library

# ── Fallback: two separate terminal windows ───────────────────────────────────
else
    warn "tmux not found - opening two separate terminal windows."
    warn "Install tmux for a better split-pane experience:"
    if [[ "$OSTYPE" == "darwin"* ]]; then
        warn "  brew install tmux"
    else
        warn "  sudo apt install tmux   (Ubuntu/Debian)"
        warn "  sudo yum install tmux   (CentOS/RHEL)"
    fi
    echo ""

    OS_TYPE="$(uname -s)"

    if [[ "$OS_TYPE" == "Darwin" ]]; then
        # ── macOS: open two Terminal tabs ──────────────────────────────────────
        info "Opening two Terminal windows (macOS)..."

        osascript <<EOF
tell application "Terminal"
    -- Window 1: Backend
    do script "bash -c \"$BACKEND_CMD\""
    set frontmost of window 1 to true
    -- Window 2: Frontend
    do script "bash -c \"$FRONTEND_CMD\""
end tell
EOF
        success "Two Terminal windows opened!"

    else
        # ── Linux: try common terminal emulators ──────────────────────────────
        info "Opening two terminal windows (Linux)..."

        TERM_CMD=""
        if   command -v gnome-terminal &>/dev/null; then
            gnome-terminal --title="BACKEND  | http://localhost:8000" \
                -- bash -c "$BACKEND_CMD; exec bash" &
            sleep 2
            gnome-terminal --title="FRONTEND | http://localhost:3000" \
                -- bash -c "$FRONTEND_CMD; exec bash" &
            TERM_CMD="gnome-terminal"

        elif command -v xterm &>/dev/null; then
            xterm -title "BACKEND  | http://localhost:8000" \
                -e bash -c "$BACKEND_CMD; exec bash" &
            sleep 2
            xterm -title "FRONTEND | http://localhost:3000" \
                -e bash -c "$FRONTEND_CMD; exec bash" &
            TERM_CMD="xterm"

        elif command -v konsole &>/dev/null; then
            konsole --new-tab -e bash -c "$BACKEND_CMD; exec bash" &
            sleep 2
            konsole --new-tab -e bash -c "$FRONTEND_CMD; exec bash" &
            TERM_CMD="konsole"

        else
            # Last resort: run both in background in this terminal
            warn "No GUI terminal found - running both in this terminal."
            warn "Logs will be mixed. Press Ctrl+C to stop both."
            echo ""
            bash -c "$BACKEND_CMD" &
            BACKEND_PID=$!
            sleep 5
            bash -c "$FRONTEND_CMD" &
            FRONTEND_PID=$!

            trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
            wait
            exit 0
        fi

        success "Two terminal windows opened with $TERM_CMD!"
    fi

    # Wait then open browser
    info "Waiting 15 seconds for services to start..."
    sleep 15
    info "Opening browser at http://localhost:3000 ..."
    if command -v open &>/dev/null; then
        open http://localhost:3000
    elif command -v xdg-open &>/dev/null; then
        xdg-open http://localhost:3000
    fi

    echo ""
    echo -e "${GREEN}${BOLD}======================================================${RESET}"
    echo -e "${GREEN}${BOLD}  All services started!${RESET}"
    echo ""
    echo -e "  Frontend  ->  http://localhost:3000"
    echo -e "  Backend   ->  http://localhost:8000"
    echo -e "  API Docs  ->  http://localhost:8000/docs"
    echo -e "${GREEN}${BOLD}======================================================${RESET}"
    echo ""
fi
