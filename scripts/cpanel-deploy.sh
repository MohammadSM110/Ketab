#!/bin/sh
set -e

# Never inherit an open stdin pipe from cPanel's task runner
exec </dev/null

CURRENT_STEP="init"
CALLER_PWD="$(pwd -P 2>/dev/null || pwd)"
CPANEL_CWD="${CPANEL_CWD:-$CALLER_PWD}"
LOG_FILE="${CPANEL_DEPLOY_LOG:-}"

# Resolve HOME reliably even in minimal non-interactive cPanel hook environments
if [ -z "${HOME:-}" ] || [ ! -d "${HOME:-}" ]; then
  USER_NAME="$(id -un 2>/dev/null || true)"
  RESOLVED_HOME=""
  if [ -n "$USER_NAME" ]; then
    if command -v getent >/dev/null 2>&1; then
      RESOLVED_HOME="$(getent passwd "$USER_NAME" 2>/dev/null | cut -d: -f6 || true)"
    fi
    if [ -z "$RESOLVED_HOME" ] && [ -r /etc/passwd ]; then
      RESOLVED_HOME="$(awk -F: -v u="$USER_NAME" '$1==u {print $6; exit}' /etc/passwd 2>/dev/null || true)"
    fi
  fi
  if [ -n "$RESOLVED_HOME" ] && [ -d "$RESOLVED_HOME" ]; then
    HOME="$RESOLVED_HOME"
    export HOME
  fi
fi

# Initialize persistent deploy log if .cpanel.yml did not already create one
if [ -z "$LOG_FILE" ]; then
  if [ -n "${HOME:-}" ] && [ -d "$HOME" ]; then
    mkdir -p "$HOME/.cpanel/logs" 2>/dev/null || true
    if [ -d "$HOME/.cpanel/logs" ] && [ -w "$HOME/.cpanel/logs" ]; then
      LOG_FILE="$HOME/.cpanel/logs/ketabgap-deploy.log"
    elif [ -w "$HOME" ]; then
      LOG_FILE="$HOME/ketabgap-deploy.log"
    fi
  fi
  if [ -z "$LOG_FILE" ]; then
    LOG_FILE="/tmp/ketabgap-deploy-$(id -u 2>/dev/null || echo 0).log"
  fi
  : > "$LOG_FILE" 2>/dev/null || LOG_FILE=""
fi

log_msg() {
  msg="$(printf '[cpanel-deploy][%s] %s\n' "$CURRENT_STEP" "$1")"
  printf '%s\n' "$msg"
  if [ -n "$LOG_FILE" ]; then
    printf '%s\n' "$msg" >> "$LOG_FILE" 2>/dev/null || true
  fi
}

log_err() {
  msg="$(printf '[cpanel-deploy][%s][ERROR] %s\n' "$CURRENT_STEP" "$1")"
  printf '%s\n' "$msg" >&2
  if [ -n "$LOG_FILE" ]; then
    printf '%s\n' "$msg" >> "$LOG_FILE" 2>/dev/null || true
  fi
}

# Resolve temporary workspace outside /tmp (cPanel/CloudLinux often mounts /tmp noexec or small)
BUILD_TMP_DIR=""
if [ -n "${HOME:-}" ] && [ -d "$HOME" ] && [ -w "$HOME" ]; then
  BUILD_TMP_DIR="$HOME/.tmp-ketabgap-deploy-$$"
  if mkdir -p "$BUILD_TMP_DIR" 2>/dev/null; then
    export TMPDIR="$BUILD_TMP_DIR"
    export TEMP="$BUILD_TMP_DIR"
    export TMP="$BUILD_TMP_DIR"
  else
    BUILD_TMP_DIR=""
  fi
fi

