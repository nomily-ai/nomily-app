# Nomily AI

> **錄音裝置 → Nomily AI → 你的 API Key → 你的 AI**

<p align="center">
  <a href="https://geekis.com/">
    <img src="media/nomily-readme-demo.gif" width="100%" alt="Nomily AI 工作流程：錄音、整理、轉錄、摘要與互動示範">
  </a>
</p>

<p align="center">
  <a href="https://geekis.com/">探索互動示範 →</a>
</p>

<p align="center">
  <a href="https://github.com/Nomily-Ai/nomily-ios"><img src="https://img.shields.io/badge/iOS%20%2B%20Apple%20Watch-SwiftUI-111318?style=for-the-badge&logo=swift&logoColor=white" alt="iOS 與 Apple Watch 用戶端"></a>
  <a href="https://github.com/Nomily-Ai/nomily-android"><img src="https://img.shields.io/badge/Android-Jetpack%20Compose-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android 用戶端"></a>
  <a href="https://geekis.com"><img src="https://img.shields.io/badge/BYOK-Your%20Key%20Your%20AI-E4002B?style=for-the-badge" alt="自帶金鑰"></a>
  <a href="https://apps.apple.com/us/app/nomily-ai/id6811033606"><img src="https://img.shields.io/badge/iPhone-US%20App%20Store-111318?style=for-the-badge&logo=apple&logoColor=white" alt="Nomily AI 美國區 App Store 下載"></a>
  <a href="https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas"><img src="https://img.shields.io/badge/Vobot%20V05E-%E5%9C%A8%20Amazon%20%E8%B3%BC%E8%B2%B7-FF9900?style=for-the-badge&logo=amazon&logoColor=white" alt="在 Amazon 購買 Vobot V05E"></a>
  <a href="https://discord.gg/uQFj3Rfv54"><img src="https://img.shields.io/badge/Discord-%E5%8A%A0%E5%85%A5%E7%A4%BE%E7%BE%A4-5865F2?style=for-the-badge&logo=discord&logoColor=white" alt="加入 Nomily AI Discord 社群"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Source--available-4B5563?style=for-the-badge" alt="原始碼可用授權"></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <a href="README.zh-CN.md">简体中文</a> · <a href="README.zh-TW.md">繁體中文</a>
</p>

> [!TIP]
> **限時 5 折特惠 — Vobot V05E 錄音卡（`$109.99` → `$54.99`）**
> 於美國 Amazon 結帳輸入 DealNews 折扣碼 **`M29SP5OW`** 立享 50% OFF！截止時間：**台北/北京時間 1 月 4 日（週一）09:00**（美西 **Jan 3, 5:00 PM PST** / 美東 **8:00 PM EST**）。
> 👉 [**前往美國 Amazon 購買 Vobot V05E →**](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas)

**面向 Vobot V05E、Apple Watch 與 iPhone 匯入音訊的 BYOK 錄音夥伴：支援 ASR 轉錄、說話者分離、AI 摘要與本機 ASR 端點。**

Nomily AI 將錄音帶入原生用戶端，使用你設定的服務商轉錄，並透過你選擇的 AI 服務商產生摘要。

