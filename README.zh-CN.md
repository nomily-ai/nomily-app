# Nomily AI

> **你的声音、你的模型、你的 MCP 记忆库 —— ¥0 订阅费。**
>
> **录音设备 → Nomily AI → 本机模型 / 自有 API Key → 你的 AI 与 Agent**

<p align="center">
  <a href="https://geekis.com/">
    <img src="media/nomily-readme-demo.gif" width="100%" alt="Nomily AI 工作流：录音、整理、转写、摘要与交互演示">
  </a>
</p>

<p align="center">
  <a href="https://apps.apple.com/us/app/nomily-ai/id6811033606"><img src="https://img.shields.io/badge/iPhone%20%2B%20Watch-App%20Store-111318?style=for-the-badge&logo=apple&logoColor=white" alt="Nomily AI 美国区 App Store 下载"></a>
  <a href="https://play.google.com/store/apps/details?id=com.nomily.app"><img src="https://img.shields.io/badge/Android-Google%20Play-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Nomily AI Google Play 下载"></a>
  <a href="self-host/README.md"><img src="https://img.shields.io/badge/MCP-52%20Tools%20%C2%B7%20Self--Host-7B5CFF?style=for-the-badge" alt="52 个 MCP 工具与可选自托管服务端"></a>
  <a href="https://geekis.com/demo/"><img src="https://img.shields.io/badge/%E5%9C%A8%E7%BA%BF%E4%BD%93%E9%AA%8C-Live%20Demo-E4002B?style=for-the-badge" alt="体验在线交互演示"></a>
  <a href="https://discord.gg/uQFj3Rfv54"><img src="https://img.shields.io/badge/Discord-%E5%8A%A0%E5%85%A5%E7%A4%BE%E5%8C%BA-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="加入 Nomily AI Discord 社区"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Source--available-4B5563?style=for-the-badge" alt="源码可用许可"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a> · <a href="https://geekis.com">官网</a> · <a href="https://x.com/nomilyai">X (@nomilyai)</a> · <a href="https://www.youtube.com/@Nomily-Ai/shorts">YouTube</a>
</p>

> [!TIP]
> **限时 5 折特惠 — Vobot V05E 录音卡（`$109.99` → `$54.99`）**
> 在美国亚马逊结账输入 DealNews 折扣码 **`M29SP5OW`** 立享 50% OFF！截止时间：**北京时间 1 月 4 日（周一）09:00**（美西 **Jan 3, 5:00 PM PST** / 美东 **8:00 PM EST**）。
> 👉 [**前往美亚立即入手 Vobot V05E →**](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas)

**Nomily AI** 是一款面向 iPhone、Apple Watch、Android 与蓝牙录音硬件的原生、零订阅「语音第二大脑」。支持手机端 **SenseVoice 离线转写**，也支持自带 **Azure / OpenAI / Anthropic / Gemini / Ollama** 等自有 API Key，并可通过可选自托管服务端开放 **52 个原生 MCP 工具**，让 **Claude Desktop、Cursor、Codex** 直接读取你的录音与会议记忆。

---

## 为什么选择 Nomily AI？

| 对比维度 | 订阅制云端录音产品 | **Nomily AI** |
|---|---|---|
| **订阅费用** | \$99 – \$239 / 年（按分钟扣费） | **¥0 / \$0 订阅费**（本机免费模型，或按官方 API 原价自带 Key） |
| **账号与云端绑定** | 强制注册登录，录音锁在厂商云端 | **无后端服务器、免注册登录** —— 数据留在手机或你自己的存储 |
| **离线与本地 AI** | 强依赖云端，断网不可用 | **手机端 SenseVoice 离线转写** + 可选局域网 faster-whisper / Ollama |
| **AI Agent 生态** | 封闭 App 孤岛 | **52 个 MCP 工具（`POST /v1/mcp`）** + 可选 Docker 自托管与 Webhooks |

---

## 兼容录音卡与设备一览

已有设备可直接接入零订阅 BYOK + MCP，无需更换硬件；若准备新购，主力推荐实测最稳的 **Vobot V05E**：

