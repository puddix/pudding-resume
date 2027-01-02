<div align="center">

# 🍮 Pudding Resume

一个在线简历编辑与生成工具，支持实时预览、多模板排版、AI 辅助优化，以及多格式导入与导出。

<p><a href="./README.md">English</a> · <strong>简体中文</strong></p>

</div>

## 📖 项目简介

Pudding Resume（布丁简历）是一个前后端分离的在线简历编辑与生成系统。你可以在浏览器中创建和管理简历，边编辑边预览，并根据需要切换模板、调整样式或使用 AI 辅助完善内容。项目提供本地保存和账号云端同步，也支持将简历分享给他人查看。



## 🖼️ 项目预览

### 桌面端编辑器

![左侧编辑简历内容，中间实时预览，右侧调整主题和排版](./docs/preview/editor.jpg)

### 模板与简历管理

| 简历模板 | 我的简历 |
| :---: | :---: |
| ![按岗位或求职阶段筛选模板](./docs/preview/templates.jpg) | ![新建、导入和管理简历](./docs/preview/resumes.jpg) |

### 设置与导出

| 偏好设置 | 导出格式 |
| :---: | :---: |
| ![设置自动保存间隔、外观和界面语言](./docs/preview/settings.jpg) | ![导出为 PDF、PNG、Word、Markdown 或 JSON](./docs/preview/export.jpg) |

### 首页与吉祥物

| 产品首页 | 布丁吉祥物 |
| :---: | :---: |
| ![从首页开始制作简历或浏览模板](./docs/preview/home.jpg) | ![手捧信封的布丁和周围的贴纸](./docs/preview/mascot.jpg) |

### 移动端编辑器

<p align="center">
  <img src="./docs/preview/mobile.jpg" width="540" alt="手机端左图为简历分页预览，右图为个人信息编辑">
</p>

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18、TypeScript、Vite 5 |
| 样式 | Tailwind CSS 3 |
| 路由与国际化 | React Router 7、i18next |
| 文档导入 | pdfjs-dist、mammoth（DOCX） |
| 后端 | Go 1.26、Gin |
| 数据库 | GORM、PostgreSQL 或 MySQL |
| 缓存与邮件队列 | Redis、SMTP |
| 身份认证 | JWT、bcrypt |
| PDF / PNG 导出 | Chromedp、Chrome / Chromium |
| Word 导出 | 高保真版复用 PDF 渲染，在浏览器中将每页转成高清图片嵌入 DOCX。可编辑版在浏览器中生成原生文字和表格，字体、装饰和分页可能与预览不同。 |

## 📂 项目结构

```
.
├── frontend/                         # React + TypeScript 前端
│   ├── src/
│   │   ├── api/                      # API 封装
│   │   ├── components/               # 页面与通用组件
│   │   ├── features/resume/          # 简历编辑状态与历史记录
│   │   ├── locales/                  # 中文与英文语言资源
│   │   ├── pages/                    # 首页、简历、模板、个人资料和管理页面
│   │   ├── registry/layouts/         # 简历布局注册表
│   │   └── utils/                    # 通用工具
│   ├── package.json
│   └── vite.config.ts
├── backend/                          # Go + Gin 后端
│   ├── config/                       # 环境变量与服务配置
│   ├── database/                     # 数据库初始化、迁移与种子数据
│   ├── handlers/                     # HTTP API 处理器
│   ├── mailer/                       # SMTP 邮件发送
│   ├── middleware/                   # 认证、限流与请求日志
│   ├── models/                       # 数据模型
│   ├── services/                     # 邮件队列、导出与日志服务
│   ├── .env.example                  # 后端环境变量模板
│   └── main.go                       # 服务入口
├── .github/workflows/                # CI 工作流
├── LICENSE
├── README.md                        # 英文说明（默认）
└── README.zh-CN.md                  # 中文说明
```

## 🐳 Docker Compose 部署

准备支持 Linux 容器的 Docker 和 Docker Compose 2.24.7 或更新版本。Windows 可使用 Docker Desktop 的 Linux 容器模式。首次部署时，在仓库根目录复制配置并生成两个不同的随机值。

```bash
cp .env.docker.example .env
openssl rand -hex 32
openssl rand -hex 32
```