run_stream_with_timeout() {
  step_timeout="$1"
  shift

  tmp_base="${BUILD_TMP_DIR:-/tmp}"
  pipe_file="$tmp_base/ketabgap-pipe-$$"
  rm -f "$pipe_file"

  if [ -n "$LOG_FILE" ] && command -v tee >/dev/null 2>&1 && mkfifo "$pipe_file" 2>/dev/null; then
    tee -a "$LOG_FILE" < "$pipe_file" &
    tee_pid=$!
    set +e
    if command -v timeout >/dev/null 2>&1; then
      timeout -k 10s "${step_timeout}s" "$@" > "$pipe_file" 2>&1 </dev/null
      rc=$?
    else
      "$@" > "$pipe_file" 2>&1 </dev/null &
      cmd_pid=$!
      (
        exec </dev/null >/dev/null 2>&1
        sleep "$step_timeout" 2>/dev/null || true
        kill -TERM "$cmd_pid" 2>/dev/null || true
        sleep 5 2>/dev/null || true
        kill -KILL "$cmd_pid" 2>/dev/null || true
      ) &
      wd_pid=$!
      wait "$cmd_pid"
      rc=$?
      kill "$wd_pid" 2>/dev/null || true
      wait "$wd_pid" 2>/dev/null || true
    fi
    set -e
    wait "$tee_pid" 2>/dev/null || true
    rm -f "$pipe_file"
    if [ "$rc" -eq 124 ] || [ "$rc" -eq 137 ]; then
      log_err "Command timed out or was killed after ${step_timeout}s (exit $rc): $*"
    fi
    return "$rc"
  fi

  # Fallback when mkfifo or tee is unavailable
  cmd_out="$tmp_base/ketabgap-cmd-$$.log"
  set +e
  if command -v timeout >/dev/null 2>&1; then
    timeout -k 10s "${step_timeout}s" "$@" > "$cmd_out" 2>&1 </dev/null
    rc=$?
  else
    "$@" > "$cmd_out" 2>&1 </dev/null
    rc=$?
  fi
  set -e
  if [ -f "$cmd_out" ]; then
    if [ "$rc" -eq 0 ]; then
      cat "$cmd_out"
    else
      cat "$cmd_out" >&2
    fi
    if [ -n "$LOG_FILE" ]; then
      cat "$cmd_out" >> "$LOG_FILE" 2>/dev/null || true
    fi
    rm -f "$cmd_out"
  fi
  if [ "$rc" -eq 124 ] || [ "$rc" -eq 137 ]; then
    log_err "Command timed out or was killed after ${step_timeout}s (exit $rc): $*"
  fi
  return "$rc"
}

cleanup_on_exit() {
  exit_code=$?
  if [ -n "$BUILD_TMP_DIR" ] && [ -d "$BUILD_TMP_DIR" ]; then
    rm -rf "$BUILD_TMP_DIR" 2>/dev/null || true
  fi
  if [ "$exit_code" -ne 0 ]; then
    err_block=$(cat <<EOF
============================================================
[cpanel-deploy] FAILED at step: $CURRENT_STEP (exit $exit_code)
Timestamp: $(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || date)
User: $(id -un 2>/dev/null || echo unknown) (uid=$(id -u 2>/dev/null || echo unknown))
PID=$$ PPID=${PPID:-unknown}
HOME=${HOME:-<unset>}
CPANEL_CWD=${CPANEL_CWD:-<unset>}
CALLER_PWD=${CALLER_PWD:-<unset>}
SCRIPT_PATH=${SCRIPT_PATH:-$0}
REPO_ROOT=${REPO_ROOT:-<unset>}
DEPLOYPATH=${DEPLOYPATH:-<unset>}
LOG_FILE=${LOG_FILE:-<unset>}
PATH=${PATH:-<unset>}
Node: $(command -v node 2>/dev/null || echo '<not found>') ($(node -v </dev/null 2>/dev/null || echo 'n/a'))
npm: $(command -v npm 2>/dev/null || echo '<not found>') ($(npm -v </dev/null 2>/dev/null || echo 'n/a'))
============================================================
EOF
)
    printf '%s\n' "$err_block" >&2
    if [ -n "$LOG_FILE" ]; then
      printf '%s\n' "$err_block" >> "$LOG_FILE" 2>/dev/null || true
    fi
  fi
  exit "$exit_code"
}
trap cleanup_on_exit EXIT

if [ -n "$LOG_FILE" ]; then
  log_msg "Log file active at $LOG_FILE (PID=$$)"
fi

