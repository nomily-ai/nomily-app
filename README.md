# Nomily AI

> **Your voice, your models, your MCP memory — \$0 subscription.**
>
> **Recorder → Nomily AI → On-Device / Your API Key → Your AI & Agents**

<p align="center">
  <a href="https://geekis.com/">
    <img src="media/nomily-readme-demo.gif" width="100%" alt="Nomily AI workflow: record, organize, transcribe, summarize, and explore the interactive demo">
  </a>
</p>

<p align="center">
  <a href="https://apps.apple.com/us/app/nomily-ai/id6811033606"><img src="https://img.shields.io/badge/iPhone%20%2B%20Watch-App%20Store-111318?style=for-the-badge&logo=apple&logoColor=white" alt="Nomily AI on the US App Store"></a>
  <a href="https://play.google.com/store/apps/details?id=com.nomily.app"><img src="https://img.shields.io/badge/Android-Google%20Play-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Nomily AI on Google Play"></a>
  <a href="self-host/README.md"><img src="https://img.shields.io/badge/MCP-52%20Tools%20%C2%B7%20Self--Host-7B5CFF?style=for-the-badge" alt="52 MCP Tools and Optional Self-Hosted Server"></a>
  <a href="https://geekis.com/demo/"><img src="https://img.shields.io/badge/Interactive-Live%20Demo-E4002B?style=for-the-badge" alt="Explore the interactive demo"></a>
  <a href="https://discord.gg/uQFj3Rfv54"><img src="https://img.shields.io/badge/Discord-Community-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="Join the Nomily AI Discord community"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Source--available-4B5563?style=for-the-badge" alt="Source-available licence"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="https://geekis.com">Website</a> · <a href="https://x.com/nomilyai">X (@nomilyai)</a> · <a href="https://www.youtube.com/@Nomily-Ai/shorts">YouTube</a>
</p>

> [!TIP]
> **Limited-Time 50% OFF Deal — Vobot V05E Recorder Card (`$109.99` → `$54.99`)**
> Use Amazon promo code **`M29SP5OW`** at checkout (as featured on DealNews). Ends **Sun, Jan 3, 2027 at 5:00 PM PST / 8:00 PM EST** *(Mon, Jan 4 at 9:00 AM UTC+8)*.
> 👉 [**Get Vobot V05E on Amazon US →**](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas)

**Nomily AI** is a native, zero-subscription voice second brain for iPhone, Apple Watch, Android, and BLE voice recorders. Transcribe completely offline with **on-device SenseVoice**, or plug in your own **Azure / OpenAI / Anthropic / Gemini / Ollama** keys — and optionally connect your entire recording memory to **Claude Desktop, Cursor, or Codex via 52 native MCP tools**.

---

## Why Nomily AI?

| Capability | Subscription Cloud Recorders | **Nomily AI** |
|---|---|---|
| **Subscription fee** | \$99 – \$239 / year paywall | **\$0 subscription** (free on-device models or BYOK at API list rates) |
| **Account & cloud lock-in** | Mandatory cloud login; audio stored on vendor servers | **No backend server, no sign-up** — audio stays on your device or your own storage |
| **Offline & local AI** | Cloud-only or limited offline cache | **On-device SenseVoice** + optional LAN faster-whisper & Ollama |
| **AI Agent integration** | Closed app silo | **52 MCP tools (`POST /v1/mcp`)** + optional Docker self-hosted server & webhooks |

---

## Supported Recorders & Devices

Use the recorder you already own — or pair a new **Vobot V05E** — with zero monthly subscription:

<table>
  <tr>
    <td valign="top">

