# Nomily AI

> **录音设备 → Nomily AI → 你的 API Key → 你的 AI**

<p align="center">
  <a href="https://geekis.com/">
    <img src="media/nomily-readme-demo.gif" width="100%" alt="Nomily AI 工作流：录音、整理、转写、摘要与交互演示">
  </a>
</p>

<p align="center">
  <a href="https://geekis.com/">探索交互演示 →</a>
</p>

<p align="center">
  <a href="https://github.com/Nomily-Ai/nomily-ios"><img src="https://img.shields.io/badge/iOS%20%2B%20Apple%20Watch-SwiftUI-111318?style=for-the-badge&logo=swift&logoColor=white" alt="iOS 与 Apple Watch 客户端"></a>
  <a href="https://github.com/Nomily-Ai/nomily-android"><img src="https://img.shields.io/badge/Android-Jetpack%20Compose-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android 客户端"></a>
  <a href="https://geekis.com"><img src="https://img.shields.io/badge/BYOK-Your%20Key%20Your%20AI-E4002B?style=for-the-badge" alt="自带密钥"></a>
  <a href="https://apps.apple.com/us/app/nomily-ai/id6811033606"><img src="https://img.shields.io/badge/iPhone-%E7%BE%8E%E5%9B%BD%E5%8C%BA%20App%20Store-111318?style=for-the-badge&logo=apple&logoColor=white" alt="Nomily AI 美国区 App Store 下载"></a>
  <a href="https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas"><img src="https://img.shields.io/badge/Vobot%20V05E-%E5%9C%A8%20Amazon%20%E8%B4%AD%E4%B9%B0-FF9900?style=for-the-badge&logo=amazon&logoColor=white" alt="在 Amazon 购买 Vobot V05E"></a>
  <a href="https://discord.gg/uQFj3Rfv54"><img src="https://img.shields.io/badge/Discord-%E5%8A%A0%E5%85%A5%E7%A4%BE%E5%8C%BA-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="加入 Nomily AI Discord 社区"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Source--available-4B5563?style=for-the-badge" alt="源码可用许可"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a>
</p>

**面向 Vobot V05E、Apple Watch 与 iPhone 导入音频的 BYOK 录音伴侣：支持 ASR 转录、说话人分离、AI 摘要与本地 ASR 端点。**

Nomily AI 将录音带入原生客户端，使用你配置的服务商转录，并通过你选择的 AI 服务商生成摘要。

