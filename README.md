<div align="center">

# 🍮 Pudding Resume

Build your resume online with live previews, customizable layouts, and AI writing tools. Import and export in multiple formats.

<p><strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a></p>

</div>

## 📖 Overview

With Pudding Resume, you can import an existing resume or start from scratch in your browser. Try different templates, adjust the styling, and use AI to refine your wording while you preview changes. Save your work locally or sync it to your account, then share a link so others can view your resume.

The React frontend and Go backend run as separate services.

## 🖼️ Preview

### Desktop editor

![Edit your resume on the left, preview it in the center, and adjust the layout on the right](./docs/preview/editor.jpg)

### Templates and resume management

| Browse templates | My resumes |
| :---: | :---: |
| ![Filter templates by role or career stage](./docs/preview/templates.jpg) | ![Create, import, and manage resumes](./docs/preview/resumes.jpg) |

### Settings and export

| Editor preferences | Export formats |
| :---: | :---: |
| ![Set the autosave interval, appearance, and language](./docs/preview/settings.jpg) | ![Export as PDF, PNG, Word, Markdown, or JSON](./docs/preview/export.jpg) |

### Home and mascot

| Home page | Pudding mascot |
| :---: | :---: |
| ![Start a resume or browse templates from the home page](./docs/preview/home.jpg) | ![Pudding holding an envelope surrounded by stickers](./docs/preview/mascot.jpg) |

### Mobile editor

<p align="center">
  <img src="./docs/preview/mobile.jpg" width="540" alt="Mobile resume preview on the left and personal information editor on the right">
</p>

## 🛠️ Tech Stack

| Layer | Technologies |
|-------|--------------|
| Frontend | React 18, TypeScript, Vite 5 |
| Styling | Tailwind CSS 3 |
| Routing and internationalization | React Router 7, i18next |
| Document import | pdfjs-dist, mammoth (DOCX) |
| Backend | Go 1.26, Gin |
| Database | GORM, PostgreSQL or MySQL |
| Caching and email delivery | Redis, SMTP |
| Authentication | JWT, bcrypt |
| PDF / PNG export | Chromedp, Chrome / Chromium |
| Word export | High fidelity uses the PDF renderer and embeds a high-resolution image of each page in DOCX. Editable generates native text and tables in the browser. Fonts, decorations and pagination may vary. |

## 📂 Project Structure

```text
.
├── frontend/                         # React + TypeScript frontend
│   ├── src/
│   │   ├── api/                      # API clients
│   │   ├── components/               # UI components
│   │   ├── features/resume/          # Resume state and edit history
│   │   ├── locales/                  # Chinese and English translations
│   │   ├── pages/                    # Home, resumes, templates, profile, and admin
│   │   ├── registry/layouts/         # Resume layout registry
│   │   └── utils/                    # Shared utilities
│   ├── package.json
│   └── vite.config.ts
├── backend/                          # Go + Gin backend
│   ├── config/                       # Environment variables and service configuration
│   ├── database/                     # Database initialization, migrations, and seed data
│   ├── handlers/                     # HTTP API handlers
│   ├── mailer/                       # SMTP email delivery
│   ├── middleware/                   # Authentication, rate limiting, and request logging
│   ├── models/                       # Data models
│   ├── services/                     # Email queues, exports, and logging
│   ├── .env.example                  # Backend environment template
│   └── main.go                       # Service entry point
├── .github/workflows/                # CI workflows
├── LICENSE
├── README.md                         # English documentation (default)
└── README.zh-CN.md                   # Chinese documentation
```

## 🐳 Docker Compose deployment

Use Docker with Linux containers and Docker Compose 2.24.7 or later. On Windows, select Linux containers in Docker Desktop. For the first deployment, copy the configuration and generate two independent secrets at the repository root.

```bash
cp .env.docker.example .env
openssl rand -hex 32
openssl rand -hex 32
```

Save the first value as `DB_PASSWORD` and the second as `JWT_SECRET` in the root `.env` file, then start the stack.

```bash
docker compose up -d --build --wait
docker compose ps
curl http://localhost:8080/api/health
```