CURRENT_STEP="resolve-script-and-repo"
SCRIPT_PATH="$0"
case "$SCRIPT_PATH" in
  /*) ;;
  *) SCRIPT_PATH="$CALLER_PWD/$SCRIPT_PATH" ;;
esac
if command -v readlink >/dev/null 2>&1; then
  RESOLVED_PATH="$(readlink -f "$SCRIPT_PATH" 2>/dev/null || true)"
  if [ -n "$RESOLVED_PATH" ]; then
    SCRIPT_PATH="$RESOLVED_PATH"
  fi
fi
SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" 2>/dev/null && pwd -P || pwd)"

find_git_root() {
  dir="$1"
  if [ -d "$dir" ] && command -v git >/dev/null 2>&1; then
    (cd "$dir" && git rev-parse --show-toplevel </dev/null 2>/dev/null || true)
  fi
}

REPO_ROOT=""
# 1. Prefer caller's / cPanel's working directory if it is the repository root
if [ -f "$CALLER_PWD/package.json" ]; then
  REPO_ROOT="$CALLER_PWD"
elif [ -f "$CPANEL_CWD/package.json" ]; then
  REPO_ROOT="$CPANEL_CWD"
fi
# 2. Or Git top-level from caller's / cPanel's working directory
if [ -z "$REPO_ROOT" ]; then
  for dir_check in "$CALLER_PWD" "$CPANEL_CWD"; do
    GIT_TOP="$(find_git_root "$dir_check")"
    if [ -n "$GIT_TOP" ] && [ -f "$GIT_TOP/package.json" ]; then
      REPO_ROOT="$(cd "$GIT_TOP" && pwd -P)"
      break
    fi
  done
fi
# 3. Or parent of scripts/ directory (when invoked from <repo>/scripts/cpanel-deploy.sh)
if [ -z "$REPO_ROOT" ] && [ -f "$SCRIPT_DIR/../package.json" ]; then
  REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"
fi
# 4. Or script directory itself (if script was placed at repo root)
if [ -z "$REPO_ROOT" ] && [ -f "$SCRIPT_DIR/package.json" ]; then
  REPO_ROOT="$SCRIPT_DIR"
fi
# 5. Or Git top-level from script directory
if [ -z "$REPO_ROOT" ]; then
  SCRIPT_GIT_ROOT="$(find_git_root "$SCRIPT_DIR")"
  if [ -n "$SCRIPT_GIT_ROOT" ] && [ -f "$SCRIPT_GIT_ROOT/package.json" ]; then
    REPO_ROOT="$(cd "$SCRIPT_GIT_ROOT" && pwd -P)"
  fi
fi
# 6. Fallback scan of standard cPanel repository locations under $HOME
if [ -z "$REPO_ROOT" ] && [ -n "${HOME:-}" ]; then
  for candidate_repo in "$HOME"/repositories/* "$HOME"/repositories/*/* "$HOME"/public_html; do
    if [ -f "$candidate_repo/package.json" ] && [ -d "$candidate_repo/.git" ]; then
      REPO_ROOT="$(cd "$candidate_repo" && pwd -P)"
      break
    fi
  done
fi

if [ -z "$REPO_ROOT" ] || [ ! -f "$REPO_ROOT/package.json" ]; then
  log_err "Could not locate repository root containing package.json. Checked CPANEL_CWD=$CPANEL_CWD, CALLER_PWD=$CALLER_PWD, SCRIPT_DIR=$SCRIPT_DIR."
  exit 1
fi

cd "$REPO_ROOT"
log_msg "CPANEL_CWD=$CPANEL_CWD CALLER_PWD=$CALLER_PWD"
log_msg "SCRIPT_PATH=$SCRIPT_PATH REPO_ROOT=$REPO_ROOT"

CURRENT_STEP="resolve-deploypath"
if [ -z "${DEPLOYPATH:-}" ]; then
  if [ -z "${HOME:-}" ] || [ ! -d "${HOME:-}" ]; then
    log_err "HOME is unset and DEPLOYPATH was not provided."
    exit 1
  fi
  DEPLOYPATH="$HOME/public_html"