将两个结果分别填入根目录 `.env` 的 `DB_PASSWORD` 和 `JWT_SECRET`，保存后启动服务。

```bash
docker compose up -d --build --wait
docker compose ps
curl http://localhost:8080/api/health
```

浏览器打开 [http://localhost:8080](http://localhost:8080)。示例配置用于本机 HTTP，只有 Nginx 对宿主机发布端口，绑定 `127.0.0.1`。修改 `WEB_PORT` 可更换端口。保留根目录的 `.env`，不要将密钥提交到仓库。构建会忽略 `backend/.env` 和 `frontend/.env*`。

| 服务 | 选型与职责 |
|------|-----------|
| `frontend` | Node.js 24 和 pnpm 构建前端，Nginx 1.30 Alpine 提供静态文件和单页路由，代理同源 `/api/` 请求并实时转发 AI 与导出进度流。 |
| `backend` | Go 1.26 编译 Gin 服务。Debian 13 Slim 的软件源直接提供 Chromium、中文字体和时区数据。chromedp 通过 `/usr/bin/chromium` 访问同一容器内的临时页面，宿主机无需安装浏览器或桌面。 |
| `database` | 使用后端默认支持的 PostgreSQL 18。官方镜像在空卷上创建数据库，后端启动时自动建表、迁移并初始化数据。 |

> **升级提醒**　PostgreSQL 18 将新卷 `postgres_data_v18` 挂载到 `/var/lib/postgresql`。切换镜像不会自动迁移旧卷 `postgres_data` 中的 PostgreSQL 17 数据。请先备份旧库，在新卷中恢复并核对数据后再启动后端。

数据库、头像和字体缓存分别保存在 `postgres_data_v18`、`uploads`、`fonts` 命名卷。指定字体首次导出时会从运行时字体 CDN 下载并缓存。管理员可在后台的“字体 CDN”页面修改地址，无需重新构建前端。`VITE_FONT_BASE_URL` 和 `FONT_CDN_BASE_URL` 仅作为初始值和回退值。离线环境可将地址留空并提前将对应的 WOFF2 文件放进字体卷。

### 可选服务

- 使用**已有 PostgreSQL 或 MySQL 8** 时，先备份目标库，确认其允许后端建表和迁移。在 `.env` 设置 `DB_DRIVER`、容器可访问的 `DB_HOST`、`DB_PORT`、`DB_NAME`、`DB_USER`、`DB_PASSWORD` 及相应 TLS 选项。以下命令会移除内置数据库及其启动依赖。
- 启用**注册邮箱验证码**时，在 `.env` 配置 SMTP，并为 `REDIS_PASSWORD` 和 `EMAIL_CODE_SECRET` 分别生成独立随机值。邮件配置会开启验证码并启动带认证和 AOF 持久化的 Redis 7。

```bash
# 仅使用外部数据库
docker compose -f compose.yaml -f compose.external-db.yaml up -d --build --wait

# 使用内置 PostgreSQL，并启用邮箱验证码
docker compose -f compose.yaml -f compose.email.yaml up -d --build --wait
```

两项可同时使用，在 `up` 前依次指定三个 `-f` 文件。后续更新和停止服务时沿用同一组 `-f` 参数。若从内置数据库切换到外部数据库，请先用原配置停止服务并自行迁移数据。

### 上线与维护

- 在宿主机配置 **HTTPS 反向代理**，转发到 `127.0.0.1:8080`，保留原始 Host，关闭流式响应缓冲。在 `.env` 设置 `APP_ENV=production`、`COOKIE_SECURE=true`、`ALLOWED_ORIGINS=https://resume.example.com`，将示例域名换成实际访问来源。
- 现有**导出接口**接受访客提交的 HTML，Chromium 使用 `--no-sandbox`。后端以非 root 用户运行，根文件系统只读，临时文件使用内存目录。对公网开放前请在入口限制导出访问和并发，并隔离渲染环境与敏感内网。
- 使用 `docker compose logs -f backend` **查看日志**。更新前备份数据库和上传目录，定期运行 `docker compose build --pull --no-cache` 和 `docker compose up -d --wait` 获取系统与浏览器安全更新。已有数据库的密码需要在数据库中同步修改。
- 使用 `docker compose down` **停止服务**并保留数据卷。加上 `-v` 会删除数据卷。

## 🚀 本地开发

### 环境要求

| 依赖 | 版本要求 |
|------|----------|
| Go | ≥ 1.26 |
| Node.js | ≥ 22.13（或 ≥ 24） |
| pnpm | ≥ 10（仓库通过 `package.json` 声明 11.17.0） |
| 数据库（二选一） | PostgreSQL ≥ 14 或 MySQL ≥ 8.0 |
| Redis | ≥ 6（启用注册邮箱验证时必需，推荐 Redis 7） |
| Chrome/Chromium | 用于 PDF、PNG 和高保真 Word 导出。可编辑 Word 导出不依赖服务端浏览器。 |

### 1. 克隆项目

```bash
git clone https://github.com/puddix/pudding-resume.git
cd pudding-resume
```

### 2. 准备数据库与可选的 Redis

后端支持 PostgreSQL 和 MySQL，通过 `backend/.env` 中的 `DB_DRIVER` 选择。

```sql
-- 在 PostgreSQL 中创建后端数据库
CREATE DATABASE pudding_resume;

-- 或在 MySQL 8.0 中创建后端数据库
CREATE DATABASE pudding_resume
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

只有启用邮箱验证码注册时才需要 Redis。推荐使用 Docker 启动本地 Redis：

```bash
docker run --name pudding-resume-redis \
  -p 6379:6379 \
  -d redis:7-alpine

# 检查 Redis 是否正常
docker exec pudding-resume-redis redis-cli ping
# 预期输出：PONG
```

也可以使用系统中已有的 Redis，只需确保后端能够通过 `REDIS_ADDR` 连接；不启用邮箱验证时，可跳过 Redis 配置。

### 3. 启动后端

```bash
cd backend

# 安装 Go 依赖
go mod tidy

# 复制环境变量配置文件并修改
cp .env.example .env
# 编辑 .env，填入数据库、JWT、Redis 与 SMTP 配置

# 启动后端（开发模式，含自动建表和种子数据）
go run main.go
```

后端默认运行在 `http://localhost:8080`

当 `REGISTRATION_EMAIL_CODE_ENABLED=true` 时，后端启动时会连接并检查 Redis；Redis 连接失败时后端会终止启动。若暂时不使用邮箱验证，可将该配置设为 `false`。

### 4. 启动前端

```bash
cd frontend

# 安装依赖
corepack enable
pnpm install

# 启动开发服务器
pnpm dev
```

前端开发服务器运行在 `http://localhost:5173`，API 请求通过 Vite proxy 自动转发到后端 `localhost:8080`。



## 🌐 安装 Chromium

Docker 部署已包含 Chromium。手动安装时，Debian 使用 apt，Ubuntu 可使用 Snap。

```bash
# Debian
sudo apt update
sudo apt install -y chromium fonts-noto-cjk
chromium --version

# Ubuntu
sudo snap install chromium
chromium --version
```

CentOS/RHEL/Rocky：

```bash
# 安装 Chromium
sudo dnf install -y epel-release
sudo dnf install -y chromium

# 验证安装
chromium-browser --version
chromium --version
```

## ⚙️ 环境变量

### 后端环境变量（backend/.env）

| 变量名 | 说明 | 默认值 / 示例 |
|--------|------|---------------|
| `APP_ENV` | 运行环境；生产部署设为 `production` | `development` |
| `SERVER_PORT` | 后端服务端口 | `8080` |
| `COOKIE_SECURE` | 刷新令牌 Cookie 仅通过 HTTPS 发送 | 开发环境 `false`，生产环境 `true` |
| `LOG_LEVEL` | JSON 结构化日志最低级别：`debug` / `info` / `warn` / `error` | `info` |
| `LOG_BUFFER_SIZE` | 管理后台可查询的当前进程日志条数 | `2000` |
| `DB_DRIVER` | 数据库驱动：`postgres` 或 `mysql` | `postgres` |
| `DB_HOST` | 数据库主机 | `localhost` |
| `DB_PORT` | 数据库端口 | PostgreSQL `5432`；MySQL `3306` |
| `DB_USER` | 数据库用户名 | PostgreSQL `postgres`；MySQL `root` |
| `DB_PASSWORD` | 数据库密码 | **生产环境必填** |
| `DB_NAME` | 数据库名 | `pudding_resume` |
| `DB_SSLMODE` | PostgreSQL SSL 模式 | `disable` |
| `DB_CHARSET` | MySQL 字符集 | `utf8mb4` |
| `DB_TLS` | MySQL TLS 配置（如 `false`、`true`、`skip-verify`） | `false` |
| `DB_TIMEZONE` | IANA 数据库时区 | `Asia/Shanghai` |
| `JWT_SECRET` | JWT 签名密钥 | **生产环境务必修改为强随机串** |
| `JWT_EXPIRATION` | Access Token 过期时间 | `1h` |
| `JWT_REFRESH_EXPIRATION` | Refresh Token 过期时间 | `168h` |
| `REGISTRATION_EMAIL_CODE_ENABLED` | 是否启用注册邮箱验证码；启用后 Redis 与 SMTP 配置必须有效 | `false` |
| `REDIS_ADDR` | Redis 地址，格式为 `主机:端口` | `localhost:6379` |
| `REDIS_USERNAME` | Redis ACL 用户名；未启用 ACL 时留空 | (空) |
| `REDIS_PASSWORD` | Redis 密码；本地无密码实例可留空 | (空) |
| `REDIS_DB` | Redis 数据库编号 | `0` |
| `REDIS_TLS_ENABLED` | 是否使用 TLS 连接 Redis | `false` |
| `REDIS_TLS_SERVER_NAME` | Redis TLS 证书的服务端名称 | (空) |
| `REDIS_KEY_PREFIX` | Redis 键前缀；不同环境应使用不同前缀 | `pudding:development` |
| `EMAIL_CODE_SECRET` | 验证码摘要密钥，至少 32 个字符且应独立随机生成 | **启用邮箱验证时必填** |
| `EMAIL_CODE_TTL` | 邮箱验证码有效期 | `5m` |
| `REGISTRATION_TICKET_TTL` | 验证成功后注册凭证的有效期 | `10m` |
| `EMAIL_CODE_COOLDOWN` | 同一邮箱两次发送验证码的最短间隔 | `60s` |
| `EMAIL_CODE_MAX_ATTEMPTS` | 单个验证码允许的最大错误次数 | `5` |
| `EMAIL_CODE_MAX_PER_EMAIL_HOUR` | 单个邮箱每小时最大发送次数 | `5` |
| `EMAIL_CODE_MAX_PER_IP_HOUR` | 单个 IP 每小时最大发送次数 | `20` |
| `SMTP_HOST` | SMTP 服务器地址 | `smtp.example.com` |
| `SMTP_PORT` | SMTP 端口 | `587` |
| `SMTP_USERNAME` | SMTP 登录用户名 | `no-reply@example.com` |
| `SMTP_PASSWORD` | SMTP 密码、授权码或应用专用密码 | 按邮件服务商要求填写 |
| `SMTP_FROM_ADDRESS` | 验证码邮件发件地址 | **启用邮箱验证时必填** |
| `SMTP_FROM_NAME` | 验证码邮件发件人名称 | `Pudding Resume` |
| `SMTP_TLS_MODE` | SMTP 加密模式：`starttls`、`tls` 或 `none` | `starttls` |
| `EMAIL_QUEUE_WORKERS` | Redis 邮件队列并发工作协程数 | `2` |
| `EMAIL_QUEUE_MAX_ATTEMPTS` | 邮件发送失败后的最大尝试次数 | `3` |
| `EMAIL_QUEUE_LEASE` | 邮件任务被工作协程领取后的租约时间 | `30s` |
| `EMAIL_QUEUE_POLL` | 邮件队列轮询间隔 | `1s` |
| `UPLOAD_DIR` | 头像上传目录 | `./uploads` |
| `CHROMIUM_PATH` | Chrome/Chromium 可执行文件路径 | 留空则从系统 PATH 查找 |
| `FONTS_DIR` | 字体文件目录 | `./fonts` |
| `FONT_CDN_BASE_URL` | 字体 CDN 初始/回退地址（导出用） | jsDelivr CDN 地址 |
| `ALLOWED_ORIGINS` | CORS 允许来源（逗号分隔） | `http://localhost:5173,...` |

后端日志以单行 JSON 输出到 stderr，适合由 systemd journal、Docker 日志驱动或 Loki 等平台统一采集。管理后台保留当前进程最近 `LOG_BUFFER_SIZE` 条日志用于快速排障；这部分内存缓冲会在进程重启后清空，不替代部署平台的持久化日志。

先生成独立的验证码摘要密钥：

```bash
openssl rand -hex 32
```

启用邮箱验证的最小配置示例：

```dotenv
REGISTRATION_EMAIL_CODE_ENABLED=true

REDIS_ADDR=localhost:6379
REDIS_USERNAME=
REDIS_PASSWORD=
REDIS_DB=0
REDIS_TLS_ENABLED=false
REDIS_KEY_PREFIX=pudding:development

# 粘贴上一步生成的 64 位十六进制随机串
EMAIL_CODE_SECRET=<GENERATED_64_HEX_CHARACTERS>

SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USERNAME=no-reply@example.com
SMTP_PASSWORD=CHANGE_ME
SMTP_FROM_ADDRESS=no-reply@example.com
SMTP_FROM_NAME=Pudding Resume
SMTP_TLS_MODE=starttls
```

Redis 用于保存短期验证码、注册凭证、频率限制计数以及待发送邮件任务。生产环境建议：

- 为 Redis 配置认证，并限制其网络访问范围；
- 使用托管 Redis 或开启 AOF 持久化，避免重启时丢失邮件队列任务；
- 跨公网连接时启用 TLS，并配置 `REDIS_TLS_SERVER_NAME`；
- 为开发、测试和生产环境设置不同的 `REDIS_KEY_PREFIX`。

### 布丁钱包与官方 AI

官方 AI 默认关闭。使用 Docker 时在根目录 `.env` 中配置以下变量，本地运行时在后端环境中配置。重启后端使配置生效，密钥只保存在服务端。

| 变量 | 说明 |
| --- | --- |
| `PUDDING_AI_URL` | 兼容 OpenAI Chat Completions 的服务地址，例如 `https://example.com/v1` |
| `PUDDING_AI_KEY` | 官方模型服务的 API Key |
| `PUDDING_AI_MODEL` | 支持流式与非流式请求的模型名称 |

登录后从头像菜单的「额度明细」进入「个人中心 → 布丁钱包」（`/profile?tab=redeem`）查看余额与收支。可在「设置 → AI 服务商」开启「启用自定义 AI 服务商」，使用个人 API Key，不扣布丁。关闭后保留配置，改用官方 AI，每次调用前确认布丁用量。新账号注册时获得 10 布丁，尚未初始化钱包的已有账号也会获得一次 10 布丁赠送。已到账的额度保持不变。每天在头像菜单签到可获得 1 布丁，按北京时间零点重置。布丁长期有效。

默认每次润色收取 1 布丁，简历诊断、ATS 检测和 AI 导入各 3 布丁，整份翻译 5 布丁。JSON 备份导入免费。管理员可在「用户管理」调整定价，也可在用户的「配额」弹窗独立发放布丁。

官方 AI 单次业务输入上限为 256 KiB。用户确认价格后，服务端先冻结余额，模型结果通过校验后结算。重复请求不会二次扣费。调用失败或结果格式错误时解冻。若服务异常退出，超过 15 分钟的冻结款在下次访问钱包时恢复。AI 解析完成后另行保存简历，保存失败不会回滚已完成的 AI 消费。

官方请求的 AI 用量日志与布丁流水使用相同的 ID，可关联查询输入、输出和缓存 Token，并按供应商价格核算成本。

可设置 `PUDDING_TEST_POSTGRES` 为测试 PostgreSQL 连接串，在 backend 目录执行 `go test ./handlers -run Pudding -count=1`。测试使用临时 schema 和模拟模型服务。

### AI 提示词管理

管理员可在 `/admin/ai-prompts` 编辑润色、翻译、诊断、ATS 分析、导入和生成的业务提示词。后端启动时自动建表。未发布自定义版本时使用内置默认值。升级时先部署后端，再部署前端，以便新版导入请求能使用服务端的结构定义。

- 保存草稿不会改变线上请求。发布立即影响官方和用户自定义模型，不要在提示词中写入密钥或个人资料。
- 「载入系统默认」只修改编辑框，发布后恢复使用内置默认值。回滚会创建一个新版本。历史仅记录业务提示词，固定格式约束始终使用当前代码版本。
- 使用脱敏样例测试。可选已启用的官方模型或个人设置中的模型。对比会调用两次，不扣布丁，供应商可能计费。格式校验不能判断事实是否准确。

### 前端环境变量（frontend/.env.development / .env.production）

| 变量名 | 说明 | 默认值 |
|--------|------|--------|
| `VITE_API_BASE` | API 基础路径，留空表示同源部署 | (空) |
| `VITE_FONT_BASE_URL` | 字体 CDN 初始/回退地址（浏览器加载用） | `https://cdn.jsdelivr.net/gh/puddix/pudding-resume-fonts@v1.1.0` |

### 可选登录方式

邮箱密码登录始终可用。GitHub 和通行密钥默认关闭，可独立启用。本地开发修改 `backend/.env`，Compose 修改根目录 `.env`，然后重启后端或重新创建容器。后端启动时自动创建身份、通行密钥和临时验证表。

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

- 在 [GitHub 创建 OAuth App](https://github.com/settings/applications/new)，填写客户端 ID 和密钥。回调地址设为 `https://resume.example.com/api/auth/github/callback`。确保同一站点的 `/api` 转发到后端，密钥仅放在服务端。授权范围为 `user:email`。首次登录使用 GitHub 已验证的主邮箱创建账号。如果邮箱已注册，先登录原账号，再到个人中心的账号安全页绑定 GitHub。
- 两个 Origin 均填写浏览器访问的完整来源，不含路径或结尾斜杠。生产使用 HTTPS，确保 `ALLOWED_ORIGINS` 包含该来源。本地开发可使用 `http://localhost:5173` 和 RP ID `localhost`。RP ID 必须与通行密钥来源的主机名一致，不含协议和端口。更换 RP ID 后旧密钥无法使用。
- 登录后在账号安全页添加一个或多个通行密钥，之后可直接在登录页使用。仅通过 GitHub 注册的用户可以在此设置首个密码。注销账号需要先设置密码。停用某种登录方式前，请确保用户有其他可用方式。

## 📦 打包构建

### 前端构建

```bash
cd frontend

# 生产构建
pnpm build

# 预览模式构建 + 本地预览
pnpm preview
```

构建产物位于 `frontend/dist/`，可直接由 Nginx 托管。

### 后端编译

```bash
cd backend

# 编译为单可执行文件
go build -o pudding-resume-backend

# 跨平台编译示例（Linux AMD64）
GOOS=linux GOARCH=amd64 go build -o pudding-resume-backend
```

## 🚢 部署说明

### 推荐架构

```
                 ┌──────────────┐
                 │   Nginx      │
                 │  (Reverse    │
                 │   Proxy)     │
                 └──┬───────┬───┘
                    │       │
           /api/*   │       │  /* (静态文件)
                    ▼       ▼
           ┌──────────┐  ┌──────────┐
           │  Go      │  │  前端    │
           │  Backend │  │  静态文件 │
           │  :8080   │  │  dist/   │
           └─┬───┬──┬─┘  └──────────┘
             │   │  │
             ▼   ▼  ▼
       ┌──────────┐ ┌───────┐ ┌──────┐
       │PG / MySQL│ │ Redis │ │ SMTP │
       └──────────┘ └───────┘ └──────┘
```

### Nginx 配置示例

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端静态文件
    root /opt/pudding-resume/frontend/dist;
    index index.html;

    # API 反向代理
    location /api/ {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        client_max_body_size 10m;
        proxy_read_timeout 300s;
    }

    # SPA 路由回退
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### 后端 systemd 服务

创建 systemd 服务文件 /etc/systemd/system/pudding-resume.service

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
# 启动服务
sudo systemctl daemon-reload
sudo systemctl enable pudding-resume
sudo systemctl start pudding-resume
```

## 📄 License

MIT License
