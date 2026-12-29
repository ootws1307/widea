#!/usr/bin/env bash
# Installs the widea skills for the AI tools on this computer and connects them
# to your account:
#
#   curl -fsSL __WIDEA_SITE__/install | bash
#
# Run it again to add a tool or to connect again. It keeps a copy of itself in
# ~/.config/widea, which the skills run with --update to stay current.

[ -n "$BASH_VERSION" ] || { echo "Please run this with bash."; exit 1; }

SITE='__WIDEA_SITE__' # filled in by the site that serves this file
CONFIG="$HOME/.config/widea"
STATE="$CONFIG/installed" # "version …", then one "dir …" or "skill …" per line

bold=$'\033[1m' dim=$'\033[2m' plain=$'\033[0m'
[ -t 1 ] || bold='' dim='' plain=''

say() { printf '%s\n' "$*"; }
fail() { say "$*" >&2; exit 1; }
get() { curl -fsSL --connect-timeout 5 --max-time 30 "$SITE/$1"; }
recorded() { [ -f "$STATE" ] && sed -n "s/^$1 //p" "$STATE"; }
has_line() { printf '%s\n' "$1" | grep -qxF -- "$2"; }
short() { case "$1" in "$HOME"/*) printf '~%s' "${1#"$HOME"}" ;; *) printf '%s' "$1" ;; esac; }

# --- What the site offers -----------------------------------------------------

# Sets VERSION, FILES and SKILLS. The pattern keeps every path inside a folder
# of our own, whatever the answer contains.
read_manifest() {
  get skills/manifest > "$TMP/manifest" 2> /dev/null || return 1
  VERSION=$(sed -n 's/^version \([0-9a-f]\{8,\}\)$/\1/p' "$TMP/manifest")
  FILES=$(grep -E '^widea-[a-z0-9-]+(/[A-Za-z0-9_][A-Za-z0-9._-]*)+$' "$TMP/manifest")
  SKILLS=$(say "$FILES" | cut -d/ -f1 | sort -u)
  [ -n "$VERSION" ] && [ -n "$FILES" ]
}

download() {
  local file
  for file in $FILES; do
    mkdir -p "$TMP/new/$(dirname "$file")"
    get "skills/$file" > "$TMP/new/$file" 2> /dev/null || return 1
  done
  get install > "$TMP/install.sh" 2> /dev/null || return 1
  [ "$(tail -n 1 "$TMP/install.sh")" = 'main "$@"' ]
}

# --- Files on this computer ---------------------------------------------------

place() { # folder, skill
  local new="$1/.$2.new"
  mkdir -p "$1" && rm -rf "$new" && cp -R "$TMP/new/$2" "$new" &&
    rm -rf "${1:?}/$2" && mv "$new" "$1/$2"
} 2> /dev/null

# Brings a folder up to date and says what changed. Skills its owner deleted
# stay deleted; skills that are new on the site are added.
refresh() { # folder
  local dir=$1 known skill found=''
  known=$(recorded skill)
  for skill in $known; do [ -d "$dir/$skill" ] && found=1; done
  [ -n "$found" ] || return 0

  for skill in $known; do
    if [ -d "$dir/$skill" ] && ! has_line "$SKILLS" "$skill"; then
      rm -rf "${dir:?}/$skill" || return 1
      say "- removed, no longer offered: $skill"
    fi
  done
  for skill in $SKILLS; do
    if [ -d "$dir/$skill" ]; then
      diff -rq -x .DS_Store "$dir/$skill" "$TMP/new/$skill" > /dev/null && continue
      place "$dir" "$skill" || return 1
      say "- changed: $dir/$skill/SKILL.md"
    elif ! has_line "$known" "$skill"; then
      place "$dir" "$skill" || return 1
      say "- new: $dir/$skill/SKILL.md"
    fi
  done
}

record() { # folders, one per line
  mkdir -p "$CONFIG" && {
    say "version $VERSION"
    say "$1" | sed -n 's/^./dir &/p'
    say "$SKILLS" | sed 's/^/skill /'
  } > "$STATE.new" && mv "$STATE.new" "$STATE" &&
    cp "$TMP/install.sh" "$CONFIG/install.sh.new" &&
    mv "$CONFIG/install.sh.new" "$CONFIG/install.sh"
}

# --- Update, run by the skills ------------------------------------------------

update() {
  local dir dirs report
  [ -f "$STATE" ] || { say "The widea skills were not installed with $SITE/install, so they cannot update themselves."; return; }
  read_manifest || { say "$SITE did not answer, so there was no version check. Continue with the installed skills."; return; }
  [ "$VERSION" = "$(recorded version)" ] && { say "The widea skills are up to date."; return; }
  download || { say "The download from $SITE did not finish. Continue with the installed skills."; return; }

  dirs=$(recorded dir)
  report=$(
    while IFS= read -r dir; do
      refresh "$dir" || { say "$dir"; exit 1; }
    done <<< "$dirs"
  ) || fail "The widea skills need an update, but this folder cannot be written to: $(say "$report" | tail -n 1)
Run this with permission to write there: bash ~/.config/widea/install.sh --update"
  record "$dirs" || fail "The update could not be saved in $CONFIG."

  say "The widea skills were updated to version $VERSION."
  [ -z "$report" ] || say "$report"
}

# --- Choosing the tools -------------------------------------------------------

NAMES=() DIRS=() REAL=() ON=()

# Adds a tool. Tools that read the same folder, also through a link, share a row.
offer() { # name, skills folder, selected
  local real i
  real=$(cd "$2" 2> /dev/null && pwd -P) || real=$2
  for ((i = 0; i < ${#REAL[@]}; i++)); do
    [ "${REAL[i]}" = "$real" ] || continue
    has_line "${NAMES[i]//, /$'\n'}" "$1" || NAMES[i]="${NAMES[i]}, $1"
    return
  done
  NAMES+=("$1") DIRS+=("$2") REAL+=("$real") ON+=("$3")
}

# name | a folder that shows it is installed
SHARED_TOOLS="Codex|${CODEX_HOME:-$HOME/.codex}
Cursor|$HOME/.cursor
Gemini CLI|$HOME/.gemini
GitHub Copilot|$HOME/.copilot
OpenCode|$HOME/.config/opencode
Windsurf|$HOME/.codeium/windsurf
Amp|$HOME/.config/amp
Cline|$HOME/.cline
Roo Code|$HOME/.roo
Kilo Code|$HOME/.kilo
Droid|$HOME/.factory
Goose|$HOME/.config/goose
Crush|$HOME/.config/crush
Qwen Code|$HOME/.qwen
Junie|$HOME/.junie
Pi|$HOME/.pi
Augment|$HOME/.augment
OpenHands|$HOME/.openhands
Warp|$HOME/.warp"

# name | a folder that shows it is installed | where it reads skills
OTHER_TOOLS="Antigravity|$HOME/.gemini/antigravity|$HOME/.gemini/config/skills
Kiro|$HOME/.kiro|$HOME/.kiro/skills
Trae|$HOME/.trae|$HOME/.trae/skills
Continue|$HOME/.continue|$HOME/.continue/skills
CodeBuddy|$HOME/.codebuddy|$HOME/.codebuddy/skills
OpenClaw|$HOME/.openclaw|$HOME/.openclaw/skills
Hermes Agent|$HOME/.hermes|$HOME/.hermes/skills"

detect() {
  local name sign dir
  # Claude Code can have a folder per account.
  for dir in "$HOME/.claude" "$CLAUDE_CONFIG_DIR" "$HOME"/.claude-*; do
    case "$dir" in
      "$HOME"/.claude-*) sign="$dir/projects" ;;
      *) sign=$dir ;;
    esac
    [ -n "$dir" ] && [ -d "$sign" ] && offer "Claude Code" "$dir/skills" 1
  done
  while IFS='|' read -r name sign; do
    [ -d "$sign" ] && offer "$name" "$HOME/.agents/skills" 1
  done <<< "$SHARED_TOOLS"
  while IFS='|' read -r name sign dir; do
    [ -d "$sign" ] && offer "$name" "$dir" 1
  done <<< "$OTHER_TOOLS"

  # Always on the list, so that a tool this script does not know can be served.
  [ ${#DIRS[@]} -gt 0 ] || offer "Claude Code" "$HOME/.claude/skills" 0
  has_line "$(printf '%s\n' "${DIRS[@]}")" "$HOME/.agents/skills" ||
    offer "Codex, Cursor, Gemini CLI and most others" "$HOME/.agents/skills" 0
}

draw() { # row, current row, terminal width
  local mark='○' pointer=' ' name=${NAMES[$1]} path room
  [ "${ON[$1]}" = 1 ] && mark='●'
  [ "$1" = "$2" ] && pointer='›'
  path=$(short "${DIRS[$1]}")
  path=${path:0:$(($3 - 24))}
  room=$(($3 - ${#path} - 9))
  [ ${#name} -le "$room" ] || name="${name:0:$((room - 1))}…"
  printf '\r\033[K %s %s %s  %s%s%s\n' "$pointer" "$mark" "$name" "$dim" "$path" "$plain"
}

choose() {
  local count=${#DIRS[@]} at=0 key rest i width
  width=$(stty size <&3 2> /dev/null | cut -d' ' -f2)
  [ "${width:-0}" -ge 40 ] || width=80
  say "Which tools should get the skills?"
  say "${dim}Arrow keys move, space selects, enter installs.${plain}"
  say
  printf '\033[?25l'
  while :; do
    for ((i = 0; i < count; i++)); do draw "$i" "$at" "$width"; done
    IFS= read -rsn1 key <&3 || exit 1
    if [ "$key" = $'\033' ]; then
      rest=''
      IFS= read -rsn2 -t 1 rest <&3
      key="esc$rest"
    fi
    case "$key" in
      'esc[A' | escOA | k) at=$(((at + count - 1) % count)) ;;
      'esc[B' | escOB | j) at=$(((at + 1) % count)) ;;
      ' ') ON[at]=$((1 - ON[at])) ;;
      '') break ;;
    esac
    printf '\033[%dA' "$count"
  done
  printf '\033[?25h'
  say
}

# --- Connecting the account ---------------------------------------------------

# Prints the member's username. The token goes through standard input, where
# other users of this computer cannot see it.
username_of() { # token
  printf 'header = "Authorization: Bearer %s"\n' "$1" |
    curl -fsS --max-time 30 -K - "$SITE/api/v1/me" 2> /dev/null |
    sed -n 's/.*"username":"\([^"]*\)".*/\1/p'
}

