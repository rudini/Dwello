#!/usr/bin/env bash
# Installs Dwello on a Mac (#579). Paste into the Terminal app:
#   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/rudini/Dwello/main/install/macos.sh)"
# It installs Homebrew and Docker Desktop if they are missing, puts Dwello into ~/dwello, starts it and opens the browser
# at the setup. Run it again to update Dwello by hand; the data stays. From then on
# Dwello updates itself after the landlord confirms it in the browser (the service updater of compose.yaml, #1453). The steps by hand: docs/installation.md.
set -euo pipefail

# compose.yaml comes from the newest release with its SHA-256 (#1503); DWELLO_SOURCE names another folder with both files
source_url=${DWELLO_SOURCE:-https://github.com/rudini/Dwello/releases/latest/download}
dir="$HOME/dwello"
say() { printf '\n==> %s\n' "$*"; }
fail() { printf '\nDwello installation stopped: %s\nWhat to do: %s\nHelp: https://github.com/rudini/Dwello/blob/main/docs/installation.md\n' "$1" "$2" >&2; exit 1; }
trap 'fail "a step above failed (its message is above)." "fix what it names, then paste the line again; finished steps are skipped."' ERR

# #1503: what is downloaded here is run afterwards: only over https (plain http only for this machine, a test)
own='^http://(localhost|127\.0\.0\.1)(:[0-9]+)?(/|$)'
if [[ $source_url != https://* && ! $source_url =~ $own ]]; then
	fail "DWELLO_SOURCE is $source_url: Dwello is downloaded only over https." "unset DWELLO_SOURCE, or give an address starting with https://."
fi

# where Homebrew and Docker Desktop put their commands, also before a new Terminal window knows them
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.docker/bin:/Applications/Docker.app/Contents/Resources/bin:$PATH"

if ! docker info >/dev/null 2>&1; then
	if [ ! -d /Applications/Docker.app ]; then
		if ! command -v brew >/dev/null; then
			say "Installing Homebrew (brew.sh), which installs Docker Desktop. It asks for your Mac password and to press Return."
			/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
		fi
		say "Installing Docker Desktop with Homebrew. It may ask for your Mac password."
		brew install --cask docker-desktop
	fi
	say "Starting Docker Desktop. The first time, accept its terms in its window (no account needed; it may ask for your Mac password); this script waits."
	open -a Docker
	for _ in $(seq 300); do docker info >/dev/null 2>&1 && break; sleep 2; done
	docker info >/dev/null 2>&1 || fail "Docker Desktop does not run after 10 minutes." "open Docker Desktop, accept its terms and wait until it says «Engine running», then paste the line again."
fi

[ -d "$dir/.git" ] && fail "$dir is a Git clone of Dwello." "update it as docs/installation.md, «From a clone», says."
say "Downloading Dwello into $dir."
mkdir -p "$dir" && cd "$dir"
# into a temporary folder first: the compose.yaml that runs now stays until the new one is proven
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL -o "$tmp/compose.yaml" "$source_url/compose.yaml"
curl -fsSL -o "$tmp/compose.yaml.sha256" "$source_url/compose.yaml.sha256"
# it starts a container with the Docker socket: nothing runs unless the file is the one that was published
if ! (cd "$tmp" && shasum -a 256 -c compose.yaml.sha256) >/dev/null 2>&1; then
	fail "the checksum of compose.yaml does not match the published one." "paste the line again; if it stops again, do not use this download and report it at github.com/rudini/Dwello/issues."
fi
mv "$tmp/compose.yaml" compose.yaml

say "Starting Dwello. The first time this downloads about 4 GB and takes a few minutes."
docker compose pull --quiet
docker compose up -d
docker compose up -d --wait --wait-timeout 600 frontend

code=$(docker logs dwello-backend 2>&1 | sed -n 's/.*Einrichtungscode: \([A-Z0-9-]*\).*/\1/p' | tail -1)
say "Dwello runs at http://localhost:3000 and opens in the browser."
# only while the setup is still open: the log keeps an older code after the setup
[ "$(curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/setup)" != 200 ] || [ -z "$code" ] || say "Einrichtungscode for «Dwello einrichten»: $code"
open http://localhost:3000
