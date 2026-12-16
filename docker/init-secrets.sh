#!/bin/sh
# The keys of an installation (#577), before Dwello starts: made once into the volume, kept on every later start.
# A value the operator set in .env wins (older installations); a database without a known password stops the start (#1502).
# Usage: init-secrets.sh <key directory> <the database's data directory> [<backups> [<frontend> <postgres> <updater>]]
# The key directory belongs to the backend (1000), mode 400; the frontend, postgres and updater each get a directory
# with only the key they read, owned by their user (#1502).
set -eu
dir=$1
pgdata=$2
mkdir -p "$dir"

random() { tr -dc 'A-Za-z0-9' < /dev/urandom | head -c 48; }

# a key is readable by its reader only; only this script writes it. Outside the container (the tests) nobody may hand
# a file over, so the owner stays the caller's
own() { { chown "$2" "$1" 2>/dev/null || true; } && chmod 400 "$1"; }
keep() {
	rm -f "$dir/$1"
	printf '%s' "$2" > "$dir/$1"
	own "$dir/$1" 1000:1000
}
# copy one key into the volume of a service, owned by that service's user, replacing the old copy
give() {
	[ -n "$2" ] || return 0
	mkdir -p "$2" && rm -f "$2"/*
	cp "$dir/$1" "$2/$1"
	own "$2/$1" "$3"
}

if [ -n "${JWT_SECRET:-}" ]; then keep jwt_secret "$JWT_SECRET"
elif [ ! -s "$dir/jwt_secret" ]; then keep jwt_secret "$(random)"; fi

if [ -n "${POSTGRES_PASSWORD:-}" ]; then keep db_password "$POSTGRES_PASSWORD"
elif [ ! -s "$dir/db_password" ]; then
	if [ -f "$pgdata/PG_VERSION" ]; then
		echo "init-secrets: the database exists but has no password file. Set POSTGRES_PASSWORD in .env to its password and start again." >&2
		exit 1
	fi
	keep db_password "$(random)"
fi

# stored secrets such as the KI's API key (#580) are encrypted with it; it belongs in the backup
if [ ! -s "$dir/encryption_key" ]; then keep encryption_key "$(random)"; fi

# keys made by an older version were readable by everyone (444)
for name in jwt_secret db_password encryption_key; do own "$dir/$name" 1000:1000; done

# The folder of the Sicherung (#718), next to docker-compose.prod.yml: the backend writes it as the image's user bun (1000);
# only root may hand it over, so outside the container (the tests) the folder stays the caller's
if [ -n "${3:-}" ]; then mkdir -p "$3" && { chown 1000:1000 "$3" 2>/dev/null || true; } && chmod 750 "$3"; fi

# frontend sveltekit (1001), postgres (70), updater (root)
give jwt_secret "${4:-}" 1001:1001
give db_password "${5:-}" 70:70
give encryption_key "${6:-}" 0:0
