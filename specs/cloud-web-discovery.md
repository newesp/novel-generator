# 雲端 Web 版開發訪談與接續紀錄

更新：2026-09-11。狀態：grill-with-docs 訪談中；不是已完成 spec，尚未進入 to-spec／to-tickets／implement。

## 已確認範圍

- 公開 Google 登入，任何 Google 帳號均可使用，不採邀請名單。
- 採 Vercel＋Supabase Auth／Postgres，保留 React／Vite。Web 需連線保存，跨裝置登入讀取自己的資料。
- 桌面版維持本機資料；Web 與本機必須能透過 JSON 雙向搬移小說資料，不做桌面自動同步。
- 第一版包含書本、大綱、角色、章節、Wiki、版本、Multi-Agent 與文字匯出；圖片／影片生成及媒體雲端同步留待後續。
- 先支援常用雲端 LLM provider，限制允許連線的目標；不納入本機 Ollama／ComfyUI。具體 provider／公開 Base URL 尚待列出。
- 每人使用自己的 API Key、自付模型費用。使用者接受後端保存、替換／刪除且不回傳原文的方向，但正在確認營運者能否取得 Key；不得將「營運者不可解密」視為已承諾能力。
- 後续開發須持續記錄進度，供未來 task 接續。

## 已查明的現況

- `src/lib/storage/index.ts` 現在選擇 Dexie／Tauri SQLite，尚無帳號雲端 adapter。
- `src/types/index.ts` 的 Project 尚無使用者擁有者欄位；Chapter 以 projectId 關聯書本。
- `src/lib/storage/types.ts` 提供 StorageAdapter、StorageBundle 與原子 replaceAll；settings 不在該備份介面範圍。
- `src/stores/settingsStore.ts` 使用本機持久化；Profile 目前含 apiKey。
- `src/lib/llm.ts` 的瀏覽器文字請求走 `/llm-proxy`，目前只有 Vite 開發代理。
- `docs/agents/` 的 issue-tracker、triage-labels、domain 指引缺失，未找到搬移替代；到發布 tracker 前須補足必要流程資訊。GitHub Issues 作為 PRD／Issues 的方向已由 AGENTS.md 指定。

## 待訪談決策

- 解釋營運者解密能力後，確認 API Key 託管的信任邊界。
- 公開服務的使用配額、並行生成與營運成本範圍。
- 分頁關閉後的生成生命週期。
- 多分頁／多裝置同時修改的衝突行為。
- JSON 匯入範圍、同 ID 衝突及媒體／憑證邊界。
- 刪除帳號／資料的使用者操作與保留範圍。
- 首批支援的 provider／Base URL。

## 接續方式

1. 完成 grilling 設計樹，將使用者已確認與待確認項目分開記錄。
2. 取得共同理解確認，再依使用者指定的 to-spec → to-tickets → implement 流程。
3. 各 ticket 保留狀態、commit、驗證證據、外部設定與未完成項目；目前只有文件決策，沒有登入、雲端保存、部署或真實整合驗證。

相關決策：`docs/adr/0002-online-cloud-library-with-manual-local-transfer.md`。