fi
mkdir -p "$DEPLOYPATH"
SRC_DIR="$(cd "$REPO_ROOT" && pwd -P)"
DST_DIR="$(cd "$DEPLOYPATH" && pwd -P)"
if [ ! -w "$DST_DIR" ]; then
  log_err "DEPLOYPATH ($DST_DIR) is not writable by $(id -un 2>/dev/null || echo current user)."
  exit 1
fi
log_msg "SRC_DIR=$SRC_DIR -> DST_DIR=$DST_DIR"

CURRENT_STEP="discover-nodejs"
# Skip sourcing interactive .bashrc/.profile scripts which commonly stall or leak open FDs in cPanel hooks;
# scan known Node.js installation locations directly with bounded probe timeouts.
BEST_BIN=""
BEST_VER_NUM=0
FOUND_CANDIDATES=""

probe_node_version() {
  node_bin="$1"
  if command -v timeout >/dev/null 2>&1; then
    timeout 10s "$node_bin" -p "process.versions.node" </dev/null 2>/dev/null || true
  else
    "$node_bin" -p "process.versions.node" </dev/null 2>/dev/null || true
  fi
}

check_candidate_dir() {
  cand="$1"
  if [ -d "$cand" ] && [ -x "$cand/node" ] && [ -x "$cand/npm" ]; then
    ver="$(probe_node_version "$cand/node")"
    case "$ver" in
      [0-9]*.[0-9]*.[0-9]*)
        FOUND_CANDIDATES="$FOUND_CANDIDATES $cand(v$ver)"
        maj="$(printf '%s' "$ver" | cut -d. -f1 | tr -cd '0-9')"
        min="$(printf '%s' "$ver" | cut -d. -f2 | tr -cd '0-9')"
        pat="$(printf '%s' "$ver" | cut -d. -f3 | tr -cd '0-9')"
        ver_num=$(( ${maj:-0} * 1000000 + ${min:-0} * 1000 + ${pat:-0} ))
        if [ "$ver_num" -gt "$BEST_VER_NUM" ]; then
          BEST_VER_NUM="$ver_num"
          BEST_BIN="$cand"
        fi
        ;;
    esac
  fi
}

# Check existing PATH entries
OLD_IFS="$IFS"
IFS=":"
for p in $PATH; do
  if [ -n "$p" ]; then
    check_candidate_dir "$p"
  fi
done
IFS="$OLD_IFS"

# Check standard cPanel / CloudLinux / nvm / volta / fnm / mise / system paths
for d in \
  /opt/cpanel/ea-nodejs*/bin \
  /opt/alt/alt-nodejs*/root/usr/bin \
  /opt/alt/alt-nodejs*/root/usr/local/bin \
  /opt/rh/rh-nodejs*/root/usr/bin \
  /usr/local/n/versions/node/*/bin \
  "$HOME"/nodevenv/*/bin \
  "$HOME"/nodevenv/*/*/bin \
  "$HOME"/nodevenv/*/*/*/bin \
  "$HOME"/.nvm/versions/node/*/bin \
  /usr/local/nvm/versions/node/*/bin \
  "$HOME"/.fnm/node-versions/*/installation/bin \
  "$HOME"/.local/share/fnm/node-versions/*/installation/bin \
  "$HOME"/.volta/bin \
  "$HOME"/.asdf/shims \
  "$HOME"/.local/share/mise/shims \
  "$HOME"/nodejs/bin \
  "$HOME"/.local/bin \
  "$HOME"/bin \
  /usr/local/bin \
  /usr/bin; do
  check_candidate_dir "$d"
done

if [ -n "$BEST_BIN" ]; then
  if [ -f "$BEST_BIN/activate" ]; then
    set +e
    . "$BEST_BIN/activate" </dev/null >/dev/null 2>&1 || true
    set -e
    cd "$REPO_ROOT"
  fi
  export PATH="$BEST_BIN:$PATH"
fi

if ! command -v npm >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
  log_err "Node.js / npm was not found on this server. Enable Node.js (v20+ or v22+) in cPanel. Candidates checked:$FOUND_CANDIDATES"
  exit 1
fi