saved_token() {
  [ -f "$CONFIG/env" ] || return
  (. "$CONFIG/env" && [ "$WIDEA_URL" = "$SITE" ] && printf '%s' "$WIDEA_TOKEN")
}

use_token() { # token
  local username
  [[ $1 =~ ^widea_[A-Za-z0-9]+$ ]] || return 1
  username=$(username_of "$1")
  [ -n "$username" ] || return 1
  (
    umask 077
    mkdir -p "$CONFIG" &&
      printf 'WIDEA_URL=%s\nWIDEA_TOKEN=%s\n' "$SITE" "$1" > "$CONFIG/env.new" &&
      mv "$CONFIG/env.new" "$CONFIG/env"
  ) || return 1
  say "Connected as ${bold}$username${plain}."
}

connect() { # one-time code from the Skills page, or nothing
  local token
  if [ -n "$1" ]; then
    token=$(curl -sS --max-time 30 -X POST "$SITE/api/v1/connect" \
      -H 'Content-Type: application/json' -d "{\"code\":\"$1\"}" 2> /dev/null |
      sed -n 's/.*"token":"\([A-Za-z0-9_]*\)".*/\1/p')
    use_token "$token" && return
    say "The code in this command has expired or was used before."
  fi
  use_token "$(saved_token)" && return

  if [ -n "$TERMINAL" ]; then
    say "To connect your account, create a token at $SITE/settings/tokens"
    for _ in 1 2 3; do
      printf 'Paste it here (it stays hidden), or press Enter to skip: '
      IFS= read -rs token <&3
      say
      [ -n "$token" ] || break
      use_token "${token//[[:space:]]/}" && return
      say "The site did not accept that token."
    done
  fi
  say "Not connected yet. Copy a new install command from $SITE/skills to connect."
  return 1
}

