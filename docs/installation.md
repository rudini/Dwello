# Installing Dwello

For the person who sets up Dwello for a landlord. Afterwards the landlord works in the browser and needs no technical knowledge; updates and backups (section 5) stay with you. Plan for about an hour, most of it the download of the AI model, which Dwello starts by itself.

Two ways:

- **On a PC** (Windows, macOS, Linux): Dwello runs while the PC is on and is opened at `http://localhost:3000` on that PC. Sections 1 to 6.
- **On a home server, NAS or cloud server**: reachable from other devices; HTTPS is recommended. Sections 1 to 6, then section 7.

## One line per platform

Paste one line into a terminal (PowerShell on Windows, the Terminal app on a Mac). The script installs Docker if it is missing (Docker Desktop on Windows and macOS, with WSL2 and Homebrew if needed; Docker Engine from [get.docker.com](https://get.docker.com) on Linux), puts `compose.yaml` into the folder `dwello` in your home folder, starts Dwello, prints the Einrichtungscode and opens the browser at «Dwello einrichten» (section 5). Before a step asks for your password or administrator rights, it says what it does; when a step fails, it says what to do. Pasted again, it updates Dwello (section 5, «Update»); the data stays.

| Platform | Paste | Source |
|---|---|---|
| Windows 10, 11 | `irm https://raw.githubusercontent.com/rudini/Dwello/main/install/windows.ps1 \| iex` | [`install/windows.ps1`](../install/windows.ps1) |
| macOS | `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/rudini/Dwello/main/install/macos.sh)"` | [`install/macos.sh`](../install/macos.sh) |
| Linux | `bash -c "$(curl -fsSL https://raw.githubusercontent.com/rudini/Dwello/main/install/linux.sh)"` | [`install/linux.sh`](../install/linux.sh) |

- **Windows:** without WSL2 the script installs it and asks for a restart; paste the line again afterwards and it continues.
- **Windows and macOS:** Docker Desktop opens once; accept its terms (no account needed) and the script goes on.
- **Linux server:** Dwello accepts the setup and the sign-in only at the address in `PUBLIC_APP_URL`, which is `http://localhost:3000` by default. On a server you open from other devices, first create `~/dwello/.env` with the settings of section 7 (and of sections 3, 4 and 6 if you need them), then paste the line; it keeps the file. After a later change to `.env`, paste the line again.

The script does sections 1, 2 and 5 below; read on for what it does by hand.

## 1. What you need

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (on a Linux server: Docker Engine with Compose 2.23.1 or newer, which reads the keys script inside `compose.yaml`). Dwello comes as ready-made images for Intel and AMD processors (amd64) and ARM processors such as Apple silicon or a Raspberry Pi (arm64); no Git and no build (#578).
- 16 GB of memory for the local AI, which reads invoices on this machine. With less, use an external AI (section 6).
- Nothing to invent: Dwello makes its keys itself, and the landlord creates their Konto mit Passwort in the browser (section 5). Google sign-in is optional (section 3).
- About 10 GB of disk space (images, AI model, database).

## 2. Download

Make an empty folder `dwello` and download `compose.yaml` into it, the one file Dwello needs (in Windows PowerShell write `curl.exe` instead of `curl`):

```bash
mkdir dwello
cd dwello
curl -fsSLO https://github.com/rudini/Dwello/releases/latest/download/compose.yaml
curl -fsSLO https://github.com/rudini/Dwello/releases/latest/download/compose.yaml.sha256
sha256sum -c compose.yaml.sha256    # on a Mac: shasum -a 256 -c compose.yaml.sha256
```

The last line must say `compose.yaml: OK`; if it does not, do not start Dwello (#1503). It starts the newest version. To stay on one version, write it into `.env` (section 4), e.g. `DWELLO_VERSION=1.4.0`; the versions are listed under [Releases](https://github.com/rudini/Dwello/releases). A new version comes out on Monday morning, in a week with changes.

## 3. Optional: Google sign-in

The landlord signs in with e-mail address and password, set up in the browser (section 5). Further people get access under «Einstellungen» › «Benutzer»: Dwello shows an Einladungslink, with which they set their own password (#1527). Only if they want to sign in with their Google account as well, create a sign-in key at Google once:

1. Open the [Google Cloud Console](https://console.cloud.google.com/) with any Google account and create a project, e.g. «Dwello».
2. **Google Auth Platform** (formerly «OAuth consent screen»): app name «Dwello», a support e-mail, audience **External**. Set the publishing status to **In production**: in «Testing» only listed test users can sign in. Dwello asks only for e-mail and profile, which needs no verification by Google.
3. **Clients, Create client**: type **Web application**, authorized redirect URI `http://localhost:3000/auth/callback` (on a server: section 7).
4. Copy the **Client ID** and the **Client secret**.

## 4. Optional settings

On a PC Dwello needs no settings: on the first start it makes its keys itself (the key of the sessions, the database password and the key for stored secrets) and keeps them in the Docker volume `dwello_secrets`. Each key is readable only by the service that needs it (mode `400`; the frontend, the database and the update service each get a volume with their one key). A database that exists without a password file stops the start with a message: put its password into `.env` as `POSTGRES_PASSWORD` and run `docker compose up -d` again. An installation from before this keeps its own `compose.yaml` and the older, wider key volume until you download the new one (section 2) and run `docker compose up -d` (#1502). Only for Google, the operator details, e-mail to tenants (section 5) or an external AI (section 6), copy the example file and fill in what you need; Docker Compose reads it:

```bash
curl -fsSL -o .env https://raw.githubusercontent.com/rudini/Dwello/main/.env.example
```

| Setting | Value |
|---|---|
| `ALLOWED_EMAILS` | only with Google (section 3): the landlord's Google address; several separated by commas. With Google, Dwello does not start without it. A listed address signs in as Administrator the first time; further people are added under «Einstellungen» › «Benutzer» (#1527), and with Google their address must be in this list too. Google lets in only an address it reports as verified (#1686) |
| `OAUTH_GOOGLE_CLIENT_ID`, `OAUTH_GOOGLE_CLIENT_SECRET` | only with Google: from section 3 |
| `OAUTH_GOOGLE_REDIRECT_URI` | only with Google: `http://localhost:3000/auth/callback` |
| `COOKIE_SECURE` | keep `false` on a PC, because Dwello is opened over plain `http://localhost` there |

An installation from before #577 keeps the `JWT_SECRET` and `POSTGRES_PASSWORD` of its `.env`; leave them there.

Optional, shown in the terms of use and the privacy statement of the app (which are addressed to the landlord; informing the tenants stays the landlord's duty, Art. 19 DSG): `OPERATOR_NAME`, `OPERATOR_ADDRESS`, `OPERATOR_CONTACT` (who runs the installation and backs up its data), and `OPERATOR_SERVER_COUNTRY`, required when the server is outside Switzerland. When an IT service or hoster runs the server, it processes the tenants' data on the landlord's behalf: the landlord needs a data processing agreement with it (Art. 9 DSG). Keep `.env` private: it holds the keys.

## 5. Start

```bash
docker compose up -d
docker logs dwello-backend
```

The first start downloads the images (about 4 GB, most of it the local AI's runtime, without its model). Only the web app (port 3000) is reachable from outside the containers; the backend, the database and the AI stay inside Docker (#719).

The log of the backend shows the **Einrichtungscode** (setup code), e.g. `[setup] Einrichtungscode: K7QF-2MXD`. Open `http://localhost:3000`: Dwello shows «Dwello einrichten». The landlord enters the code, their e-mail address and a password twice (at least 8 characters, best a long one used nowhere else), chooses «Lokale KI auf diesem Server» or «Später entscheiden» (then no KI reads invoices and no model is downloaded until a KI is chosen under «Einstellungen» › «KI», section 6), and is then signed in. Only who knows the code can set Dwello up; a new code is made on each start until the account exists, and 5 wrong codes lock the setup for 15 minutes.

The AI model (about 6 GB) then downloads by itself; the overview shows how far it is, and until then invoices are entered by hand. If the download fails, Dwello tries again at the next start (`docker compose restart backend`).

- **Forgotten password or Sperre:** `docker exec -it dwello-backend bun run account` sets a new password; it also lifts the Sperre after 5 failed attempts and ends the sessions that were open.

- **Update:** once a day Dwello asks GitHub for the newest published version (the privacy statement names it; «Einstellungen» › «Updates» turns it off, then nothing goes out). While a newer one exists, a line at the top of every page offers «Aktualisieren» to the landlord after sign-in; once confirmed, the service `updater` (reachable only inside Docker; it reaches Docker only through the service `socket-proxy`, the one container with `/var/run/docker.sock`, which lets through containers and images and nothing else) pulls the images of frontend and backend and recreates those two containers. The proxy narrows what the update service can ask Docker; it does not make it harmless: whoever controls the update service can still start containers, so keep the machine and `compose.yaml` to yourself (#1499). An installation from before the proxy keeps its own `compose.yaml` and works as before until you download the new one (section 2) and run `docker compose up -d`. Before the updater pulls anything, the backend makes a backup; when that backup fails, no update starts and nothing changes: Dwello tells the landlord, and `docker logs dwello-backend` names the cause. The new backend backs up the database once more before it changes it; when that backup fails or a new container does not start, the previous containers run again, and `docker logs dwello-updater` names the cause. When the new version had already changed the database, the previous one does not start either: restore the backup from before the update («Wiederherstellung» below) and start Dwello again with `docker compose up -d`. PostgreSQL, the AI (Ollama) and Caddy stay on the versions `compose.yaml` pins; a new `compose.yaml` brings theirs. The update needs a set-up Sicherung.
  - **By hand,** and for the installations that do not update from the browser: `docker compose pull`, then `docker compose up -d`. The data stays in the Docker volumes. With `DWELLO_VERSION` in `.env` (a fixed version: Dwello offers no update), change it to the new version first; an installation from before #1453 downloads `compose.yaml` again before, since only the new one tells Dwello about the fixed version (Fachreview update-feature V-11).
  - **Installations from before #1453** have no `updater` yet: Dwello says that the person who set it up does this one update. Run the installer again (it downloads the new `compose.yaml`; the data stays), or download `compose.yaml` again and run `docker compose up -d`.
  - **From a clone** (`docker-compose.prod.yml`, the demo included) Dwello asks GitHub for nothing and offers no update: update with `git pull` as below.
- **Sicherung (backup):** at the first sign-in Dwello shows «Sicherung einrichten»: the landlord prints the Notfallblatt (emergency sheet) with the Wiederherstellungscode (recovery code) and types the code again. From then on Dwello backs up the whole database (uploaded invoices and PDFs included) and the keys every day at 03:00 Swiss time, at start when the last backup is older than a day, before every update from the browser, and again before an update changes the database. The files go to the folder `backups` next to `compose.yaml` (mode `750`, owned by the backend's user 1000: copy it as root or as that user), encrypted with the code: without it nobody can read them, so a cloud folder is fine. Dwello keeps the newest backup from each of the last 7 days and one per month for 12 months and deletes older ones. **Copy the folder to another device every day**, as a mirror (e.g. a daily `rsync -a --delete --max-delete=5 backups/ <target>/`), so the copy also drops the backups Dwello deletes (at most two a day, two more on a day with an update) but stops when many files are gone at once (an emptied folder, an empty disk) (the privacy statement promises at most 12 months); a backup on the same disk does not survive a broken disk. When no backup succeeded for more than a day, the overview tells the landlord, `/health` of the backend reports `"backup": "stale"`, and the log (`docker logs dwello-backend`) names the cause. When the backup before an update fails, no update starts and nothing changes: Dwello tells the landlord, and the log names the cause.
- **Wiederherstellung (restore):** it replaces all data and the keys of the installation with a backup, then applies the updates the backup does not have yet. Stop Dwello, restore with the code from the Notfallblatt, start it again:

  ```bash
  docker compose stop frontend backend
  docker compose run --rm restore /backups/dwello-2026-10-28T02-00-00Z.backup
  docker compose up -d
  ```

  Restore with the Notfallblatt of the backup: one made before a new Wiederherstellungscode opens with the older sheet. After the restore the newest code stays in force, so the following backups open with the landlord's newest Notfallblatt. Restore refuses a backup that this installation did not make (its signature does not match). It checks and reads a private copy of the file, so it briefly needs free disk for one more copy of the backup, besides the space of the restored data. A backup made with a Wiederherstellungscode confirmed before the signature came (#1373) carries none: restore warns and goes on only when you type `WIEDERHERSTELLEN`, so do that only for a file from your own backup folder; set a new Wiederherstellungscode to have signed backups from then on. If the restore stops halfway (a wrong file, a full disk), the database may be empty: run it again with an intact backup. Tell the landlord the date of the backup you restored: what they entered, deleted or anonymised after it has to be done again (privacy statement, «Aufbewahrung»). On a new machine, copy the backup into its folder `backups` first and run `docker compose up -d` once, then restore as above; the database password stays the one of the new machine.
- **Installations from before #718** had no automatic backup: keep a manual copy from before the update (`docker exec dwello-postgres pg_dump -U dwello -f /tmp/dwello-backup.sql dwello`, then `docker cp dwello-postgres:/tmp/dwello-backup.sql .` and `docker cp dwello-postgres:/run/dwello dwello-keys`) until the first automatic backup is in `backups`.
- **E-mail to tenants:** `.env.example` sets `MAIL_TRANSPORT=smtp` with placeholder values. Fill in `MAIL_FROM` and `SMTP_*` from the landlord's mail provider (or set `MAIL_TRANSPORT=resend` and `RESEND_API_KEY`), and for SMTP also `MAIL_PROVIDER_NAME` and `MAIL_PROVIDER_COUNTRY`, which the privacy statement names (required when the mail server is outside Switzerland). Or remove the `MAIL_TRANSPORT` line: Dwello then sends no e-mail, and the landlord sends the PDFs or prints the letters.

If the page «KI» says that the local KI does not answer, start it again (Docker Desktop shows the container `dwello-ollama`, or in a terminal):

```bash
docker compose up -d ollama
```

### From a clone (installations before #578)

An installation from `git clone` keeps working with `git pull` and `docker compose -f docker-compose.prod.yml up -d --build`. To move to the ready-made images, in the folder of the clone (it holds `.env`, `backups` and, after `git pull`, `compose.yaml`):

```bash
git pull
docker compose -f docker-compose.prod.yml down
docker compose pull
docker compose up -d
```

The data stays: `compose.yaml` uses the volumes of a clone in a folder named `Dwello` (project name `dwello`). If the folder has another name, put `COMPOSE_PROJECT_NAME=<that name in lower case>` into `.env` first, or copy `.env` and `backups` and start from section 2.

## 6. Without 16 GB of memory: an external AI

Any OpenAI-compatible service that reads images works. Open Dwello, go to «Einstellungen» › «KI», choose «KI eines Anbieters» and fill in the address, the API key, a model that reads images, the name of the provider and the country where it processes the data. «Verbindung prüfen» says whether the key is accepted and the model reads invoice images. Before saving, Dwello asks you to confirm the three data protection points (data processing agreement, country, retention; also in the README, «External LLM provider»). The next invoice uses the provider, without a restart, and the privacy statement names it. Dwello then downloads no model.

The API key is stored encrypted with the key for stored secrets (`ENCRYPTION_KEY`, which Dwello makes on the first start; back it up, section 5); it is never shown again.

To fix the KI for the installation instead, as on a demo, the operator adds to `.env` (the page «KI» then shows these values and cannot change them):

```bash
LLM_BASE_URL=https://api.example.com/v1
LLM_API_KEY=...
LLM_MODEL=<a model that reads images>
LLM_PROVIDER=<name of the provider>
LLM_PROVIDER_COUNTRY=<country where the data is processed>
```

## 7. On a server, reachable from other devices

Over plain `http` the password and every page cross the network unencrypted, and the sign-in page says so: give Dwello a domain (e.g. `dwello.example.ch`) with HTTPS, or reach it only through a VPN. Google sign-in accepts plain `http` only for `localhost`, so with Google HTTPS is required:

1. Point the domain to the server (DNS record of type A) and let ports 80 and 443 reach it.
2. HTTPS comes with `compose.yaml`: Caddy, which gets and renews the certificate itself (#722). Add to `.env`:

   ```bash
   COMPOSE_PROFILES=https
   DWELLO_DOMAIN=dwello.example.ch
   ```

   `docker compose up -d` then starts Caddy as well, on ports 80 and 443. Set both lines together: without `DWELLO_DOMAIN`, Caddy does not start and `docker logs dwello-caddy` names the error. A reverse proxy of your own instead (leave out both lines and forward the domain to `localhost:3000`) must let requests of at least 11 MB through, or uploads of documents fail (nginx refuses more than 1 MB by default: `client_max_body_size 11m;`). Caddy sets no limit.

3. In `.env`, instead of the PC values:

   ```bash
   PUBLIC_APP_URL=https://dwello.example.ch
   OAUTH_GOOGLE_REDIRECT_URI=https://dwello.example.ch/auth/callback   # only with Google
   COOKIE_DOMAIN=dwello.example.ch
   CORS_ORIGIN=https://dwello.example.ch
   ```

   and remove `COOKIE_SECURE=false`.
4. With Google (section 3): add `https://dwello.example.ch/auth/callback` as redirect URI.
5. Besides Caddy, `compose.yaml` publishes only the web app (3000), by default on this machine only (`127.0.0.1`), so behind Caddy nobody reaches it over plain `http`. A reverse proxy of your own on the same machine reaches it there as well. Still block every port but 22, 80 and 443 in the firewall of your provider or router: Docker's published ports bypass `ufw`.

Without HTTPS, only inside your home network (not recommended: the password and every page cross the network unencrypted, and the sign-in page says so), skip Caddy and set in `.env` the address the other devices open, e.g. `homeserver.local`:

```bash
PUBLIC_APP_URL=http://homeserver.local:3000
COOKIE_DOMAIN=homeserver.local
CORS_ORIGIN=http://homeserver.local:3000
```

and keep `COOKIE_SECURE=false`. Add `DWELLO_BIND=0.0.0.0` so the other devices reach port 3000: by default it answers on this machine only (#1501). Dwello accepts the sign-in only at the address in `PUBLIC_APP_URL`.

For a home server that should stay out of the internet, a Caddy you install yourself (with the module of your DNS provider; the one in `compose.yaml` has none) can get the certificate through the DNS of the domain instead (see the Caddy documentation, «DNS challenge»); access from outside then goes through a VPN such as Tailscale.

## 8. Security

### End every session at once

After a lost or stolen device, or when someone should no longer use Dwello, end every sign-in at once: give the installation a new session key. Everyone, the landlord included, then signs in again.

```bash
openssl rand -hex 32   # a new key
```

In `.env`, set `JWT_SECRET=` to that key (replace the line if there is one), then:

```bash
docker compose up -d --force-recreate
```

A new session key does not end the access of AI programs: revoke their keys under «Einstellungen» › «Zugangsschlüssel für KI-Programme» (#817).

Usually it is enough to deactivate the person under «Einstellungen» › «Benutzer» (an Administrator, #1527): their sessions end at their next step in Dwello, and they can no longer sign in. Removing an address from `ALLOWED_EMAILS` (then `docker compose up -d`, so the web app reads the new list) also ends its access without a new key: only the web app reaches the backend, and it checks the list on every request (#747).

### Failed sign-ins and errors

Dwello locks an account for 15 minutes after 5 wrong passwords, except in a browser that signed in with the right password before (its own 5 count for it alone); wrong setup codes are answered one after another, one a second; it limits nothing else (ADR 0004). An operator who wants more can let the reverse proxy throttle requests (Caddy: the `rate_limit` plugin, which needs a custom Caddy build). Errors are written only to the log of each container, nowhere else:

```bash
docker logs dwello-backend
docker logs dwello-frontend
```

### Installations from before #577: the database password

A database first started before #577 may still use the old default password `dwello`. Check it:

```bash
docker compose exec backend cat /run/dwello/db_password; echo
```

If it prints `dwello`, give the database a new password and keep it in `.env`:

```bash
new=$(openssl rand -hex 24); echo "$new"   # the new password
docker compose exec postgres psql -U dwello -d dwello -c "ALTER USER dwello PASSWORD '$new'"
```

In `.env`, set `POSTGRES_PASSWORD=` to that password (replace the line if there is one), then:

```bash
docker compose up -d --force-recreate
```
