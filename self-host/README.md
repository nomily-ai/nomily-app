# Nomily self-hosted server (optional)

The phone app works on its own. This directory is the optional second half: a
small server you run yourself, so your recordings and transcripts are reachable
from any of your devices and from agents you point at it.

Nothing in the app requires it, and the app does not ship a shared Nomily cloud.

## What is here

| Path | Contents |
| --- | --- |
| [`server/`](server/) | Node 22 + Fastify backend, admin console, tests, `Dockerfile` |
| [`deploy/`](deploy/) | Compose stacks: standalone with Caddy + MinIO (`deploy/`), or behind your own nginx with audio on disk (`deploy/vps/`) |
| [`docs/self-hosting.md`](docs/self-hosting.md) | End-to-end guide: deploy, pair a phone, agents, backup, upgrade, troubleshooting |
| [`docs/gateway-contract.md`](docs/gateway-contract.md) | HTTP and MCP contract the server implements |
| [`docs/gateway-tools.json`](docs/gateway-tools.json) | MCP tool catalogue |

Requirements: any machine with Docker + Compose v2 (macOS / Windows via Docker
Desktop, or Linux via Docker Engine), 2 vCPU / 2 GB RAM, and a domain pointing
at it for public HTTPS (or your own nginx in front). For local verification on
macOS / Windows a domain is optional — plain HTTP on port 8787 is enough.

## Deploy it with an agent

Copy the prompt below into your coding agent; replace the domain with your own.
It carries the secrets to generate, the TLS layout, and the traps that already
cost time on a real box.

### English

```text
Follow the official Nomily AI self-hosting procedure to deploy the service on one machine of mine; when done, print the values I have to enter in the app.

[Step 1 — install Docker first, so the OS does not matter]
Whatever OS this machine runs, deploy with Docker so system differences cannot break the setup. Make sure Docker is installed and working; if not, install it the right way for this OS:
- macOS or Windows: install Docker Desktop (https://www.docker.com/products/docker-desktop/), open it, and confirm it shows Running.
- Linux (Ubuntu / Debian / CentOS, etc.): install Docker Engine and the Docker Compose plugin from https://docs.docker.com/engine/install/.
- If Docker is already installed, skip this.
Then run docker --version and docker compose version; both must print a version before continuing.

Repository: https://github.com/Nomily-Ai/Nomily-app
Self-host code lives under self-host/ in that repository: server/ (backend), deploy/ (Docker Compose, bootstrap.sh, nginx-nomily.conf, .env.example), docs/self-hosting.md (full guide).

[Step 2 — deploy in this official order]
1. Use a machine with at least 2 vCPU / 2 GB RAM. Clone https://github.com/Nomily-Ai/Nomily-app.git and copy self-host/server/, self-host/docs/ and self-host/deploy/ to /opt/nomily (afterwards /opt/nomily must contain server/, docs/ and deploy/; do not copy the whole repository, and no app source is needed). If running locally on macOS / Windows, create a `nomily` folder in the home directory instead of /opt/nomily, put those three directories in it, and use that path wherever /opt/nomily appears below.
2. In the deploy directory run cp .env.example .env, then generate every secret with openssl rand -hex 32: POSTGRES_PASSWORD, NOMILY_APP_SECRET, NOMILY_ADMIN_PASSWORD (on macOS / Linux run it in a terminal; on Windows use the Docker Desktop terminal or Git Bash). Set NOMILY_PUBLIC_URL to my domain and NOMILY_ADMIN_EMAIL to my address, chmod 600 .env. Never print the secrets to a log and never commit .env.
3. My domain is ______ (if I have none yet, verify against the public IP on port 8080 first). The app container must listen on 127.0.0.1:8787 only and Postgres must stay off the public interface. On Linux publish it with deploy/vps/nginx-nomily.conf plus a certbot certificate; keep `proxy_buffering off` in the vhost — audio is streamed with HTTP Range requests. On macOS / Windows with no nginx, publish port 8787 through Docker and verify over plain HTTP locally first; add public HTTPS after it moves to a server.
4. If port 443 on that box already serves other sites, leave them alone: back up the nginx config first, then either route the new domain through the nginx stream module by SNI to another local port, or tell me the alternative you picked.
5. After `docker compose up -d --build` verify three things: `curl -s http://127.0.0.1:8787/v1/health` says ok, `curl -s https://<domain>/v1/info` (locally use http://127.0.0.1:8787/v1/info) lists the capabilities, and both containers are running. If the audio volume has the wrong owner (the image runs as node, so the volume must be 1000:1000), fix it once with `docker run --rm -v nomily_audio:/data/audio alpine chown -R 1000:1000 /data/audio` (usually unnecessary on Windows with Docker Desktop).
6. Generate one pairing code in /admin on my domain and tell me; in the phone app under Settings → Self-hosted server I then enter https://<domain> plus that six-character code.
7. Finish by printing five human-readable lines: (1) the service URL; (2) the admin email; (3) the admin password, this one time only; (4) the pairing code you just generated; (5) whether NOMILY_LLM_* is configured (optional — without it the phone keeps using its own model).

Note: this is a deployment on my own machine; do not upload any recording to a third-party service, and do not touch the other sites or databases already on it.
```

### 简体中文

```text
请按 Nomily AI 官方自托管流程，把服务部署到我的一台机器上；完成后把需要填进 App 的信息打印给我。