| Device | Connection | Notes |
| :--- | :--- | :--- |
| **Vobot V05E** | Direct Bluetooth | **Primary / best-tested** BLE recorder card |
| **TicNote** | Direct Bluetooth | Works directly over BLE |
| **Soundcore Work** | Direct Bluetooth | Works directly over BLE |
| **Comu Action Pro** | Direct Bluetooth | Works directly over BLE |
| **DingTalk A1** | Bluetooth (one-time key) | Enter your device key once; connects directly afterward |
| **Plaud** | Bluetooth (developer key) | Requires fetching your device key from the developer portal before connecting |
| **Apple Watch** | Companion sync (iOS) | Record on wrist and sync to iPhone; phone mic & audio import also supported |

<sub><em>Compatibility depends on app version and device firmware. Disclaimer: Nomily AI is an independent companion app and is not affiliated with, endorsed by, or sponsored by Vobot, Mobvoi (TicNote), DingTalk, Anker (Soundcore), Comu, Plaud, or Apple. All product names and trademarks belong to their respective owners.</em></sub>

    </td>
    <td width="280" align="center" valign="top">
      <img src="media/screenshots/supported-devices-en.jpg" width="260" alt="Nomily AI Add Device screen listing Vobot V05E, TicNote, DingTalk A1, Soundcore Work, Comu Action Pro, Plaud, and Apple Watch">
    </td>
  </tr>
</table>

---

## Quick Start

