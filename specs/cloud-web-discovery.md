# 雲端 Web 版開發訪談與接續紀錄

更新：2026-09-11。狀態：grill-with-docs 訪談中；不是已完成 spec，尚未進入 to-spec／to-tickets／implement。

## 已確認範圍

- 僅允許指定 Google 帳號使用，採允許名單；此決策取代第一輪的公開登入，原因是控制使用量與營運費用。
- 採 Vercel＋Supabase Auth／Postgres，保留 React／Vite。Web 需連線保存，跨裝置登入讀取自己的資料。
- 桌面版維持本機資料；Web 與本機必須能透過 JSON 雙向搬移小說資料，不做桌面自動同步。
- 第一版包含書本、大綱、角色、章節、Wiki、版本、Multi-Agent 與文字匯出；圖片／影片生成及媒體雲端同步留待後續。
- 至少支援 Claude、OpenAI、Gemini、Grok，並希望透過通用設定涵蓋更多供應商。現有 OpenAI-compatible 自訂 Profile 可作擴充基礎；自訂主機的管理方式尚待定案，不承諾任意協定都可相容。
- 每人使用自己的 API Key、自付模型費用。使用者提出改成本機加密保存、後端不保存機密，取代先前後端託管方向；代理是否可在請求期間接觸明文、解鎖方式與跨裝置重設尚待確認。不得將「不持久保存」誤寫成「營運者無法取得」。
- 不承諾關閉分頁後繼續生成；保存已完成步驟，重新登入後由使用者決定恢復。供應商已接受的請求可能仍完成並計費。
- 多分頁／多裝置修改採版本衝突偵測，保留未存草稿並提示比較處理，不默默覆蓋。
- 雲端 JSON 匯入新增為副本，重建 ID 與內部關聯，保留既有書庫；重複匯入會新增副本。本機既有 replace 匯入語義須於介面清楚說明。
- 第一版保證文字、版本、Wiki、生成紀錄雙向搬移；含媒體的備份需說明限制並明確選擇文字匯入，不靜默丟棄後宣稱完整還原。
- 提供刪除帳號／資料功能。使用者希望自行選擇保留或刪除備份；尚待釐清這是下載的 JSON 或雲端平台備份，不承諾可從共用平台快照單獨移除一位使用者。
- 後续開發須持續記錄進度，供未來 task 接續。

## 已查明的現況

- `src/lib/storage/index.ts` 現在選擇 Dexie／Tauri SQLite，尚無帳號雲端 adapter。
- `src/types/index.ts` 的 Project 尚無使用者擁有者欄位；Chapter 以 projectId 關聯書本。
- `src/lib/storage/types.ts` 提供 StorageAdapter、StorageBundle 與原子 replaceAll；settings 不在該備份介面範圍。
- `src/lib/backup.ts` 目前只支援全書庫 replace；JSON 會攜帶內嵌 data URL 圖片，但不會讀取本機媒體 path 的 binary。雲端新增副本行為尚未實作。
- `src/lib/settings-backup.ts` 是獨立設定備份，可選擇包含 Key；新的本機加密 Key 與設定備份邊界尚待設計。
- `src/stores/settingsStore.ts` 使用本機持久化；Profile 目前含 apiKey。
- `src/lib/llm.ts` 的瀏覽器文字請求走 `/llm-proxy`，目前只有 Vite 開發代理。
- `docs/agents/` 的 issue-tracker、triage-labels、domain 指引缺失，未找到搬移替代；到發布 tracker 前須補足必要流程資訊。GitHub Issues 作為 PRD／Issues 的方向已由 AGENTS.md 指定。

## 待訪談決策

- 本機加密 Key 的解鎖方式、是否允許代理短暫接觸明文，以及非機密 Profile 跨裝置同步而 Key 需重新設定的行為。
- 使用者自行備份與雲端災難復原備份的刪除邊界。
- 自訂 provider 主機的允許名單管理方式。
- 指定 Google 帳號允許名單的管理方式；實際名單與外部環境在設定階段提供。
- 設定與 API Key 備份／匯入相容性，於 Key 保存方案確認後追問。

## 後續 TODO（不屬於第一版完成條件）

- [ ] 背景生成工作：關閉分頁後繼續執行、狀態追蹤與重新連線。
- [ ] 背景生成的重複請求防護、取消能力與供應商計費邊界。
- [ ] 配合背景生成重新評估本機 Key 的可用性；不能假設可直接沿用本機解鎖狀態。
- [ ] 圖片／影片生成、媒體雲端保存與完整跨端封存搬移。
- [ ] 桌面雲端同步與離線雙向同步，另立需求後開發。

## 參考與信任邊界

- 瀏覽器可使用 Web Crypto 的密碼衍生金鑰與 AES-GCM 保存本機密文；密碼／解密金鑰不應與密文一起持久保存。詳見 https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey 。此為提案，尚非實作。
- Supabase 平台備份是專案／資料庫層級並依方案保留，不能把刪除單一帳號等同於逐一改寫既有平台備份。詳見 https://supabase.com/docs/guides/platform/backups 。實際方案未選定。
- 本機加密主要保護尚未解鎖的持久資料；網站程式在使用 Key 時仍接觸明文，不保證抵禦惡意前端更新或受控裝置。若代理轉發 Key，後端在該請求期間亦可接觸明文。

## 接續方式

1. 完成 grilling 設計樹，將使用者已確認與待確認項目分開記錄。
2. 取得共同理解確認，再依使用者指定的 to-spec → to-tickets → implement 流程。
3. 各 ticket 保留狀態、commit、驗證證據、外部設定與未完成項目；目前只有文件決策，沒有登入、雲端保存、部署或真實整合驗證。

相關決策：`docs/adr/0002-online-cloud-library-with-manual-local-transfer.md`。