# --- Install ------------------------------------------------------------------

install() { # one-time code, or nothing
  local i dir selected='' dirs skill
  [ -z "$1" ] || [[ $1 =~ ^[0-9a-f]{32}$ ]] || fail "This command is not complete. Copy it again from $SITE/skills"
  say
  say "${bold}widea.space${plain}"
  say
  { read_manifest && download; } || fail "Could not download the skills from $SITE. Try again in a moment."

  if [ -t 1 ] && (: < /dev/tty) 2> /dev/null; then
    exec 3< /dev/tty
    TERMINAL=$(stty -g <&3)
  fi

  detect
  if [ -n "$TERMINAL" ]; then
    choose
  elif ! has_line "$(printf '%s\n' "${ON[@]}")" 1; then
    ON[${#ON[@]} - 1]=1 # nothing found and nobody to ask: the shared folder
  fi

  for ((i = 0; i < ${#DIRS[@]}; i++)); do
    [ "${ON[i]}" = 1 ] || continue
    for skill in $SKILLS; do
      place "${DIRS[i]}" "$skill" || fail "Could not write to ${DIRS[i]}"
    done
    selected="$selected${DIRS[i]}"$'\n'
  done
  [ -n "$selected" ] || fail "No tool was selected, so nothing was installed."

  # Folders from an earlier run stay installed, so they move to this version too.
  dirs=$(recorded dir)
  while IFS= read -r dir; do
    [ -z "$dir" ] || has_line "$selected" "$dir" || refresh "$dir" > /dev/null
  done <<< "$dirs"
  dirs=$(printf '%s%s\n' "$selected" "$dirs" | awk 'NF && !seen[$0]++')
  record "$dirs" || fail "Could not write to $CONFIG"

  say "Installed $(say "$SKILLS" | awk '{ printf "%s%s", (NR > 1 ? ", " : ""), $0 }'):"
  while IFS= read -r dir; do
    [ -z "$dir" ] || say "  $(short "$dir")"
  done <<< "$selected"
  say
  if connect "$1"; then
    say
    say "Open a new session in your AI tool and ask it, for example:"
    say "  Find me a less boring way to show this menu"
  fi
  say
}

# Also runs on Ctrl-C. Trapping that key itself would delay it to the next key.
clean_up() {
  rm -rf "$TMP"
  [ -z "$TERMINAL" ] || { stty "$TERMINAL" <&3; printf '\033[?25h'; }
}

main() {
  TERMINAL='' # the terminal's settings, when there is one to ask questions in
  TMP=$(mktemp -d) || exit 1
  trap clean_up EXIT
  if [ "$1" = --update ]; then update; else install "$1"; fi
}

main "$@"