Open [http://localhost:8080](http://localhost:8080). The example uses local HTTP. Only Nginx publishes a host port, bound to `127.0.0.1`. Change `WEB_PORT` to use a different port. Keep the root `.env` private and reuse it for updates. The build excludes `backend/.env` and `frontend/.env*`.

| Service | Image and role |
|---------|----------------|
| `frontend` | Node.js 24 and pnpm build the app. Nginx 1.30 Alpine serves the SPA and proxies same-origin `/api/` requests, including AI streams and export progress. |
| `backend` | Go 1.26 builds the Gin API. Debian 13 Slim provides Chromium, CJK fonts and time zone data through apt. Chromedp uses `/usr/bin/chromium` to open temporary pages inside the same container. The host needs no browser or graphical desktop. |
| `database` | PostgreSQL 18 matches the backend's default driver. The official image creates the database on an empty volume. The API migrates and seeds it on startup. |

> **Upgrade warning** PostgreSQL 18 mounts a new volume, `postgres_data_v18`, at `/var/lib/postgresql`. Switching images does not migrate PostgreSQL 17 data from `postgres_data`. Back up the old database first, then restore and verify the data on the new volume before starting the backend.

Named volumes preserve PostgreSQL data (`postgres_data_v18`), avatars (`uploads`) and cached fonts (`fonts`). Exports download missing WOFF2 files from the runtime font CDN on first use. The administrator can change this address from the `Font CDN` page without rebuilding the frontend. `VITE_FONT_BASE_URL` and `FONT_CDN_BASE_URL` provide the initial fallback value. For offline use, leave the address empty and prepopulate the fonts volume with the required files.

### Optional services

- To **use an existing PostgreSQL or MySQL 8 database**, back it up and grant the application permission to run migrations. Set `DB_DRIVER`, `DB_HOST` (reachable from the container), `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and the appropriate TLS options in `.env`. The external database configuration removes the bundled database and its startup dependency.
- To **enable email verification**, configure SMTP and generate separate random values for `REDIS_PASSWORD` and `EMAIL_CODE_SECRET` in `.env`. The email configuration enables verification and starts Redis 7 with password authentication and AOF persistence.

```bash
# Use an external database
docker compose -f compose.yaml -f compose.external-db.yaml up -d --build --wait

# Enable email verification with the bundled PostgreSQL database
docker compose -f compose.yaml -f compose.email.yaml up -d --build --wait
```

To combine both options, pass all three files with `-f` before `up`. Keep the same file list for subsequent updates and shutdowns. If switching from the bundled database, shut down the previous stack with its original configuration and migrate your data separately.

### Production and maintenance

- **Terminate HTTPS** at a reverse proxy on the host. Forward to `127.0.0.1:8080`, preserve the original Host header and disable buffering for streams. Set `APP_ENV=production`, `COOKIE_SECURE=true` and `ALLOWED_ORIGINS=https://resume.example.com` in `.env`, substituting your actual public origin.
- **Restrict export access and concurrency** at the edge and isolate rendering from sensitive networks before public deployment. Guest exports accept HTML and Chromium runs with `--no-sandbox`. The backend runs as a non-root user with a read-only root filesystem and a temporary in-memory directory.
- **Check logs** with `docker compose logs -f backend`. Back up the database and uploads before upgrades. Periodically run `docker compose build --pull --no-cache` followed by `docker compose up -d --wait` to refresh browser and OS packages. Rotate existing database passwords in the database as well as in `.env`.
- **Stop the stack** with `docker compose down` to preserve volumes. Adding `-v` deletes them.

## 🚀 Local Development

### Requirements

| Dependency | Version / Notes |
|------------|-----------------|
| Go | 1.26 or later |
| Node.js | 22.13 or later |
| pnpm | 10+ (`frontend/package.json` pins 11.17.0) |
| Database (choose one) | PostgreSQL 14+ or MySQL 8.0+ |
| Redis | 6+ when email verification is enabled, Redis 7 recommended |
| Chrome / Chromium | Required for PDF, PNG and high-fidelity Word export. Editable Word export runs in the client. |

### 1. Clone the Repository

```bash
git clone https://github.com/puddix/pudding-resume.git
cd pudding-resume
```

### 2. Set Up the Database and Optional Redis

Run the SQL statement for your database. In the next step, set `DB_DRIVER` in `backend/.env` to `postgres` or `mysql`.

```sql
-- Create the backend database in PostgreSQL
CREATE DATABASE pudding_resume;

-- Or create it in MySQL 8.0
CREATE DATABASE pudding_resume
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

If you plan to enable email verification, start Redis locally with Docker or point `REDIS_ADDR` to an existing instance. Otherwise, skip this step.

```bash
docker run --name pudding-resume-redis \
  -p 6379:6379 \
  -d redis:7-alpine

# Check the Redis connection
docker exec pudding-resume-redis redis-cli ping
# Expect PONG
```

### 3. Start the Backend

```bash
cd backend

# Download Go dependencies
go mod tidy

# Copy and edit the environment configuration
cp .env.example .env
# Set the database credentials and JWT secret in .env.
# Configure Redis and SMTP if you enable email verification.

# Start in development mode with automatic schema migration and seed data
go run main.go
```

The backend runs at `http://localhost:8080` by default.

When `REGISTRATION_EMAIL_CODE_ENABLED=true`, the backend checks the Redis connection during startup and exits if the connection fails. Set this option to `false` to run without email verification.

### 4. Start the Frontend

Open another terminal at the repository root.

```bash
cd frontend

# Install dependencies
corepack enable
pnpm install

# Start the development server
pnpm dev
```

The frontend runs at `http://localhost:5173`. Vite proxies API requests to the backend at `localhost:8080`.

## 🌐 Install Chromium

The Docker image includes Chromium. For a manual installation, use apt on Debian or Snap on Ubuntu.

```bash
# Debian
sudo apt update
sudo apt install -y chromium fonts-noto-cjk
chromium --version

# Ubuntu
sudo snap install chromium
chromium --version
```

**CentOS / RHEL / Rocky Linux**

```bash
# Install Chromium
sudo dnf install -y epel-release
sudo dnf install -y chromium

# Check the installed browser version
chromium-browser --version
chromium --version
```

## ⚙️ Environment Variables

### Backend (`backend/.env`)

| Variable | Description | Default / Example |
|----------|-------------|-------------------|
| `APP_ENV` | Runtime environment. Set to `production` for deployment | `development` |
| `SERVER_PORT` | Backend port | `8080` |
| `COOKIE_SECURE` | Send the refresh token cookie only over HTTPS | `false` in development, `true` in production |
| `LOG_LEVEL` | Minimum JSON log level, `debug`, `info`, `warn`, or `error` | `info` |
| `LOG_BUFFER_SIZE` | Number of recent logs available in the admin dashboard for the current process | `2000` |
| `DB_DRIVER` | Database driver, `postgres` or `mysql` | `postgres` |
| `DB_HOST` | Database host | `localhost` |
| `DB_PORT` | Database port | PostgreSQL `5432`, MySQL `3306` |
| `DB_USER` | Database username | PostgreSQL `postgres`, MySQL `root` |
| `DB_PASSWORD` | Database password | **Required in production** |
| `DB_NAME` | Database name | `pudding_resume` |
| `DB_SSLMODE` | PostgreSQL SSL mode | `disable` |
| `DB_CHARSET` | MySQL character set | `utf8mb4` |
| `DB_TLS` | MySQL TLS setting, such as `false`, `true`, or `skip-verify` | `false` |
| `DB_TIMEZONE` | IANA database time zone | `Asia/Shanghai` |
| `JWT_SECRET` | JWT signing secret | **Use a strong random value in production** |
| `JWT_EXPIRATION` | Access token lifetime | `1h` |
| `JWT_REFRESH_EXPIRATION` | Refresh token lifetime | `168h` |
| `REGISTRATION_EMAIL_CODE_ENABLED` | Enable registration email verification. Requires valid Redis and SMTP configuration | `false` |
| `REDIS_ADDR` | Redis address in `host:port` format | `localhost:6379` |
| `REDIS_USERNAME` | Redis ACL username. Leave empty when ACL authentication is unused | (empty) |
| `REDIS_PASSWORD` | Redis password. May be empty for a local instance without authentication | (empty) |
| `REDIS_DB` | Redis database index | `0` |
| `REDIS_TLS_ENABLED` | Enable TLS for Redis connections | `false` |
| `REDIS_TLS_SERVER_NAME` | Server name used to verify the Redis TLS certificate | (empty) |
| `REDIS_KEY_PREFIX` | Redis key prefix. Use a separate prefix for each environment | `pudding:development` |
| `EMAIL_CODE_SECRET` | Independently generated secret for verification code digests, at least 32 characters | **Required when email verification is enabled** |
| `EMAIL_CODE_TTL` | Email verification code lifetime | `5m` |
| `REGISTRATION_TICKET_TTL` | Registration ticket lifetime after successful email verification | `10m` |
| `EMAIL_CODE_COOLDOWN` | Minimum interval between verification emails to the same address | `60s` |
| `EMAIL_CODE_MAX_ATTEMPTS` | Maximum incorrect attempts per verification code | `5` |
| `EMAIL_CODE_MAX_PER_EMAIL_HOUR` | Maximum verification emails per address per hour | `5` |
| `EMAIL_CODE_MAX_PER_IP_HOUR` | Maximum verification emails per IP per hour | `20` |
| `SMTP_HOST` | SMTP server host | `smtp.example.com` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USERNAME` | SMTP login username | `no-reply@example.com` |
| `SMTP_PASSWORD` | SMTP password, authorization code, or app password | Follow your email provider's requirements |
| `SMTP_FROM_ADDRESS` | Sender address for verification emails | **Required when email verification is enabled** |
| `SMTP_FROM_NAME` | Sender name for verification emails | `Pudding Resume` |
| `SMTP_TLS_MODE` | SMTP encryption mode, `starttls`, `tls`, or `none` | `starttls` |
| `EMAIL_QUEUE_WORKERS` | Number of concurrent Redis email queue workers | `2` |
| `EMAIL_QUEUE_MAX_ATTEMPTS` | Maximum email delivery attempts | `3` |
| `EMAIL_QUEUE_LEASE` | Lease duration for a claimed email task | `30s` |
| `EMAIL_QUEUE_POLL` | Email queue polling interval | `1s` |
| `UPLOAD_DIR` | Avatar upload directory | `./uploads` |
| `CHROMIUM_PATH` | Path to the Chrome / Chromium executable | Leave empty to search the system `PATH` |
| `FONTS_DIR` | Font file directory | `./fonts` |
| `FONT_CDN_BASE_URL` | Initial/fallback font CDN base URL for exports | jsDelivr CDN URL |
| `ALLOWED_ORIGINS` | Comma-separated list of allowed CORS origins | `http://localhost:5173,...` |

The backend writes one JSON object per line to stderr. You can collect these logs with the systemd journal, Docker logging drivers, or Loki. The admin dashboard shows the most recent `LOG_BUFFER_SIZE` entries. This in-memory buffer clears when the backend restarts, so use your deployment platform for long-term storage.

To enable email verification, generate a separate secret for hashing verification codes.

```bash
openssl rand -hex 32
```

Add the following settings to `backend/.env` and replace the example values with your Redis and SMTP settings.

```dotenv
REGISTRATION_EMAIL_CODE_ENABLED=true

REDIS_ADDR=localhost:6379
REDIS_USERNAME=
REDIS_PASSWORD=
REDIS_DB=0
REDIS_TLS_ENABLED=false
REDIS_KEY_PREFIX=pudding:development

# Paste the 64-character hexadecimal value generated above
EMAIL_CODE_SECRET=<GENERATED_64_HEX_CHARACTERS>

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=no-reply@example.com
SMTP_PASSWORD=CHANGE_ME
SMTP_FROM_ADDRESS=no-reply@example.com
SMTP_FROM_NAME=Pudding Resume
SMTP_TLS_MODE=starttls
```

Redis stores short-lived verification codes, registration tickets, rate-limit counters, and pending email tasks. For production deployments, we recommend these settings.

- Enable Redis authentication and restrict network access.
- Use managed Redis or enable AOF persistence to retain queued emails across restarts.
- Enable TLS for connections over public networks and configure `REDIS_TLS_SERVER_NAME`.
- Use different `REDIS_KEY_PREFIX` values for development, testing, and production.

### AI prompt management

Admins can edit prompts at `/admin/ai-prompts` for polishing, translation, diagnosis, ATS analysis, import and generation. The backend creates the tables on startup and uses built-in defaults until publication. Upgrade the backend first so it can supply the schema for the updated import client.

- Drafts leave live requests unchanged. Publishing takes effect immediately for both official and user-configured providers. Keep secrets and personal data out of prompts.
- Load the default and publish to resume using the built-in prompt. Rolling back creates a new version. History covers editable instructions only. Fixed format rules always come from the running backend.
- Test with anonymized samples using the official model when enabled or the model in personal settings. Comparisons make two calls. Providers may charge for tests even though they consume no Pudding. Format checks cannot verify factual accuracy.

### Frontend (`frontend/.env.development` / `.env.production`)

| Variable | Description | Default |
|----------|-------------|---------|
| `VITE_API_BASE` | API base URL. Leave empty for same-origin deployment | (empty) |
| `VITE_FONT_BASE_URL` | Initial/fallback font CDN base URL for browser loading | `https://cdn.jsdelivr.net/gh/puddix/pudding-resume-fonts@v1.1.0` |

### Optional sign-in methods

Email and password remain available. GitHub and passkeys are independently disabled by default. Edit `backend/.env` for local development or the root `.env` for Compose. Restart the backend or recreate its container. Startup migrations add the identity, passkey and temporary verification tables.

```dotenv
GITHUB_OAUTH_ENABLED=true
GITHUB_CLIENT_ID=
GITHUB_CLIENT_SECRET=
GITHUB_ORIGIN=https://resume.example.com
PASSKEY_ENABLED=true
PASSKEY_RP_ID=resume.example.com
PASSKEY_RP_NAME=Pudding Resume
PASSKEY_ORIGIN=https://resume.example.com
```

- [Create a GitHub OAuth App](https://github.com/settings/applications/new) and fill in the client ID and secret on the server. Set the callback URL to `https://resume.example.com/api/auth/github/callback`. Proxy `/api` on the same site to the backend. GitHub sign-in requests `user:email` and creates accounts with verified primary email addresses. If the email is registered, sign in first and link GitHub in account security.
- Use the browser origin without a path or trailing slash. Use HTTPS in production and include the origin in `ALLOWED_ORIGINS`. Local development can use `http://localhost:5173` and RP ID `localhost`. The RP ID must match the hostname without scheme or port. Changing it makes existing passkeys unusable.
- Add passkeys in account security after signing in. GitHub users can set their first password there, which is required before account deletion. Ensure users have another sign-in method before disabling a provider.

## 📦 Build

### Frontend

```bash
cd frontend

# Create a production build
pnpm build

# Preview the build locally
pnpm preview
```

Build output is written to `frontend/dist/` and can be served by Nginx.

### Backend

```bash
cd backend

# Compile the backend executable
go build -o pudding-resume-backend

# Cross-compile for Linux AMD64
GOOS=linux GOARCH=amd64 go build -o pudding-resume-backend
```

## 🚢 Deployment

### Recommended Architecture

```text
                         ┌──────────────────┐
                         │      Nginx       │
                         │  Reverse proxy   │
                         └─────┬──────┬─────┘
                               │      │
                         /api/*│      │/* (static files)
                               ▼      ▼
                    ┌────────────┐  ┌───────────────┐
                    │ Go backend │  │   Frontend    │
                    │   :8080    │  │     dist/     │
                    └──────┬─────┘  └───────────────┘
                           │
                 ┌─────────┼─────────┐
                 ▼         ▼         ▼
           ┌───────────┐ ┌───────┐ ┌──────┐
           │ PG / MySQL│ │ Redis │ │ SMTP │
           └───────────┘ └───────┘ └──────┘
```

### Nginx Example

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # Frontend static files
    root /opt/pudding-resume/frontend/dist;
    index index.html;

    # API reverse proxy
    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        client_max_body_size 10m;
        proxy_read_timeout 300s;
    }

    # SPA route fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Backend systemd Service

Create `/etc/systemd/system/pudding-resume.service` with the following configuration.

```ini
[Unit]
Description=Pudding Resume Backend
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/pudding-resume/backend
ExecStart=/opt/pudding-resume/backend/pudding-resume-backend
Restart=always
RestartSec=5

EnvironmentFile=/opt/pudding-resume/backend/.env

[Install]
WantedBy=multi-user.target
```

```bash
# Enable and start the service
sudo systemctl daemon-reload
sudo systemctl enable pudding-resume
sudo systemctl start pudding-resume
```

## 📄 License

MIT License