这是项目入口仓库；可运行的原生客户端位于
[`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) 与
[`nomily-android`](https://github.com/Nomily-Ai/nomily-android)。

## 快速链接

| 📱 iPhone App | 🤖 Android App | 🌐 在线演示 | 🎥 演示视频 | 𝕏 动态 | 💬 Discord | 📚 文档 |
|---|---|---|---|---|---|---|
| [在美国区 App Store 下载](https://apps.apple.com/us/app/nomily-ai/id6811033606) | [在 Google Play 下载](https://play.google.com/store/apps/details?id=com.nomily.app) | [体验固定示例预览](https://geekis.com/demo/) | [Nomily AI YouTube Shorts](https://www.youtube.com/@Nomily-Ai/shorts) | [@nomilyai](https://x.com/nomilyai) | [加入社区](https://discord.gg/uQFj3Rfv54) | [Geekis.com](https://geekis.com) |

> **想搭配 Vobot V05E 使用？** [**前往 Amazon 购买 Vobot V05E →**](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas)
> V05E 是 Nomily AI 当前的主要 BLE 录音输入设备。

## 选择你的路径

| 目标 | 从这里开始 |
| --- | --- |
| 构建 iPhone 或 Apple Watch 客户端 | [nomily-ios](https://github.com/Nomily-Ai/nomily-ios) |
| 在 iPhone 安装 Nomily AI | [在美国区 App Store 下载](https://apps.apple.com/us/app/nomily-ai/id6811033606) |
| 在 Android 安装 Nomily AI | [在 Google Play 下载 Nomily AI](https://play.google.com/store/apps/details?id=com.nomily.app)。 |
| 构建 Android 客户端 | [nomily-android](https://github.com/Nomily-Ai/nomily-android) |
| 不使用设备、Key 或上传文件，先体验流程 | [体验固定示例 Demo](https://geekis.com/demo/) |
| 运行自己的服务器（可选的自托管服务端） | [`self-host/`](self-host/README.md) |
| 获取支持、反馈文档或咨询许可 | [SUPPORT.md](SUPPORT.md) · [nomily@geekis.com](mailto:nomily@geekis.com) |

本仓库不是可直接安装的移动客户端：可运行的客户端在 `nomily-ios` 与 `nomily-android`。
本仓库包含可选的自托管服务端及其 Docker 部署配置（[`self-host/`](self-host/README.md)）。开始本地构建前，请阅读对应客户端仓库的构建说明。

## 自托管服务端（可选）

App 不依赖任何服务器也能工作。如果你想要一份自己掌握的常驻副本——让其他设备和你交给它的
Agent 通过 MCP 访问录音与转写——本仓库在 [`self-host/`](self-host/README.md) 提供了服务端
与 Docker 部署配置：

- [自托管指南](self-host/docs/self-hosting.md)：部署、手机配对、Agent 接入、备份、升级、排错。
- [方案 B — 挂在你自己的 nginx 后面，音频落盘](self-host/deploy/vps/README.md)（面向 2 vCPU / 1.6 GB 小机）。
- [方案 A — 独立部署，自带 Caddy + MinIO](self-host/deploy/README.md)。

部署这种活交给 Agent 最省事。复制下面这段提示词（App 里「设置 → 自托管服务 → 复制部署提示词」和
[`self-host/README.md`](self-host/README.md) 里也是同一段）：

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

## 项目导航

- [架构与集成边界](ARCHITECTURE.md)：客户端、设备、服务商与本地 ASR 的准确边界。
- [公开路线图](ROADMAP.md)：已可用、进行中与仅评估中的方向。
- [Agent 指南](AGENTS.md) · [LLM 导航](llms.txt)：供代码 Agent 与其他机器读取器快速理解项目。

## Nomily AI 是什么？

Nomily AI 不是托管的转录账户或共享录音云，而是面向录音与用户自选 AI 服务的原生配套工作流。转录与摘要服务商由用户选择。

公开仓库提供源码审阅与本地构建。应用商店可用性会因地区与版本而不同；源码提交并不代表设备/固件兼容，或生产服务已经发布。

## 当前可以做什么

- 连接 V05E BLE 录音器工作流、下载录音并管理本地录音库。
- 在 iPhone 导入录音，包括 Apple Watch 伴侣传回的录音。
- 通过 Azure Speech 或由用户运营的 local faster-whisper-compatible ASR 端点转录实时或已录制音频；Azure 转录支持最多 10 位说话人分离。
- 通过已配置的 LLM 服务商生成摘要、标题和翻译：OpenAI、Anthropic、Gemini、OpenRouter、Ollama 或自定义 OpenAI-compatible endpoint。
- 提供原生 iOS / Apple Watch 与 Android 实现，而非跨平台套壳。

## 隐私与服务商边界

Nomily AI 不是托管转录账户或共享录音云。API Key 由用户提供，绝不可提交到仓库。请勿在 Issue 或 Pull Request 中提交录音、转录文本、设备标识、日志、生成配置或访问凭据。

使用 Nomily AI 无需向 Nomily 支付订阅费；第三方 ASR / LLM 费用按服务商标准另付。

| 服务层 | 已配置工作流中发送的数据 | 由谁提供 |
|---|---|---|
| Nomily AI 客户端 | 客户端上的录音库、传输状态与生成文件 | 由你安装和运行客户端。 |
| Azure Speech | 选择 Azure 时用于转录的音频 | 你的 Azure 账户与 Key。 |
| 本地 ASR 端点 | 选择本地端点时用于转录的音频 | 由你运行该端点。 |
| LLM 服务商 | 用于摘要、标题或翻译所需的转录文本 | 你选择的服务商、模型、端点与 Key。 |
| 你的存储（可选） | 你选择保存或同步的录音、转录文本与导出文件 | 你的 iCloud Drive、NAS、Nextcloud 或其他存储配置。 |

公开仓库不包含共享 Nomily AI 云、内置服务商账户或完整自托管同步栈。本地 ASR 与 Ollama 是服务商集成，不代表整个产品均可自托管。

## 工作流程

```text
Vobot V05E 录音器 / Apple Watch / iPhone 导入音频
                  │
                  ▼
          Nomily AI 原生客户端
   本地录音库 · 传输 · 播放
                  │
        ┌─────────┴──────────┐
        ▼                    ▼
Azure Speech 或         你的 LLM 服务商
本地 ASR 端点            摘要 · 标题 · 翻译
选择 Azure 时支持         OpenAI · Anthropic · Gemini
说话人分离                OpenRouter · Ollama · 兼容端点
        │                    │
        └─────────┬──────────┘
                  ▼
             转录文本与摘要
                  │ 可选保存 / 同步
                  ▼
 iCloud Drive / NAS / Nextcloud / 你的存储
```

<p align="center">
  <img src="media/diagrams/nomily-byok-data-flow.svg" width="900" alt="Nomily AI BYOK 数据流，展示用户配置的 ASR、AI 服务商和可选的 iCloud Drive、NAS 或 Nextcloud 存储">
</p>

可选存储仍由你控制：可使用你自己的 iCloud Drive、NAS、Nextcloud 或其他存储配置，保存或同步录音、转录文本与导出文件。

## 高级：在自己的局域网运行 ASR 与大模型

这是可选的高级配置，不代表 Nomily 全部能力均可自托管。请仅在手机与电脑同一可信 Wi-Fi 中运行，切勿把服务暴露到公网。

### 1. 本地 Whisper 转录

仓库内的参考服务实现了 App 所需的 Local ASR Server 协议：实时音频使用 WebSocket `12300`，完整录音文件使用 HTTP `12301`。它需要 Python 3.10+ 与 `ffmpeg`（macOS：`brew install ffmpeg`；Ubuntu/Debian：`sudo apt install ffmpeg python3-venv`）。

```bash
git clone https://github.com/nomily-ai/nomily-app.git
cd nomily-app/examples/local-asr-server
python3 -m venv .venv && source .venv/bin/activate
pip install -r nomily_local_asr/requirements.txt
python -m nomily_local_asr --host 0.0.0.0 --port 12300 --http-port 12301 --model small --lang auto
```

首次运行会下载 Whisper 模型。完整的本机测试、端口与防火墙说明见[本地 ASR 参考指南](examples/local-asr-server/README.md)。也可将[英文 AI Agent 部署提示词](examples/local-asr-server/AI_AGENT_SETUP_PROMPT.md)复制给运行在该电脑上的 Agent，完成引导式安装。

### 2. 使用本地 Ollama 生成摘要

从 [ollama.com/download](https://ollama.com/download/) 安装 Ollama，然后下载模型：

```bash
ollama pull qwen3:8b
# Linux 前台启动示例；手机需要访问时才绑定到局域网地址。
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

如果 Ollama 由桌面 App 或服务管理器启动，请将其 `OLLAMA_HOST` 环境变量设为 `0.0.0.0:11434` 后重启服务。这样会让局域网设备能够访问，但不会自动增加鉴权。

### 3. 查看电脑 IP，并填写到手机 App

手机与电脑需要连到同一个 Wi-Fi。先在电脑输入：

```bash
# macOS
ipconfig getifaddr en0
# Linux
hostname -I
```

假设输出是 `192.168.1.20`，请在手机内填写：

| Nomily AI 页面 | 字段 | 填写内容 |
| --- | --- | --- |
| **Settings -> ASR providers -> Local ASR Server** | Host | `192.168.1.20` |
| | Port | `12300` |
| **Settings -> LLM providers -> Ollama** | Endpoint URL | `http://192.168.1.20:11434` |
| | Model | `qwen3:8b`（或点击 Verify 后返回的模型） |

手机里不要填写 `localhost` 或 `127.0.0.1`，它们指向的是手机自身而不是电脑。App 会自动对完整录音使用 `12301` 端口；仅在服务运行时，才允许局域网进入 `12300`、`12301` 与 `11434` 端口。

## 录音输入支持

| 输入来源 | 当前源码状态 | 说明 |
|---|---|---|
| Vobot V05E 录音器 | 两个客户端均已实现 | 主要 BLE 录音输入；兼容性仍取决于实际测试设备和固件。[在 Amazon 查看](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) |
| Apple Watch 麦克风 | `nomily-ios` 已实现 | watchOS 伴侣可在手表上录音，并将录音传回已配对的 iPhone 客户端。 |
| iPhone 中已有的音频文件 | `nomily-ios` 已实现 | 导入文件后进入录音库、转写与摘要流程；这是文件导入功能，不构成设备接入声明。 |
| 其他录音器型号 | 无公开兼容性声明 | 可以录音或具备蓝牙能力，不代表 Nomily 支持该设备。 |
| Android Watch 伴侣 | 未发布 | 不应从 Android App 源码推断 Wear OS 客户端。 |

<p align="center">
  <img src="media/diagrams/recording-input-support.svg" width="900" alt="Nomily AI 录音输入支持与未来设备边界">
</p>

在假定某个录音器已被支持前，请先查看可扩展的[设备兼容矩阵](media/devices/README.md)。

## Nomily AI App

| 录音库 | 摘要 | 思维导图 | ASR 配置 | LLM 配置 | 设置 |
|---|---|---|---|---|---|
| <img src="media/nomily-ai-home.png" alt="Nomily AI App 录音库" width="120"> | <img src="media/nomily-ai-summary.png" alt="Nomily AI App 录音摘要" width="120"> | <img src="media/nomily-ai-mind-map.png" alt="Nomily AI App 根据会议生成的思维导图" width="120"> | <img src="media/nomily-ai-asr.png" alt="Nomily AI App ASR 服务商配置，使用局域网 IP 占位符" width="120"> | <img src="media/nomily-ai-llm.png" alt="Nomily AI App LLM 服务商配置，API Key 已遮蔽" width="120"> | <img src="media/nomily-ai-settings.png" alt="Nomily AI App 设置页" width="120"> |

这些当前 App 预览完整展示 Nomily 的流程：录音库、摘要、思维导图、ASR、LLM 与设置。各平台的构建说明仍以对应的原生客户端仓库为准。Key 字段已遮蔽，截图使用非敏感测试内容；复用产品图片或品牌素材前请查看 [`media/README.md`](media/README.md)。

## Apple Watch 伴侣

### Watch 预览

| Watch 录音库 | Recap 摘要 | 录制中 |
|---|---|---|
| <img src="media/nomily-watch-home.png" alt="Nomily Apple Watch 录音库" width="220"> | <img src="media/nomily-watch-recap.png" alt="Nomily Apple Watch 的 Recap 摘要与关键点" width="220"> | <img src="media/nomily-watch-recording.png" alt="Nomily Apple Watch 正在录制" width="220"> |

这些 Apple Watch 预览均使用英文的非敏感演示内容。

在配对 iPhone 安装 Nomily AI 后，按以下方式安装 Watch 伴侣：

1. 打开 iPhone 的 **Watch** App，并滚动到 **可用 App**。
2. 找到 **Nomily AI**，点击 **安装**。
3. 在 iPhone 的 Nomily AI 内打开 **Settings → Apple Watch**，确认显示 **Installed**。
4. 未携带 V05E 时，在 Apple Watch 打开 Nomily AI 录音；录音会同步回 iPhone 的 Nomily AI，用于转录、整理和摘要。

| 从 Watch App 安装 | 在 Nomily AI 设置中确认 | 在 Apple Watch 录音 |
|---|---|---|
| <img src="media/apple-watch-install-nomily-ai.png" alt="iPhone Watch App 中 Nomily AI 的安装按钮" width="250"> | <img src="media/apple-watch-settings.png" alt="Nomily AI 设置显示 Apple Watch 已安装" width="250"> | <img src="media/apple-watch-recording.png" alt="Nomily AI 在 Apple Watch 上准备录音" width="250"> |

### 计划中或未发布

| 项目 | 状态 |
|---|---|
| 其他录音器型号与协议 | 仅在相关固件完成测试后才会确认兼容性。 |
| Android Watch 伴侣 | 未发布。 |
| RAG、MCP、共享自托管同步 | 当前公开客户端源码未体现，尚非已宣布能力。 |
| 无需 Key 的在线演示 | 固定数据预览已在 [Geekis.com/demo](https://geekis.com/demo/) 上线；不会上传音频、调用 ASR 或 LLM 服务，也不会存储 Key。 |

## 仓库关系

| 仓库 | 角色 | 关系 |
|---|---|---|
| **nomily-app** | 项目入口、跨项目文档、许可、预览素材，以及可选的自托管服务端（`self-host/`） | 从这里开始；本仓库本身不包含可安装的移动客户端。 |
| [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) | iPhone 与 Apple Watch 的 SwiftUI 客户端 | 有独立原生工程、构建说明与 Issue 追踪。 |
| [`nomily-android`](https://github.com/Nomily-Ai/nomily-android) | Android Kotlin / Jetpack Compose 客户端 | 有独立原生工程、构建说明与 Issue 追踪。 |
| `nomily-site` | 私有静态站点部署源码 | 承载设置和演示材料；不是移动客户端源码仓库。 |

## 构建与项目结构

客户端共享产品概念与协议预期，但属于独立的原生实现。选择构建路径前，请先阅读对应仓库：

```text
nomily-app/       项目说明、许可、公开预览素材
nomily-ios/       iOS App、Watch 伴侣、BLE / ASR / 本地录音库模块
nomily-android/   Android App，以及协议、加密、音频、ASR、LLM 核心模块
nomily-site/      私有静态部署源码，用于指南与演示
```

| 目标 | 从这里开始 |
|---|---|
| 构建 iPhone 或 Apple Watch | [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios)：macOS、Xcode 15+ 与实体 iPhone；Apple Watch 可选。 |
| 构建 Android | [`nomily-android`](https://github.com/Nomily-Ai/nomily-android)：JDK 21、Android Studio 或 Gradle 与实体 Android 手机。 |
| 报告缺陷 | 在受影响的原生客户端仓库创建 Issue，并提供脱敏后的复现步骤。 |
| 获取支持或反馈入口仓问题 | 查看 [SUPPORT.md](SUPPORT.md)，或发送邮件至 [nomily@geekis.com](mailto:nomily@geekis.com)。 |
| 查看条款 | 阅读 [Nomily Small Team License](LICENSE)。 |

## 许可

源码使用 [Nomily Small Team License 1.0.0](LICENSE)。个人使用以及 10 人及以下团队可使用；更大团队需要单独的付费许可。商业许可请联系 <nomily@geekis.com>。这是一份源码可用许可，并非 OSI 批准的开源许可证。

[`media/`](media/) 中的品牌素材不包含在该许可内，详见 [`media/README.md`](media/README.md)。

## 社区与安全

### 加入 Nomily AI Discord 社区

在 [Nomily AI Discord 社区](https://discord.gg/uQFj3Rfv54) 提问设置问题、分享反馈，并与其他 Nomily 用户交流。

提交改动前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。一般支持请查看 [SUPPORT.md](SUPPORT.md)。
安全漏洞请按照 [SECURITY.md](SECURITY.md) 私密报告，不要公开提交 Issue。

## Star 历史

[![Star History Chart](https://api.star-history.com/svg?repos=nomily-ai/nomily-app&type=date&legend=top-left)](https://www.star-history.com/#nomily-ai/nomily-app&type=date&legend=top-left)