NODE_VER_STR="$(node -v </dev/null 2>/dev/null || echo unknown)"
NPM_VER_STR="$(npm -v </dev/null 2>/dev/null || echo unknown)"
log_msg "Using Node $NODE_VER_STR and npm $NPM_VER_STR from $(command -v node)"
if [ "$BEST_VER_NUM" -lt 20000000 ]; then
  log_err "Vite 8 requires Node.js >= 20 (recommended 20.19+ or 22.12+), but found $NODE_VER_STR. Discovered Node candidates:$FOUND_CANDIDATES"
  exit 1
elif [ "$BEST_VER_NUM" -lt 20019000 ]; then
  log_msg "Warning: Node $NODE_VER_STR is below Vite 8's recommended 20.19+; attempting build anyway."
fi

# Configure CloudLinux / shared-hosting safe concurrency, IPv4-first DNS, and npm cache paths
if [ -n "${HOME:-}" ] && [ -d "$HOME" ] && [ -w "$HOME" ]; then
  mkdir -p "$HOME/.npm" 2>/dev/null || true
  export npm_config_cache="$HOME/.npm"
fi
export CI=true
export npm_config_yes=true
export npm_config_progress=false
export npm_config_update_notifier=false
export npm_config_audit=false
export npm_config_fund=false
export npm_config_maxsockets="${npm_config_maxsockets:-2}"
export npm_config_jobs="${npm_config_jobs:-1}"
export RAYON_NUM_THREADS="${RAYON_NUM_THREADS:-1}"
export TOKIO_WORKER_THREADS="${TOKIO_WORKER_THREADS:-1}"
export GOMAXPROCS="${GOMAXPROCS:-1}"
export UV_THREADPOOL_SIZE="${UV_THREADPOOL_SIZE:-2}"

# Keep V8 heap conservative for CloudLinux LVE limits (512-768MB builds Vite cleanly) and prefer IPv4 DNS
if [ -z "${NODE_OPTIONS:-}" ]; then
  if node --dns-result-order=ipv4first --max-old-space-size=768 -e "process.exit(0)" </dev/null >/dev/null 2>&1; then
    export NODE_OPTIONS="--dns-result-order=ipv4first --max-old-space-size=768"
  elif node --max-old-space-size=512 -e "process.exit(0)" </dev/null >/dev/null 2>&1; then
    export NODE_OPTIONS="--max-old-space-size=512"
  fi
fi
log_msg "Runtime limits: NODE_OPTIONS='${NODE_OPTIONS:-}' RAYON_NUM_THREADS=$RAYON_NUM_THREADS GOMAXPROCS=$GOMAXPROCS"

# If repository was cloned directly inside public_html, ensure source index.html is intact before vite build
if [ "$SRC_DIR" = "$DST_DIR" ] && command -v git >/dev/null 2>&1; then
  git checkout -- index.html </dev/null 2>/dev/null || true
fi

CURRENT_STEP="npm-install"
cd "$REPO_ROOT"
unset npm_config_production npm_config_omit 2>/dev/null || true

# Compute dependency fingerprint so unchanged deploys reuse node_modules immediately
PKG_HASH="$(cat "$REPO_ROOT/package.json" "$REPO_ROOT/.npmrc" 2>/dev/null | cksum 2>/dev/null | tr -s ' ' '_' || true)"
PKG_STAMP_VAL="${PKG_HASH}_${NODE_VER_STR}"
PKG_STAMP_FILE="$REPO_ROOT/node_modules/.ketabgap-install.stamp"

if [ -n "$PKG_HASH" ] && [ -x "$REPO_ROOT/node_modules/.bin/vite" ] && [ -f "$PKG_STAMP_FILE" ] && [ "$(cat "$PKG_STAMP_FILE" 2>/dev/null || true)" = "$PKG_STAMP_VAL" ]; then
  log_msg "Dependencies unchanged ($PKG_STAMP_VAL); skipping npm install."
else
  log_msg "Installing dependencies (timeout 420s) in $REPO_ROOT"
  run_stream_with_timeout 420 env NODE_ENV=development npm install \
    --include=dev \
    --legacy-peer-deps \
    --no-audit \
    --no-fund \
    --no-progress \
    --no-package-lock \
    --prefer-offline \
    --fetch-timeout=20000 \
    --fetch-retries=2 \
    --fetch-retry-mintimeout=2000 \
    --fetch-retry-maxtimeout=8000 \
    --loglevel=info
  printf '%s\n' "$PKG_STAMP_VAL" > "$PKG_STAMP_FILE" 2>/dev/null || true