<table>
  <tr>
    <td valign="top">

| 设备型号 | 连接方式 | 说明 |
| :--- | :--- | :--- |
| **Vobot V05E** | 蓝牙直连 | **主力重点适配（Best-tested）**，开箱直连 |
| **TicNote** | 蓝牙直连 | 打开 App 直接配对连接 |
| **Soundcore Work（飞书录音豆）** | 蓝牙直连 | 打开 App 直接配对连接 |
| **Comu Action Pro** | 蓝牙直连 | 打开 App 直接配对连接 |
| **钉钉 A1（DingTalk A1）** | 蓝牙连接（一次性密钥） | 首次获取并输入一次设备密钥后即可直连，后续无需重复调整 |
| **Plaud** | 蓝牙连接（开发者密钥） | 需先前往开发者网址获取设备密钥并在 App 内填入后连接 |
| **Apple Watch** | 同步至 iPhone（iOS） | 支持抬腕录音回传；另支持手机麦克风直录与本地音频导入 |

<sub><em>具体兼容性视 App 版本与设备固件而定。商标免责声明：Nomily AI 为独立第三方客户端软件，与 Vobot、出门问问（TicNote）、钉钉（DingTalk）、Anker（Soundcore）、Comu、Plaud、Apple 均无隶属、合作或官方背书关系；上述名称及商标归各自权利人所有。</em></sub>

    </td>
    <td width="280" align="center" valign="top">
      <img src="media/screenshots/supported-devices-zh.jpg" width="260" alt="Nomily AI 添加设备实机界面：支持 Vobot V05E、TicNote、钉钉 A1、Soundcore Work、Comu Action Pro、Plaud 与 Apple Watch">
    </td>
  </tr>
</table>

---

## 快速开始