【第一步：先装 Docker，抹平系统差异】
不管这台机器是什么系统，都用 Docker 部署，避免系统不一致带来的坑。先确认 Docker 已安装并可用，没装就按系统选一种方式安装：
- macOS 或 Windows：安装 Docker Desktop（https://www.docker.com/products/docker-desktop/），装完打开它，确认界面显示 Running。
- Linux（Ubuntu / Debian / CentOS 等）：按 https://docs.docker.com/engine/install/ 安装 Docker Engine 和 Docker Compose 插件。
- 已装过 Docker 的机器直接跳过安装。
装完后运行 docker --version 和 docker compose version，两条都能输出版本号再继续。

代码仓库：https://github.com/Nomily-Ai/Nomily-app
自托管代码在仓库的 self-host/ 目录：server/（服务端）、deploy/（Docker Compose、bootstrap.sh、nginx-nomily.conf、.env.example）、docs/self-hosting.md（完整说明）

【第二步：按官方顺序部署】
1. 机器至少 2 vCPU / 2 GB 内存。git clone https://github.com/Nomily-Ai/Nomily-app.git，把 self-host/server/、self-host/docs/、self-host/deploy/ 传到机器的 /opt/nomily（传完后 /opt/nomily 下应是 server/、docs/、deploy/ 三个目录；不要传整个仓库，也不需要任何 App 源码）。如果是在 macOS / Windows 本机跑，就在用户目录建一个 nomily 文件夹代替 /opt/nomily，把这三个目录放进去，后面命令里的 /opt/nomily 相应换成这个文件夹路径。
2. 在 deploy 目录里 cp .env.example .env，然后生成全部密钥：POSTGRES_PASSWORD、NOMILY_APP_SECRET、NOMILY_ADMIN_PASSWORD 都用 openssl rand -hex 32 生成（macOS / Linux 可直接在终端跑；Windows 用 Docker Desktop 自带的终端或 Git Bash 跑），写进 .env（权限 600）。再把 NOMILY_PUBLIC_URL 改成我的域名、NOMILY_ADMIN_EMAIL 改成我的邮箱。密钥不要打印到日志，也不要把 .env 提交进 git。
3. 我的域名是 ______（没有就先用机器公网 IP + 8080 端口验证）。容器只监听 127.0.0.1:8787，Postgres 不对公网开放。Linux 上用 deploy/vps/nginx-nomily.conf 做 vhost、HTTPS 证书用 certbot 申请；音频是流式播放，vhost 里必须保留 proxy_buffering off。如果机器是 macOS / Windows 本机、没有 nginx，就直接用 Docker 把 8787 映射出来，先在本机 HTTP 验证功能，公网 HTTPS 等部署到服务器后再做。
4. 如果这台机器的 443 已经被别的站点占用，不要动那些站点：先备份 nginx 配置，再用 nginx stream 模块按 SNI 把新域名分流到本机另一个端口，或者直接给我另一个方案说明。
5. docker compose up -d --build 之后自检三件事：curl -s http://127.0.0.1:8787/v1/health 返回 ok；curl -s https://<域名>/v1/info（本机验证时用 http://127.0.0.1:8787/v1/info）能看到 capabilities；docker compose ps 两个容器都是 running。如果音频卷属主不对（容器里是 node 用户，卷要属于 1000:1000），用 docker run --rm -v nomily_audio:/data/audio alpine chown -R 1000:1000 /data/audio 修一次（Windows 上一般在 Docker Desktop 里不需要）。
6. 用管理员账号在我域名 /admin 后台生成一个配对码并告诉我，手机端「设置 → 自托管服务」要填的就是「https://域名」+ 这个六位配对码。
7. 做完后打印五行人类可读的信息：① 服务地址；② 管理员登录邮箱；③ 管理员初始密码（只打印这一次）；④ 刚生成的配对码；⑤ 有没有配置 NOMILY_LLM_*（不配也能用，手机端会继续用本机模型）。

注意：这是我自己机器上的部署，不要上传任何录音文件到第三方服务，不要改动机器上已有的其它站点和数据库。
```

## Pair a phone

In the app open **Settings → Self-hosted server**, enter `https://<your-domain>`
and the six-character pairing code generated in the `/admin` console. Uploads
then run automatically; deleting a recording only deletes the phone copy unless
you choose to remove the server copy too.

## Operating notes

- The same guide is in the app: **Settings → Self-hosted server → Copy
  deployment prompt**.
- Two stacks, one image built from [`server/Dockerfile`](server/Dockerfile):
  - Path A — a fresh machine with ports 80/443 free: [`deploy/README.md`](deploy/README.md) (Caddy, MinIO, Postgres).
  - Path B — a box that already serves other sites on nginx, or wants audio on disk: [`deploy/vps/README.md`](deploy/vps/README.md) (no MinIO, loopback only, 3 GiB default per-tenant quota).
- Audio is served with HTTP Range requests; any proxy in front must keep
  buffering off or seeking stalls.
- Share links: in `/admin` → **Recordings**, tick one or more clips (or use a
  row's **Share** button) to mint a `/s/sh_…` link that plays them in a browser
  without signing in. Links expire after 1 hour, 24 hours, 7 days, 30 days, a
  custom window or never; each link can disallow downloads and/or require a
  visitor passcode. They are managed and revoked in the **Sharing** tab and are
  built from `NOMILY_PUBLIC_URL`, so set that to the public origin. See
  [`docs/self-hosting.md`](docs/self-hosting.md#share-recordings-with-a-link).
- Everything is optional and self-operated: without `NOMILY_LLM_*` the server
  reports the `llm` capability as off and the phone keeps using its own model.

## Licence

Same licence as this repository: see [`../LICENSE`](../LICENSE).
