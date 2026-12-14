#!/bin/sh
set -e

SCRIPT_PATH="$0"
if command -v readlink >/dev/null 2>&1; then
  RESOLVED_PATH="$(readlink -f "$SCRIPT_PATH" 2>/dev/null || true)"
  if [ -n "$RESOLVED_PATH" ]; then
    SCRIPT_PATH="$RESOLVED_PATH"
  fi
fi

SCRIPT_DIR="$(cd "$(dirname "$SCRIPT_PATH")" && pwd -P)"
REPO_ROOT="$(cd "$SCRIPT_DIR/.." && pwd -P)"
if [ ! -f "$REPO_ROOT/package.json" ] && command -v git >/dev/null 2>&1; then
  GIT_ROOT="$(git -C "$SCRIPT_DIR" rev-parse --show-toplevel 2>/dev/null || true)"
  if [ -n "$GIT_ROOT" ] && [ -f "$GIT_ROOT/package.json" ]; then
    REPO_ROOT="$(cd "$GIT_ROOT" && pwd -P)"
  fi
fi
cd "$REPO_ROOT"

if [ -z "${HOME:-}" ]; then
  HOME="$(cd ~ 2>/dev/null && pwd -P || true)"
  export HOME
fi

DEPLOYPATH="${DEPLOYPATH:-$HOME/public_html}"
mkdir -p "$DEPLOYPATH"

# Load shell profiles safely (disable set -e during profile/bashrc sourcing; avoid set -u for /etc/bashrc PS1 checks)
set +e
if [ -n "${HOME:-}" ] && [ -f "$HOME/.profile" ]; then
  . "$HOME/.profile" >/dev/null 2>&1 || true
fi
if [ -n "${HOME:-}" ] && [ -f "$HOME/.bashrc" ]; then
  . "$HOME/.bashrc" >/dev/null 2>&1 || true
fi
set -e

# Re-assert repository root in case .profile/.bashrc changed working directory
cd "$REPO_ROOT"

# Collect candidate Node.js / npm bin directories and pick the highest Node version
BEST_BIN=""
BEST_VER_NUM=0

check_candidate_dir() {
  cand="$1"
  if [ -x "$cand/npm" ] && [ -x "$cand/node" ]; then
    ver="$("$cand/node" -p "process.versions.node" 2>/dev/null || true)"
    case "$ver" in
      [0-9]*.[0-9]*.[0-9]*)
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

# Check standard cPanel / CloudLinux / nvm / volta / fnm / local paths
for d in \
  /opt/cpanel/ea-nodejs*/bin \
  /opt/alt/alt-nodejs*/root/usr/bin \
  /opt/alt/alt-nodejs*/root/usr/local/bin \
  "$HOME"/nodevenv/*/bin \
  "$HOME"/nodevenv/*/*/bin \
  "$HOME"/nodevenv/*/*/*/bin \
  "$HOME"/.nvm/versions/node/*/bin \
  /usr/local/nvm/versions/node/*/bin \
  "$HOME"/.fnm/node-versions/*/installation/bin \
  "$HOME"/.volta/bin \
  "$HOME"/.local/bin \
  "$HOME"/bin \
  /usr/local/bin \
  /usr/bin; do
  check_candidate_dir "$d"
done

if [ -n "$BEST_BIN" ]; then
  export PATH="$BEST_BIN:$PATH"
fi

if ! command -v npm >/dev/null 2>&1 || ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js / npm was not found on this server. Enable Node.js (v20.19+ or v22.12+) in cPanel." >&2
  exit 1
fi

echo "Using Node $(node -v) and npm $(npm -v) from $(command -v node)"
if [ "$BEST_VER_NUM" -lt 20019000 ]; then
  echo "Error: Vite 8 requires Node.js >= 20.19.0 or >= 22.12.0, but found $(node -v)." >&2
  exit 1
fi

SRC_DIR="$REPO_ROOT"
DST_DIR="$(cd "$DEPLOYPATH" && pwd -P)"

# If repository was cloned directly inside public_html, ensure source index.html is intact before vite build
if [ "$SRC_DIR" = "$DST_DIR" ] && command -v git >/dev/null 2>&1; then
  git -C "$REPO_ROOT" checkout -- index.html 2>/dev/null || true
fi

# Install dependencies and build production bundle from repository root
cd "$REPO_ROOT"
NODE_ENV=development npm install --legacy-peer-deps --no-audit --no-fund --no-package-lock
rm -rf "$REPO_ROOT/dist"
NODE_ENV=production npm run build

# Verify required production outputs
test -f "$REPO_ROOT/dist/index.html"
test -f "$REPO_ROOT/dist/fonts/digi-hamishe-regular.woff2"
test -f "$REPO_ROOT/dist/fonts/digi-hamishe-bold.woff2"
test -f "$REPO_ROOT/dist/icon.svg"
test -f "$REPO_ROOT/dist/apple-touch-icon.png"
test -f "$REPO_ROOT/dist/.htaccess"
ls "$REPO_ROOT"/dist/assets/*.js >/dev/null 2>&1

# Deploy contents of dist/ to DEPLOYPATH (public_html)
if [ "$SRC_DIR" = "$DST_DIR" ]; then
  cp -Rp "$REPO_ROOT/dist/." "$DEPLOYPATH/"
else
  if command -v rsync >/dev/null 2>&1; then
    rsync -rlt --delete --no-o --no-g \
      --exclude=".well-known/" \
      --exclude="cgi-bin/" \
      --exclude=".env*" \
      --exclude=".git*" \
      "$REPO_ROOT/dist/" "$DEPLOYPATH/"
  else
    find "$DEPLOYPATH" -mindepth 1 -maxdepth 1 ! -name ".well-known" ! -name "cgi-bin" -exec rm -rf {} +
    cp -Rp "$REPO_ROOT/dist/." "$DEPLOYPATH/"
  fi
  rm -rf "$DEPLOYPATH"/.env* "$DEPLOYPATH"/.git*
fi

# Ensure web-readable permissions without breaking .git or node_modules/.bin if repo shares public_html
find "$DEPLOYPATH" -mindepth 1 -type d ! -path "$DEPLOYPATH/.well-known*" ! -path "$DEPLOYPATH/cgi-bin*" ! -path "$DEPLOYPATH/.git*" ! -path "$DEPLOYPATH/node_modules*" -exec chmod 755 {} +
find "$DEPLOYPATH" -mindepth 1 -type f ! -path "$DEPLOYPATH/.well-known/*" ! -path "$DEPLOYPATH/cgi-bin/*" ! -path "$DEPLOYPATH/.git/*" ! -path "$DEPLOYPATH/node_modules/*" -exec chmod 644 {} +

echo "Deployment of dist/ to $DEPLOYPATH completed successfully."