| Goal | Where to go |
|---|---|
| **Install the mobile app** | [iPhone & Apple Watch (App Store)](https://apps.apple.com/us/app/nomily-ai/id6811033606) · [Android (Google Play)](https://play.google.com/store/apps/details?id=com.nomily.app) |
| **Try without hardware or keys** | [Interactive fixed-data demo →](https://geekis.com/demo/) |
| **Connect Claude / Cursor via MCP** | [Self-hosted server & 52 MCP tools (`self-host/`)](self-host/README.md) |
| **Build native clients from source** | [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) (SwiftUI) · [`nomily-android`](https://github.com/Nomily-Ai/nomily-android) (Jetpack Compose) |
| **Recommended BLE hardware** | [Vobot V05E on Amazon →](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) *(primary tested BLE recorder; also works with Apple Watch & imported audio)* |

---

## Connect Your Voice Memory to AI Agents (52 MCP Tools)

Turn your real-world meetings, calls, and voice notes into live context for **Claude Desktop, Cursor, Codex**, or any MCP-compatible agent.

When you run the optional self-hosted gateway ([`self-host/`](self-host/README.md)), mint a scoped `nmi_…` key in `/admin` (`read:memory`, `write:memory`, `full:transcripts`) and drop this into your MCP config:

```json
{
  "mcpServers": {
    "nomily": {
      "type": "http",
      "url": "https://nomily.example.com/v1/mcp",
      "headers": { "Authorization": "Bearer nmi_…" }
    }
  }
}
```

- **52 standard JSON-RPC tools** ([`gateway-tools.json`](self-host/docs/gateway-tools.json)): list recordings by day (`list_day`), search transcripts, read full bodies, manage todos, people, meetings, and memories.
- **HMAC-signed webhooks**: subscribe to `clip.created`, `audio.ready`, `transcript.ready`, `summary.ready`, and `memory.created` for custom scripts and automation.
- **Share links**: create expiring, passcode-protected recording share links with download control.

---

## Optional Self-Hosted Server (Docker)

The mobile app works standalone with **zero server required**. If you want an always-on private copy across devices — plus HTTP Range audio streaming and MCP agent access — this repo ships the complete Node 22 + Fastify + Postgres server under [`self-host/`](self-host/README.md):

- **Lightweight**: runs on any 2 vCPU / 2 GB RAM Linux box (or local Docker Desktop).
- **Two compose stacks**: [Stack A (standalone Caddy + MinIO)](self-host/deploy/README.md) or [Stack B (behind your own nginx, audio on disk)](self-host/deploy/vps/README.md).
- **6-digit pairing**: open `/admin`, generate a pairing code, and enter it in **Settings → Self-hosted server**.
- Full manual & API reference: [`self-host/docs/self-hosting.md`](self-host/docs/self-hosting.md) · [`gateway-contract.md`](self-host/docs/gateway-contract.md).

<details>
<summary><strong>🤖 Copy one-click AI Agent deployment prompt (Docker-first, macOS / Windows / Linux)</strong></summary>

Copy this prompt into Claude Code, Codex, or your coding agent (the same text is inside the app under **Settings → Self-hosted server → Copy deployment prompt**):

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

</details>

---

## What Nomily AI Does Today

- **On-Device Offline Transcription**: built-in **SenseVoice** on-device ASR runs offline on your phone at \$0 cost, with no API key or server required.
- **Flexible Cloud & Local ASR**: also supports **Azure Speech** (live streaming + speaker diarization up to 10 speakers) or your own LAN **faster-whisper** endpoint.
- **BYOK AI Summaries, Mind Maps & Q&A**: connect **OpenAI, Anthropic, Gemini, OpenRouter, Ollama**, or any OpenAI-compatible endpoint to generate structured minutes, interactive mind maps, to-dos, and cited answers.
- **Hardware & Audio Inputs**: direct BLE sync with **Vobot V05E**, watchOS recording via the **Apple Watch companion**, and direct audio file import on iPhone.
- **Native Clients**: written natively in SwiftUI (`nomily-ios`) and Kotlin / Jetpack Compose (`nomily-android`).

---

## App Previews

| Transcript | Summary | Mind Map |
|---|---|---|
| <img src="media/nomily-ai-transcript.png" alt="Nomily AI App recording with waveform and transcript" width="220"> | <img src="media/nomily-ai-summary.png" alt="Nomily AI App recording summary" width="220"> | <img src="media/nomily-ai-mind-map.png" alt="Nomily AI App mind map built from a meeting" width="220"> |

| ASR Configuration | LLM Configuration | Settings |
|---|---|---|
| <img src="media/nomily-ai-asr.png" alt="Nomily AI App ASR provider configuration" width="220"> | <img src="media/nomily-ai-llm.png" alt="Nomily AI App LLM provider configuration" width="220"> | <img src="media/nomily-ai-settings.png" alt="Nomily AI App settings" width="220"> |

## Apple Watch Companion

| Watch Library | Recap | Recording |
|---|---|---|
| <img src="media/nomily-watch-home.png" alt="Nomily Apple Watch recording library" width="220"> | <img src="media/nomily-watch-recap.png" alt="Nomily Apple Watch recap with key points" width="220"> | <img src="media/nomily-watch-recording.png" alt="Nomily Apple Watch recording in progress" width="220"> |

<details>
<summary><strong>How to install the Apple Watch companion (4 steps)</strong></summary>

1. Open the **Watch** app on iPhone and scroll to **Available Apps**.
2. Find **Nomily AI** and tap **Install**.
3. In Nomily AI on iPhone, open **Settings → Apple Watch** and confirm it shows **Installed**.
4. Record directly on Apple Watch when V05E is not with you — recordings sync to your iPhone library automatically.

| Install from Watch App | Confirm in Nomily AI settings | Record on Apple Watch |
|---|---|---|
| <img src="media/apple-watch-install-nomily-ai.png" alt="iPhone Watch app showing Nomily AI with an Install button" width="220"> | <img src="media/apple-watch-settings.png" alt="Nomily AI settings showing Apple Watch installed" width="220"> | <img src="media/apple-watch-recording.png" alt="Nomily AI ready to record on Apple Watch" width="220"> |

</details>

---

## Data Flow & Privacy Boundaries

<p align="center">
  <img src="media/diagrams/nomily-byok-data-flow.jpg" width="900" alt="Nomily AI BYOK and MCP data flow showing Recording Inputs, Nomily Native Client, ASR/LLM providers, 52 MCP AI Agent tools, and optional self-hosted storage">
</p>

Nomily AI does not operate a shared recording cloud or sell transcription minutes. Your audio and transcripts only go to the services you explicitly configure:

| Service layer | Data sent when configured | Who operates it |
|---|---|---|
| **Nomily AI client** | Local recording library, transfer state, on-device SenseVoice model | You (on your phone). |
| **Azure Speech / Local ASR** | Audio for transcription | Your Azure key or your LAN server. |
| **LLM provider** | Transcript text for summary, mind map, title, or translation | Your API key or local Ollama. |
| **Self-hosted server / Storage (optional)** | Synced recordings, transcripts, MCP index, exports | Your Docker server, iCloud Drive, NAS, or Nextcloud. |

<details>
<summary><strong>Advanced: Run Local Whisper + Ollama on Your Own Wi-Fi (LAN)</strong></summary>

Run both services on a trusted computer on the same private Wi-Fi as your phone (do not expose to the public internet):

**1. Local Whisper reference server** (WebSocket `12300` live + HTTP `12301` files, requires Python 3.10+ and `ffmpeg`):

```bash
git clone https://github.com/nomily-ai/nomily-app.git
cd nomily-app/examples/local-asr-server
python3 -m venv .venv && source .venv/bin/activate
pip install -r nomily_local_asr/requirements.txt
python -m nomily_local_asr --host 0.0.0.0 --port 12300 --http-port 12301 --model small --lang auto
```

See the full [local ASR reference guide](examples/local-asr-server/README.md) or [AI-agent setup prompt](examples/local-asr-server/AI_AGENT_SETUP_PROMPT.md).

**2. Local Ollama summaries**:

```bash
ollama pull qwen3:8b
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

**3. Point Nomily AI at your computer's LAN IP** (e.g. `192.168.1.20` — never `localhost`):
- **Settings → ASR providers → Local ASR Server**: Host `192.168.1.20`, Port `12300`
- **Settings → LLM providers → Ollama**: Endpoint `http://192.168.1.20:11434`, Model `qwen3:8b`

</details>

---

## Recording Input Support

| Input | Status | Notes |
|---|---|---|
| **Vobot V05E recorder** | Supported (iOS & Android) | Primary tested BLE recording input. [View on Amazon](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) |
| **Apple Watch microphone** | Supported (`nomily-ios`) | Record on Watch and transfer to the paired iPhone client. |
| **iPhone audio file import** | Supported (`nomily-ios`) | Import existing recordings into the library for transcription & summaries. |
| **Other recorder models** | See compatibility matrix | Check [`media/devices/README.md`](media/devices/README.md) for tested models and firmware notes. |
| **Android Watch (Wear OS)** | Not yet published | Planned evaluation; not yet available in `nomily-android`. |

---

## Repository Map & Docs

| Repository / Doc | Role |
|---|---|
| **`nomily-app`** *(this repo)* | Project entry, cross-project docs, preview assets, and the optional **self-hosted server + MCP gateway** (`self-host/`). |
| [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) | Native SwiftUI client for iPhone & Apple Watch (macOS, Xcode 15+). |
| [`nomily-android`](https://github.com/Nomily-Ai/nomily-android) | Native Kotlin / Jetpack Compose client for Android (JDK 21, Android Studio). |
| [ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md) · [AGENTS.md](AGENTS.md) · [llms.txt](llms.txt) | Integration boundaries, roadmap, and machine-readable project map. |

## Licence, Community & Security

- **Licence**: Source-available under the [Nomily Small Team License 1.0.0](LICENSE) — free for personal use and teams up to 10 people; larger teams contact <nomily@geekis.com>. Brand assets under [`media/`](media/) are governed by [`media/README.md`](media/README.md).
- **Community & Support**: [Join Discord](https://discord.gg/uQFj3Rfv54) · [SUPPORT.md](SUPPORT.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) *(never commit API keys or recordings to issues/PRs)*.

## Star History

[![Star History Chart](https://api.star-history.com/svg?repos=nomily-ai/nomily-app&type=date&legend=top-left)](https://www.star-history.com/#nomily-ai/nomily-app&type=date&legend=top-left)