fi

CURRENT_STEP="vite-build"
log_msg "Running production Vite build (timeout 180s)"
rm -rf "$REPO_ROOT/dist"
if [ -x "$REPO_ROOT/node_modules/.bin/vite" ]; then
  run_stream_with_timeout 180 env NODE_ENV=production "$REPO_ROOT/node_modules/.bin/vite" build
else
  run_stream_with_timeout 180 env NODE_ENV=production npm run build
fi

CURRENT_STEP="verify-dist"
log_msg "Verifying dist/ artifacts"
test -f "$REPO_ROOT/dist/index.html"
test -f "$REPO_ROOT/dist/fonts/digi-hamishe-regular.woff2"
test -f "$REPO_ROOT/dist/fonts/digi-hamishe-bold.woff2"
test -f "$REPO_ROOT/dist/icon.svg"
test -f "$REPO_ROOT/dist/apple-touch-icon.png"
test -f "$REPO_ROOT/dist/.htaccess"
ls "$REPO_ROOT"/dist/assets/*.js >/dev/null 2>&1
if grep -q '/src/main.tsx' "$REPO_ROOT/dist/index.html"; then
  log_err "Built dist/index.html still references /src/main.tsx."
  exit 1
fi

CURRENT_STEP="deploy-to-public-html"
log_msg "Deploying $REPO_ROOT/dist/ to $DST_DIR/"
if [ "$SRC_DIR" = "$DST_DIR" ]; then
  run_stream_with_timeout 120 cp -Rp "$REPO_ROOT/dist/." "$DST_DIR/"
else
  if command -v rsync >/dev/null 2>&1; then
    run_stream_with_timeout 120 rsync -rlt --delete --no-o --no-g \
      --exclude=".well-known/" \
      --exclude="cgi-bin/" \
      --exclude=".ftpquota" \
      --exclude=".htpasswds/" \
      --exclude="error_log" \
      --exclude=".env*" \
      --exclude=".git*" \
      "$REPO_ROOT/dist/" "$DST_DIR/"
  else
    find "$DST_DIR" -mindepth 1 -maxdepth 1 \
      ! -name ".well-known" \
      ! -name "cgi-bin" \
      ! -name ".ftpquota" \
      ! -name ".htpasswds" \
      ! -name "error_log" \
      -exec rm -rf {} + </dev/null 2>/dev/null || true
    run_stream_with_timeout 120 cp -Rp "$REPO_ROOT/dist/." "$DST_DIR/"
  fi
  rm -rf "$DST_DIR"/.env* "$DST_DIR"/.git* 2>/dev/null || true
fi

CURRENT_STEP="verify-deployed-files"
test -f "$DST_DIR/index.html"
if grep -q '/src/main.tsx' "$DST_DIR/index.html"; then
  log_err "Deployed $DST_DIR/index.html still references /src/main.tsx."
  exit 1
fi
test -f "$DST_DIR/fonts/digi-hamishe-regular.woff2"
test -f "$DST_DIR/fonts/digi-hamishe-bold.woff2"
test -f "$DST_DIR/.htaccess"
ls "$DST_DIR"/assets/*.js >/dev/null 2>&1

CURRENT_STEP="set-permissions"
# Ensure web-readable permissions while pruning protected cPanel/system directories
find "$DST_DIR" -mindepth 1 \( -name ".well-known" -o -name "cgi-bin" -o -name ".htpasswds" -o -name ".git" -o -name "node_modules" \) -prune -o -type d -exec chmod 755 {} + </dev/null 2>/dev/null || true
find "$DST_DIR" -mindepth 1 \( -name ".well-known" -o -name "cgi-bin" -o -name ".htpasswds" -o -name ".git" -o -name "node_modules" \) -prune -o -type f ! -name ".ftpquota" ! -name "error_log" -exec chmod 644 {} + </dev/null 2>/dev/null || true

CURRENT_STEP="done"
log_msg "Deployment of dist/ to $DST_DIR completed successfully."