| 目标 | 入口 |
|---|---|
| **安装手机客户端** | [iPhone & Apple Watch (App Store)](https://apps.apple.com/us/app/nomily-ai/id6811033606) · [Android (Google Play)](https://play.google.com/store/apps/details?id=com.nomily.app) |
| **免硬件、免 Key 在线体验** | [打开交互演示 →](https://geekis.com/demo/) |
| **用 MCP 接入 Claude / Cursor** | [自托管服务端与 52 个 MCP 工具（`self-host/`）](self-host/README.md) |
| **从源码构建原生客户端** | [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios)（SwiftUI）· [`nomily-android`](https://github.com/Nomily-Ai/nomily-android)（Jetpack Compose） |
| **推荐兼容 BLE 硬件** | [在 Amazon 查看 Vobot V05E →](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) *（主力实测蓝牙录音卡；同样支持 Apple Watch 与音频文件导入）* |

---

## 30 秒把线下录音接进 AI Agent（52 个 MCP 工具）

把你的线下会议、电话沟通过程与灵感语音，变成 **Claude Desktop、Cursor、Codex** 等 AI Agent 可直接检索的实时上下文。

部署可选的自托管服务端（[`self-host/`](self-host/README.md)）后，在 `/admin` 后台签发细粒度 `nmi_…` 密钥（`read:memory`、`write:memory`、`full:transcripts`），粘贴到 MCP 配置即可直连：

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

- **52 个标准 JSON-RPC 工具**（[`gateway-tools.json`](self-host/docs/gateway-tools.json)）：按日期检索录音（`list_day`）、搜索转写、读取全文、管理待办、人物、会议与记忆。
- **HMAC 签名 Webhooks**：支持订阅 `clip.created`、`audio.ready`、`transcript.ready`、`summary.ready`、`memory.created` 事件，轻松接入自动化脚本。
- **可控分享链接**：支持为单条录音生成带有效期、访问口令与下载权限控制的分享链接。

---

## 可选自托管服务端（Docker）

手机 App 本身**不依赖任何服务器即可完整运行**。如果你需要跨设备常驻副本、HTTP Range 流式回听以及 MCP Agent 接入，本仓库在 [`self-host/`](self-host/README.md) 内置了完整的 Node 22 + Fastify + Postgres 服务端：

- **轻量省资源**：任意 2 vCPU / 2 GB 内存的 Linux 主机（或本机 Docker Desktop）即可跑起。
- **两套 Docker Compose 方案**：[方案 A（独立 Caddy + MinIO）](self-host/deploy/README.md) 或 [方案 B（挂在已有 nginx 后、音频直存磁盘）](self-host/deploy/vps/README.md)。
- **6 位配对码直连**：在 `/admin` 后台生成配对码，在 App「设置 → 自托管服务」填入域名与配对码即可自动同步。
- 完整运维与接口文档：[`self-host/docs/self-hosting.md`](self-host/docs/self-hosting.md) · [`gateway-contract.md`](self-host/docs/gateway-contract.md)。

<details>
<summary><strong>🤖 一键复制 AI Agent 自动部署提示词（Docker 跨平台，macOS / Windows / Linux 通用）</strong></summary>

将下方提示词直接发给 Claude Code、Codex 或你的 Coding Agent（与 App 内「设置 → 自托管服务 → 复制部署提示词」一致）：

```text
请按照 Nomily AI 官方自托管流程，把服务部署到我的一台机器上；部署完成后把要填进 App 的信息打印给我。

【第一步：先装 Docker，屏蔽系统差异】
不管这台机器是什么系统，一律用 Docker 部署。先检查 Docker 是否已安装并正常运行；如果没有，按当前系统安装：
- macOS 或 Windows：安装 Docker Desktop（https://www.docker.com/products/docker-desktop/），打开并确认状态为 Running。
- Linux（Ubuntu / Debian / CentOS 等）：按 https://docs.docker.com/engine/install/ 安装 Docker Engine 与 Docker Compose 插件。
- 已安装则跳过。
执行 docker --version 和 docker compose version，两者都输出版本号再继续。

代码仓库：https://github.com/Nomily-Ai/Nomily-app
自托管代码在仓库的 self-host/ 目录：server/（服务端）、deploy/（Docker Compose、bootstrap.sh、nginx-nomily.conf、.env.example）、docs/self-hosting.md（说明）

【第二步：按官方顺序部署】
1. 机器至少 2 vCPU / 2 GB 内存。git clone https://github.com/Nomily-Ai/Nomily-app.git，把 self-host/server/、self-host/docs/、self-host/deploy/ 放到 /opt/nomily（如果是 macOS/Windows 本地试跑，放在用户主目录的 nomily/ 文件夹下即可；不要复制整个仓库，也不需要 App 源码）。
2. 在 deploy 目录执行 cp .env.example .env，用 openssl rand -hex 32 生成 POSTGRES_PASSWORD、NOMILY_APP_SECRET、NOMILY_ADMIN_PASSWORD，设置 NOMILY_PUBLIC_URL 为我的域名、NOMILY_ADMIN_EMAIL 为我的邮箱，chmod 600 .env。密钥不要打印到日志，不要提交进 git。
3. 我的域名是 ______（没有就先本地 8787 或公网 IP 8080 验证）。容器只监听 127.0.0.1:8787，Postgres 不对公网开放。Linux 下用 deploy/vps/nginx-nomily.conf + certbot 配置 HTTPS，且必须保留 proxy_buffering off（音频需要 HTTP Range 流式播放）。
4. 如 443 端口已有其他站点，先备份 nginx 配置，用 stream SNI 分流或给出替代方案，切勿改动机器上已有站点与数据库。
5. docker compose up -d --build 后验证三项：/v1/health 返回 ok、/v1/info 返回 capabilities、容器均处于 running；如音频卷属主不对则执行 chown -R 1000:1000 /data/audio 修复。
6. 在 /admin 后台生成一个 6 位配对码并告诉我，用于在 App「设置 → 自托管服务」配对。
7. 完成后输出五行可读摘要：① 服务地址；② 管理员邮箱；③ 初始密码（仅打印一次）；④ 6 位配对码；⑤ 是否配置 NOMILY_LLM_*（可选）。
```

</details>

---

## 核心能力一览

- **手机端离线转写**：内置 **SenseVoice 本机离线识别**，免电脑、免 Key、飞行模式也能完成转写，永久 ¥0 订阅。
- **灵活的云端与局域网 ASR**：同样支持 **Azure Speech**（实时流式转写 + 最高 10 人说话人分离）或自建局域网 **faster-whisper** 端点。
- **BYOK 智能纪要、思维导图与引用问答**：直连 **OpenAI、Anthropic、Gemini、OpenRouter、Ollama** 或任意 OpenAI 兼容接口，生成结构化会议纪要、交互思维导图、待办清单与溯源问答。
- **多输入支持**：直连 **Vobot V05E** 录音卡、通过 **Apple Watch 伴侣**腕上录音，以及直接导入 iPhone 音频文件。
- **纯原生客户端**：分别使用 SwiftUI（`nomily-ios`）与 Kotlin / Jetpack Compose（`nomily-android`）原生开发。

---

## App 实机预览

| 转写与波形 | 智能纪要 | 交互思维导图 |
|---|---|---|
| <img src="media/nomily-ai-transcript.png" alt="Nomily AI App 波形与转写界面" width="220"> | <img src="media/nomily-ai-summary.png" alt="Nomily AI App 智能纪要界面" width="220"> | <img src="media/nomily-ai-mind-map.png" alt="Nomily AI App 会议思维导图" width="220"> |

| 语音识别服务配置 | 大模型服务配置 | 设置页 |
|---|---|---|
| <img src="media/nomily-ai-asr.png" alt="Nomily AI App ASR 服务配置" width="220"> | <img src="media/nomily-ai-llm.png" alt="Nomily AI App LLM 服务配置" width="220"> | <img src="media/nomily-ai-settings.png" alt="Nomily AI App 设置" width="220"> |

## Apple Watch 伴侣

| 手表录音库 | 摘要回顾 | 录音中 |
|---|---|---|
| <img src="media/nomily-watch-home.png" alt="Nomily Apple Watch 录音库" width="220"> | <img src="media/nomily-watch-recap.png" alt="Nomily Apple Watch 要点回顾" width="220"> | <img src="media/nomily-watch-recording.png" alt="Nomily Apple Watch 录音中" width="220"> |

<details>
<summary><strong>Apple Watch 伴侣安装步骤（4 步）</strong></summary>

1. 打开 iPhone 上的 **Watch** App，滚动到 **可用 App**。
2. 找到 **Nomily AI** 并点击 **安装**。
3. 在 iPhone 端 Nomily AI 打开 **设置 → Apple Watch**，确认显示 **已安装**。
4. 没带 V05E 时直接抬腕录音，录完自动同步回 iPhone 资料库进行转写与摘要。

| 在 Watch App 安装 | 在 Nomily AI 确认状态 | 抬腕录音 |
|---|---|---|
| <img src="media/apple-watch-install-nomily-ai.png" alt="在 Watch App 安装 Nomily AI" width="220"> | <img src="media/apple-watch-settings.png" alt="Nomily AI 设置中确认已安装" width="220"> | <img src="media/apple-watch-recording.png" alt="在 Apple Watch 上录音" width="220"> |

</details>

---

## 数据流与隐私边界

<p align="center">
  <img src="media/diagrams/nomily-byok-data-flow.jpg" width="900" alt="Nomily AI BYOK 与 MCP 数据流架构图">
</p>

Nomily AI 不运营共享录音云，也不售卖转写时长。你的音频与文本只会发往你明确配置的服务：

| 服务层 | 实际发送的数据 | 运营方 |
|---|---|---|
| **Nomily AI 客户端** | 本地录音库、传输状态、本机 SenseVoice 模型 | 你自己（运行在你的手机）。 |
| **Azure Speech / 本地 ASR** | 待转写的音频 | 你的 Azure 账号或局域网电脑。 |
| **LLM 服务商** | 用于生成纪要、导图、标题或翻译的文本 | 你的 API Key 或本地 Ollama。 |
| **自托管服务 / 外部存储（可选）** | 同步的录音、转写、MCP 索引与导出文件 | 你的 Docker 服务器、iCloud Drive、NAS 或 Nextcloud。 |

<details>
<summary><strong>进阶：在自家局域网运行本地 Whisper + Ollama</strong></summary>

请仅在手机与电脑同一可信 Wi-Fi 中运行，切勿暴露到公网：

**1. 本地 Whisper 参考服务**（WebSocket `12300` 实时 + HTTP `12301` 完整文件，需 Python 3.10+ 与 `ffmpeg`）：

```bash
git clone https://github.com/nomily-ai/nomily-app.git
cd nomily-app/examples/local-asr-server
python3 -m venv .venv && source .venv/bin/activate
pip install -r nomily_local_asr/requirements.txt
python -m nomily_local_asr --host 0.0.0.0 --port 12300 --http-port 12301 --model small --lang auto
```

完整说明见 [本地 ASR 参考指南](examples/local-asr-server/README.md) 或 [AI Agent 引导安装提示词](examples/local-asr-server/AI_AGENT_SETUP_PROMPT.md)。

**2. 本地 Ollama 摘要**：

```bash
ollama pull qwen3:8b
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

**3. 在 App 内填写电脑局域网 IP**（如 `192.168.1.20`，切勿填 `localhost`）：
- **Settings → ASR providers → Local ASR Server**：Host `192.168.1.20`，Port `12300`
- **Settings → LLM providers → Ollama**：Endpoint `http://192.168.1.20:11434`，Model `qwen3:8b`

</details>

---

## 录音输入支持

| 输入来源 | 当前状态 | 说明 |
|---|---|---|
| **Vobot V05E 录音卡** | 已支持（iOS & Android） | 主力实测 BLE 录音输入。[在 Amazon 查看](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) |
| **Apple Watch 麦克风** | 已支持（`nomily-ios`） | 手表录音并自动回传至配对 iPhone 客户端。 |
| **iPhone 音频文件导入** | 已支持（`nomily-ios`） | 直接导入已有音频进入资料库、转写与摘要流程。 |
| **其他录音硬件** | 见兼容矩阵 | 详情请查看 [`media/devices/README.md`](media/devices/README.md)。 |
| **Android 手表（Wear OS）** | 暂未发布 | 评估中，尚未在 `nomily-android` 发布。 |

---

## 仓库地图与文档

| 仓库 / 文档 | 说明 |
|---|---|
| **`nomily-app`** *（本仓库）* | 项目总入口、跨项目文档、预览素材以及可选 **自托管服务端与 MCP 网关**（`self-host/`）。 |
| [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) | iPhone & Apple Watch 原生 SwiftUI 客户端（macOS、Xcode 15+）。 |
| [`nomily-android`](https://github.com/Nomily-Ai/nomily-android) | Android 原生 Kotlin / Jetpack Compose 客户端（JDK 21、Android Studio）。 |
| [ARCHITECTURE.md](ARCHITECTURE.md) · [ROADMAP.md](ROADMAP.md) · [AGENTS.md](AGENTS.md) · [llms.txt](llms.txt) | 架构边界、公开路线图与机器可读项目导航。 |

## 许可、社区与安全

- **许可协议**：采用 [Nomily Small Team License 1.0.0](LICENSE)（源码可用协议）——个人及 10 人以内团队免费使用；超过 10 人团队商业授权请联系 <nomily@geekis.com>。[media/](media/) 下品牌素材遵循 [`media/README.md`](media/README.md)。
- **社区与支持**：[加入 Discord](https://discord.gg/uQFj3Rfv54) · [SUPPORT.md](SUPPORT.md) · [CONTRIBUTING.md](CONTRIBUTING.md) · [SECURITY.md](SECURITY.md) *（请勿在 Issue/PR 中附带 API Key 或私人录音）*。

## Star 趋势

[![Star History Chart](https://api.star-history.com/svg?repos=nomily-ai/nomily-app&type=date&legend=top-left)](https://www.star-history.com/#nomily-ai/nomily-app&type=date&legend=top-left)