這是專案入口儲存庫；可執行的原生用戶端位於
[`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) 與
[`nomily-android`](https://github.com/Nomily-Ai/nomily-android)。

## 快速連結

| 📱 iPhone App | 🤖 Android App | 🌐 線上展示 | 🎥 示範影片 | 𝕏 動態 | 💬 Discord | 📚 文件 |
|---|---|---|---|---|---|---|
| [在美國區 App Store 下載](https://apps.apple.com/us/app/nomily-ai/id6811033606) | [在 Google Play 下載](https://play.google.com/store/apps/details?id=com.nomily.app) | [體驗固定範例預覽](https://geekis.com/demo/) | [Nomily AI YouTube Shorts](https://www.youtube.com/@Nomily-Ai/shorts) | [@nomilyai](https://x.com/nomilyai) | [加入社群](https://discord.gg/uQFj3Rfv54) | [Geekis.com](https://geekis.com) |

> **想搭配 Vobot V05E 使用？** [**前往 Amazon 購買 Vobot V05E →**](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas)
> V05E 是 Nomily AI 目前的主力重點適配 BLE 錄音輸入裝置。

## 相容錄音卡與裝置一覽

<table>
  <tr>
    <td valign="top">

| 裝置型號 | 連線方式 | 說明 |
| :--- | :--- | :--- |
| **Vobot V05E** | 藍牙直連 | **主力重點適配（Best-tested）**，開箱直連 |
| **TicNote** | 藍牙直連 | 開啟 App 直接配對連線 |
| **Soundcore Work** | 藍牙直連 | 開啟 App 直接配對連線 |
| **Comu Action Pro** | 藍牙直連 | 開啟 App 直接配對連線 |
| **釘釘 A1（DingTalk A1）** | 藍牙連線（一次性金鑰） | 首次輸入一次裝置金鑰後即可直連，後續無需重複調整 |
| **Plaud** | 藍牙連線（開發者金鑰） | 需先前往開發者網站取得裝置金鑰並於 App 填入後連線 |
| **Apple Watch** | 同步至 iPhone（iOS） | 支援抬腕錄音同步；亦支援手機麥克風錄音與匯入音訊 |

<sub><em>實際相容性視 App 版本與裝置韌體而定。商標免責聲明：Nomily AI 為獨立第三方應用，與 Vobot、TicNote、DingTalk、Anker（Soundcore）、Comu、Plaud、Apple 均無隸屬或官方背書關係；相關名稱與商標歸各自權利人所有。</em></sub>

    </td>
    <td width="280" align="center" valign="top">
      <img src="media/screenshots/supported-devices-zh.jpg" width="260" alt="Nomily AI 新增裝置介面：支援 Vobot V05E、TicNote、釘釘 A1、Soundcore Work、Comu Action Pro、Plaud 與 Apple Watch">
    </td>
  </tr>
</table>

## 選擇你的路徑

| 目標 | 從這裡開始 |
| --- | --- |
| 建置 iPhone 或 Apple Watch 用戶端 | [nomily-ios](https://github.com/Nomily-Ai/nomily-ios) |
| 在 iPhone 安裝 Nomily AI | [在美國區 App Store 下載](https://apps.apple.com/us/app/nomily-ai/id6811033606) |
| 在 Android 安裝 Nomily AI | [在 Google Play 下載 Nomily AI](https://play.google.com/store/apps/details?id=com.nomily.app)。 |
| 建置 Android 用戶端 | [nomily-android](https://github.com/Nomily-Ai/nomily-android) |
| 不使用裝置、Key 或上傳檔案，先體驗流程 | [體驗固定範例 Demo](https://geekis.com/demo/) |
| 執行自己的伺服器（選用的自託管伺服器端） | [`self-host/`](self-host/README.md) |
| 取得支援、回饋文件或詢問授權 | [SUPPORT.md](SUPPORT.md) · [nomily@geekis.com](mailto:nomily@geekis.com) |

本儲存庫不是可直接安裝的行動用戶端：可執行的用戶端在 `nomily-ios` 與 `nomily-android`。
本儲存庫包含選用的自託管伺服器端及其 Docker 部署設定（[`self-host/`](self-host/README.md)）。開始本機建置前，請閱讀對應用戶端儲存庫的建置說明。

## 自託管伺服器端（選用）

App 不依賴任何伺服器也能運作。如果你想要一份自己掌握的常駐副本——讓其他裝置和你交給它的 Agent 透過 MCP 存取錄音與轉錄——本儲存庫在 [`self-host/`](self-host/README.md) 提供了伺服器端與 Docker 部署設定：

- [自託管指南](self-host/docs/self-hosting.md)：部署、手機配對、Agent 接入、備份、升級、排錯。
- [方案 B — 掛在你自己的 nginx 後面，音訊落盤](self-host/deploy/vps/README.md)（適合 2 vCPU / 1.6 GB 小機）。
- [方案 A — 獨立部署，自帶 Caddy + MinIO](self-host/deploy/README.md)。

部署這種事交給 Agent 最省事。複製下面這段提示詞（App 裡「設定 → 自託管服務 → 複製部署提示詞」和 [`self-host/README.md`](self-host/README.md) 裡也是同一段）：

```text
請依照 Nomily AI 官方自託管流程，把服務部署到我的一臺機器上；完成後把需要填進 App 的資訊列印給我。

【第一步：先裝 Docker，消除系統差異】
不管這臺機器是什麼系統，都用 Docker 部署，避免系統不一致帶來的問題。先確認 Docker 已安裝並可用，沒裝就依照系統選一種方式安裝：
- macOS 或 Windows：安裝 Docker Desktop（https://www.docker.com/products/docker-desktop/），裝完開啟它，確認介面顯示 Running。
- Linux（Ubuntu / Debian / CentOS 等）：依照 https://docs.docker.com/engine/install/ 安裝 Docker Engine 和 Docker Compose 外掛。
- 已裝過 Docker 的機器直接跳過安裝。
裝完後執行 docker --version 和 docker compose version，兩條都能輸出版本號再繼續。

程式碼倉庫：https://github.com/Nomily-Ai/Nomily-app
自託管程式碼在倉庫的 self-host/ 目錄：server/（伺服器端）、deploy/（Docker Compose、bootstrap.sh、nginx-nomily.conf、.env.example）、docs/self-hosting.md（完整說明）

【第二步：依照官方順序部署】
1. 機器至少 2 vCPU / 2 GB 記憶體。git clone https://github.com/Nomily-Ai/Nomily-app.git，把 self-host/server/、self-host/docs/、self-host/deploy/ 傳到機器的 /opt/nomily（傳完後 /opt/nomily 下應是 server/、docs/、deploy/ 三個目錄；不要傳整個倉庫，也不需要任何 App 原始碼）。如果是在 macOS / Windows 本機執行，就在使用者目錄建一個 nomily 資料夾代替 /opt/nomily，把這三個目錄放進去，後面命令裡的 /opt/nomily 相應換成這個資料夾路徑。
2. 在 deploy 目錄裡 cp .env.example .env，然後產生全部金鑰：POSTGRES_PASSWORD、NOMILY_APP_SECRET、NOMILY_ADMIN_PASSWORD 都用 openssl rand -hex 32 產生（macOS / Linux 可直接在終端機執行；Windows 用 Docker Desktop 內建的終端機或 Git Bash 執行），寫進 .env（權限 600）。再把 NOMILY_PUBLIC_URL 改成我的網域、NOMILY_ADMIN_EMAIL 改成我的信箱。金鑰不要列印到日誌，也不要把 .env 提交進 git。
3. 我的網域是 ______（沒有就先用機器公網 IP + 8080 連接埠驗證）。容器只監聽 127.0.0.1:8787，Postgres 不對公網開放。Linux 上用 deploy/vps/nginx-nomily.conf 做 vhost、HTTPS 憑證用 certbot 申請；音訊是串流播放，vhost 裡必須保留 proxy_buffering off。如果機器是 macOS / Windows 本機、沒有 nginx，就直接用 Docker 把 8787 對映出來，先在本機 HTTP 驗證功能，公網 HTTPS 等部署到伺服器後再做。
4. 如果這臺機器的 443 已經被別的站點佔用，不要動那些站點：先備份 nginx 設定，再用 nginx stream 模組按 SNI 把新網域分流到本機另一個連接埠，或者直接給我另一個方案說明。
5. docker compose up -d --build 之後自檢三件事：curl -s http://127.0.0.1:8787/v1/health 返回 ok；curl -s https://<網域>/v1/info（本機驗證時用 http://127.0.0.1:8787/v1/info）能看到 capabilities；docker compose ps 兩個容器都是 running。如果音訊卷擁有者不對（容器裡是 node 使用者，卷要屬於 1000:1000），用 docker run --rm -v nomily_audio:/data/audio alpine chown -R 1000:1000 /data/audio 修一次（Windows 上通常在 Docker Desktop 裡不需要）。
6. 用管理員帳號在我的網域 /admin 後臺產生一個配對碼並告訴我，手機端「設定 → 自託管服務」要填的就是「https://網域」+ 這個六位配對碼。
7. 做完後列印五行人類可讀的資訊：① 服務位址；② 管理員登入信箱；③ 管理員初始密碼（只列印這一次）；④ 剛產生的配對碼；⑤ 有沒有設定 NOMILY_LLM_*（不設也能用，手機端會繼續用本機模型）。

注意：這是我自己機器上的部署，不要上傳任何錄音檔到第三方服務，不要改動機器上已有的其它站點和資料庫。
```

## 專案導覽

- [架構與整合界線](ARCHITECTURE.md)：用戶端、裝置、服務商與本機 ASR 的準確界線。
- [公開路線圖](ROADMAP.md)：已可用、進行中與僅評估中的方向。
- [Agent 指南](AGENTS.md) · [LLM 導覽](llms.txt)：供程式碼 Agent 與其他機器讀取器快速理解專案。

## Nomily AI 是什麼？

Nomily AI 不是託管式轉錄帳戶或共用錄音雲端，而是面向錄音與使用者自選 AI 服務的原生配套流程。轉錄與摘要服務商由使用者選擇。

公開儲存庫提供原始碼審閱與本機建置。應用程式商店可用性會因地區與版本而不同；原始碼提交並不代表裝置/韌體相容，或生產服務已發布。

## 目前可以做什麼

- 連線 V05E BLE 錄音器流程、下載錄音並管理本機錄音庫。
- 在 iPhone 匯入錄音，包括 Apple Watch 夥伴傳回的錄音。
- 透過 Azure Speech 或由使用者營運的 local faster-whisper-compatible ASR 端點轉錄即時或已錄製音訊；Azure 轉錄支援最多 10 位說話者分離。
- 透過已設定的 LLM 服務商產生摘要、標題和翻譯：OpenAI、Anthropic、Gemini、OpenRouter、Ollama 或自訂 OpenAI-compatible endpoint。
- 提供原生 iOS / Apple Watch 與 Android 實作，而非跨平台包裝。

## 隱私與服務商界線

Nomily AI 不是託管轉錄帳戶或共用錄音雲端。API Key 由使用者提供，絕不可提交至儲存庫。請勿在 Issue 或 Pull Request 中提交錄音、轉錄文字、裝置識別、日誌、產生的設定或存取憑證。

使用 Nomily AI 無需向 Nomily 支付訂閱費；第三方 ASR / LLM 費用依服務商標準另付。

| 服務層 | 已設定流程中傳送的資料 | 由誰提供 |
|---|---|---|
| Nomily AI 用戶端 | 用戶端上的錄音庫、傳輸狀態與產生檔案 | 由你安裝並執行用戶端。 |
| Azure Speech | 選擇 Azure 時用於轉錄的音訊 | 你的 Azure 帳戶與 Key。 |
| 本機 ASR 端點 | 選擇本機端點時用於轉錄的音訊 | 由你執行該端點。 |
| LLM 服務商 | 用於摘要、標題或翻譯所需的轉錄文字 | 你選擇的服務商、模型、端點與 Key。 |
| 你的儲存空間（選用） | 你選擇儲存或同步的錄音、轉錄文字與匯出檔案 | 你的 iCloud Drive、NAS、Nextcloud 或其他儲存設定。 |

本儲存庫不提供共用的 Nomily AI 雲端或內建服務商帳戶；若需要跨裝置同步與 MCP 存取，請部署選用的 [`self-host/`](self-host/README.md) 自託管伺服器端。

## 工作流程

```text
Vobot V05E 錄音器 / Apple Watch / iPhone 匯入音訊
                  │
                  ▼
          Nomily AI 原生用戶端
   本機錄音庫 · 傳輸 · 播放
                  │
        ┌─────────┴──────────┐
        ▼                    ▼
Azure Speech 或         你的 LLM 服務商
本機 ASR 端點            摘要 · 標題 · 翻譯
選擇 Azure 時支援         OpenAI · Anthropic · Gemini
說話者分離                OpenRouter · Ollama · 相容端點
        │                    │
        └─────────┬──────────┘
                  ▼
             轉錄文字與摘要
                  │ 選用儲存 / 同步
                  ▼
 iCloud Drive / NAS / Nextcloud / 你的儲存空間
```

<p align="center">
  <img src="media/diagrams/nomily-byok-data-flow.jpg" width="900" alt="Nomily AI BYOK 資料流，展示使用者設定的 ASR、AI 服務商和選用的 iCloud Drive、NAS 或 Nextcloud 儲存空間">
</p>

選用儲存空間仍由你控制：可使用你自己的 iCloud Drive、NAS、Nextcloud 或其他儲存設定，儲存或同步錄音、轉錄文字與匯出檔案。

## 進階：在自己的區域網路執行 ASR 與大模型

這是選用的進階設定，不代表 Nomily 全部能力皆可自託管。僅可在手機與電腦相同的可信任 Wi-Fi 中執行，切勿將服務公開到網際網路。

### 1. 本機 Whisper 轉錄

此倉庫的參考服務符合 App 的 Local ASR Server 協定：即時音訊使用 WebSocket `12300`，完整錄音檔使用 HTTP `12301`。需要 Python 3.10+ 與 `ffmpeg`（macOS：`brew install ffmpeg`；Ubuntu/Debian：`sudo apt install ffmpeg python3-venv`）。

```bash
git clone https://github.com/nomily-ai/nomily-app.git
cd nomily-app/examples/local-asr-server
python3 -m venv .venv && source .venv/bin/activate
pip install -r nomily_local_asr/requirements.txt
python -m nomily_local_asr --host 0.0.0.0 --port 12300 --http-port 12301 --model small --lang auto
```

首次執行會下載 Whisper 模型。完整的本機測試、連接埠與防火牆說明見[本機 ASR 參考指南](examples/local-asr-server/README.md)。也可將[英文 AI Agent 部署提示詞](examples/local-asr-server/AI_AGENT_SETUP_PROMPT.md)複製給執行在該電腦上的 Agent，完成引導式安裝。

### 2. 使用本機 Ollama 產生摘要

從 [ollama.com/download](https://ollama.com/download/) 安裝 Ollama，再下載模型：

```bash
ollama pull qwen3:8b
OLLAMA_HOST=0.0.0.0:11434 ollama serve
```

若 Ollama 由桌面 App 或服務管理器啟動，請將 `OLLAMA_HOST` 設為 `0.0.0.0:11434` 後重啟。這會讓區域網路裝置可連線，但不會自動加入驗證機制。

### 3. 取得電腦 IP，填入手機 App

手機與電腦必須連上同一個 Wi-Fi：

```bash
# macOS
ipconfig getifaddr en0
# Linux
hostname -I
```

若輸出為 `192.168.1.20`，請在手機 App 中填寫：

| Nomily AI 頁面 | 欄位 | 輸入內容 |
| --- | --- | --- |
| **Settings -> ASR providers -> Local ASR Server** | Host | `192.168.1.20` |
| | Port | `12300` |
| **Settings -> LLM providers -> Ollama** | Endpoint URL | `http://192.168.1.20:11434` |
| | Model | `qwen3:8b`（或按 Verify 後回傳的模型） |

勿在手機填入 `localhost` 或 `127.0.0.1`，它們指向手機本身而非電腦。App 會自動將完整錄音送往 `12301`；僅在服務執行時才允許區域網路連入 `12300`、`12301` 與 `11434`。

## 錄音輸入支援

| 輸入來源 | 目前原始碼狀態 | 說明 |
|---|---|---|
| Vobot V05E 錄音器 | 兩個用戶端均已實作 | 主要 BLE 錄音輸入；相容性仍取決於實際測試裝置和韌體。[在 Amazon 查看](https://www.amazon.com/dp/B0HHGWYS6J?maas=maas_adg_7561A19815A1FBF370F5F7E1AAD78D3E_afap_abs&ref_=aa_maas&tag=maas) |
| Apple Watch 麥克風 | `nomily-ios` 已實作 | watchOS 夥伴可在手錶上錄音，並將錄音傳回已配對的 iPhone 用戶端。 |
| iPhone 中已有的音訊檔案 | `nomily-ios` 已實作 | 匯入檔案後進入錄音庫、轉錄與摘要流程；這是檔案匯入功能，不構成裝置接入聲明。 |
| 其他錄音器型號 | 無公開相容性聲明 | 可以錄音或具備藍牙能力，不代表 Nomily 支援該裝置。 |
| Android Watch 夥伴 | 未發布 | 不應從 Android App 原始碼推斷 Wear OS 用戶端。 |

<p align="center">
  <img src="media/diagrams/recording-input-support.svg" width="900" alt="Nomily AI 錄音輸入支援與未來裝置界線">
</p>

在假定某個錄音器已被支援前，請先查看可擴充的[裝置相容矩陣](media/devices/README.md)。

## Nomily AI App

| 轉錄 | 摘要 | 心智圖 | ASR 設定 | LLM 設定 | 設定 |
|---|---|---|---|---|---|
| <img src="media/nomily-ai-transcript.png" alt="Nomily AI App 錄音波形與轉錄文字" width="120"> | <img src="media/nomily-ai-summary.png" alt="Nomily AI App 錄音摘要" width="120"> | <img src="media/nomily-ai-mind-map.png" alt="Nomily AI App 根據會議產生的心智圖" width="120"> | <img src="media/nomily-ai-asr.png" alt="Nomily AI App ASR 服務商設定" width="120"> | <img src="media/nomily-ai-llm.png" alt="Nomily AI App LLM 服務商設定" width="120"> | <img src="media/nomily-ai-settings.png" alt="Nomily AI App 設定頁" width="120"> |

這些目前的 App 預覽完整展示 Nomily 的流程：轉錄、摘要、心智圖、ASR、LLM 與設定。各平台的建置說明仍以對應的原生用戶端儲存庫為準。截圖使用非敏感測試內容；重複使用產品圖片或品牌素材前請查看 [`media/README.md`](media/README.md)。

## Apple Watch 夥伴

### Watch 預覽

| Watch 錄音庫 | Recap 摘要 | 錄製中 |
|---|---|---|
| <img src="media/nomily-watch-home.png" alt="Nomily Apple Watch 錄音庫" width="220"> | <img src="media/nomily-watch-recap.png" alt="Nomily Apple Watch 的 Recap 摘要與重點" width="220"> | <img src="media/nomily-watch-recording.png" alt="Nomily Apple Watch 正在錄製" width="220"> |

這些 Apple Watch 預覽均使用英文的非敏感示範內容。

在已配對 iPhone 安裝 Nomily AI 後，依以下方式安裝 Watch 夥伴：

1. 開啟 iPhone 的 **Watch** App，並捲動到 **可用 App**。
2. 找到 **Nomily AI**，點擊 **安裝**。
3. 在 iPhone 的 Nomily AI 內開啟 **Settings → Apple Watch**，確認顯示 **Installed**。
4. 未攜帶 V05E 時，在 Apple Watch 開啟 Nomily AI 錄音；錄音會同步回 iPhone 的 Nomily AI，用於轉錄、整理和摘要。

| 從 Watch App 安裝 | 在 Nomily AI 設定中確認 | 在 Apple Watch 錄音 |
|---|---|---|
| <img src="media/apple-watch-install-nomily-ai.png" alt="iPhone Watch App 中 Nomily AI 的安裝按鈕" width="250"> | <img src="media/apple-watch-settings.png" alt="Nomily AI 設定顯示 Apple Watch 已安裝" width="250"> | <img src="media/apple-watch-recording.png" alt="Nomily AI 在 Apple Watch 上準備錄音" width="250"> |

### 計畫中或未發布

| 項目 | 狀態 |
|---|---|
| 其他錄音器型號與協定 | 僅在相關韌體完成測試後才會確認相容性。 |
| Android Watch 夥伴 | 未發布。 |
| 選用自託管同步與 MCP（52 工具） | 已隨 [`self-host/`](self-host/README.md) 提供，支援 `POST /v1/mcp` 接入 Claude Desktop / Cursor / Codex。 |
| 無需 Key 的線上展示 | 固定資料預覽已在 [Geekis.com/demo](https://geekis.com/demo/) 上線；不會上傳音訊、呼叫 ASR 或 LLM 服務，也不會儲存 Key。 |

## 儲存庫關係

| 儲存庫 | 角色 | 關係 |
|---|---|---|
| **nomily-app** | 專案入口、跨專案文件、授權、預覽素材，以及選用的自託管伺服器端（`self-host/`） | 從這裡開始；本儲存庫本身不包含可安裝的行動用戶端。 |
| [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios) | iPhone 與 Apple Watch 的 SwiftUI 用戶端 | 有獨立原生專案、建置說明與 Issue 追蹤。 |
| [`nomily-android`](https://github.com/Nomily-Ai/nomily-android) | Android Kotlin / Jetpack Compose 用戶端 | 有獨立原生專案、建置說明與 Issue 追蹤。 |

## 建置與專案結構

用戶端共享產品概念與協定預期，但屬於獨立的原生實作。選擇建置路徑前，請先閱讀對應儲存庫：

```text
nomily-app/       專案說明、授權、公開預覽素材
nomily-ios/       iOS App、Watch 夥伴、BLE / ASR / 本機錄音庫模組
nomily-android/   Android App，以及協定、加密、音訊、ASR、LLM 核心模組
```

| 目標 | 從這裡開始 |
|---|---|
| 建置 iPhone 或 Apple Watch | [`nomily-ios`](https://github.com/Nomily-Ai/nomily-ios)：macOS、Xcode 15+ 與實體 iPhone；Apple Watch 可選。 |
| 建置 Android | [`nomily-android`](https://github.com/Nomily-Ai/nomily-android)：JDK 21、Android Studio 或 Gradle 與實體 Android 手機。 |
| 回報缺陷 | 在受影響的原生用戶端儲存庫建立 Issue，並提供去識別化的重現步驟。 |
| 取得支援或回饋入口儲存庫問題 | 查看 [SUPPORT.md](SUPPORT.md)，或寄信至 [nomily@geekis.com](mailto:nomily@geekis.com)。 |
| 查看條款 | 閱讀 [Nomily Small Team License](LICENSE)。 |

## 授權

原始碼使用 [Nomily Small Team License 1.0.0](LICENSE)。個人使用以及 10 人及以下團隊可使用；更大團隊需要另行取得付費授權。商業授權請聯絡 <nomily@geekis.com>。這是一份原始碼可用授權，並非 OSI 批准的開源授權。

[`media/`](media/) 中的品牌素材不包含在該授權內，詳見 [`media/README.md`](media/README.md)。

## 社群與安全

### 加入 Nomily AI Discord 社群

在 [Nomily AI Discord 社群](https://discord.gg/uQFj3Rfv54) 詢問設定問題、分享回饋，並與其他 Nomily 使用者交流。

提交改動前請閱讀 [CONTRIBUTING.md](CONTRIBUTING.md)。一般支援請查看 [SUPPORT.md](SUPPORT.md)。
安全漏洞請依照 [SECURITY.md](SECURITY.md) 私密回報，不要公開提交 Issue。

## Star 歷史

[![Star History Chart](https://api.star-history.com/svg?repos=nomily-ai/nomily-app&type=date&legend=top-left)](https://www.star-history.com/#nomily-ai/nomily-app&type=date&legend=top-left)
