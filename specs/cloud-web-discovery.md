# 雲端 Web 版開發訪談與接續紀錄

更新：2026-09-11。狀態：grill-with-docs 訪談中；不是已完成 spec，尚未進入 to-spec／to-tickets／implement。

## 已確認範圍

- 僅允許指定 Google 帳號使用，採允許名單；此決策取代第一輪的公開登入，原因是控制使用量與營運費用。
- 採 Vercel Hobby（免費）＋Supabase Free 的 Auth／Postgres，保留 React／Vite；本次不升級付費方案。Web 需連線保存，跨裝置登入讀取自己的資料。
- 桌面版維持本機資料；Web 與本機必須能透過 JSON 雙向搬移小說資料，不做桌面自動同步。
- 第一版包含書本、大綱、角色、章節、Wiki、版本、Multi-Agent 與文字匯出；圖片／影片生成及媒體雲端同步留待後續。
- 至少支援 Claude、OpenAI、Gemini、Grok，並希望透過通用設定涵蓋更多供應商；採 Claude／Gemini 原生格式及 OpenAI-compatible 擴充。由營運者在後端設定維護 Google 帳號與 provider 主機允許名單，第一版不做管理後台。不承諾任意協定都可相容。
- 每人使用自己的 API Key、自付模型費用。已接受生成請求期間讓代理短暫接觸 Key 明文，但後端不得將 Key 持久保存至資料庫、日誌或備份；不承諾營運者技術上無法取得。Key 預設只在當次分頁記憶體使用，可選密碼加密記住此裝置；非機密 Profile 跨裝置同步，Key 在不同裝置需重新設定。Passkey 解鎖留待後續。
- 不承諾關閉分頁後繼續生成；保存已完成步驟，重新登入後由使用者決定恢復。供應商已接受的請求可能仍完成並計費。
- 多分頁／多裝置修改採版本衝突偵測，保留未存草稿並提示比較處理，不默默覆蓋。
- 雲端 JSON 匯入新增為副本，重建 ID 與內部關聯，保留既有書庫；重複匯入會新增副本。本機既有 replace 匯入語義須於介面清楚說明。
- 第一版保證文字、版本、Wiki、生成紀錄雙向搬移；含媒體的備份需說明限制並明確選擇文字匯入，不靜默丟棄後宣稱完整還原。
- 提供刪除帳號／資料功能。已確認使用者自行下載的 JSON 由本人管理，刪帳清除線上資料、平台備份依保留期限淘汰，從舊備份復原時重新套用已確認的刪除紀錄；已選免費方案，不能承諾 Pro 的每日／7 天復原保障。是否首版另建自管營運備份仍待確認。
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

- 免費方案下的備份範圍：首版先用使用者 JSON 手動備份，或另建加密自管備份（儲存目的地、存取與保留期限需另外確認）。每日保留 7 天仍是未採納提案，不是既定承諾。
- 是否採每日 Vercel Cron 資料庫健康檢查以降低 Supabase 低活動暫停機率；使用者目前要求評估，尚未授權建立實際排程。
- 實際 Google 帳號與額外 provider 主機名單在設定階段提供，不影響目前規格訪談。
- 設定與 API Key 備份／匯入相容性，於 Key 保存方案確認後追問。

## 後續 TODO（不屬於第一版完成條件）

- [ ] 背景生成工作：關閉分頁後繼續執行、狀態追蹤與重新連線。
- [ ] 背景生成的重複請求防護、取消能力與供應商計費邊界。
- [ ] 配合背景生成重新評估本機 Key 的可用性；不能假設可直接沿用本機解鎖狀態。
- [ ] 圖片／影片生成、媒體雲端保存與完整跨端封存搬移。
- [ ] 桌面雲端同步與離線雙向同步，另立需求後開發。
- [ ] Passkey／WebAuthn PRF 解鎖，先驗證瀏覽器與驗證器相容性。

## 免費方案可用性評估（2026-09-11）

- Supabase 官方說明 Free 專案會依過去 7 天資料庫活動判斷是否暫停；每天幾次使用者資料庫請求通常足夠，但沒有承諾固定一次 ping 一定能防止暫停。單純開啟 Vercel 頁面不等同資料庫活動。
- 可採一個每日 Vercel Cron 呼叫受保護的健康檢查端點，對專用非機密資料做少量實際讀取、保存有限狀態，不新增無限假資料、不存取小說或 LLM Key。這是健康檢查與降低暫停機率的提案，不是永不暫停保證。
- Vercel Hobby Cron 支援每日執行，時間精度不是準點保證，且計入 Function 使用量。不能透過本站內部／Supabase 內部排程承諾暫停後自動恢復。
- 暫停與刪除不同；若已暫停，由營運者依 Supabase Dashboard 的 Resume 流程恢復。應保留服務暫時不可用提示、未保存內容與操作重試，避免將連線故障顯示為空書庫。
- 官方來源：https://supabase.com/docs/guides/platform/free-project-pausing 、https://vercel.com/docs/cron-jobs/usage-and-pricing 、https://supabase.com/docs/guides/platform/backups 。尚無實際專案、排程或恢復驗證。

## 參考與信任邊界

- 瀏覽器可使用 Web Crypto 的密碼衍生金鑰與 AES-GCM 保存本機密文；密碼／解密金鑰不應與密文一起持久保存。詳見 https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey 。此為提案，尚非實作。
- Supabase 平台備份是專案／資料庫層級並依方案保留，不能把刪除單一帳號等同於逐一改寫既有平台備份。詳見 https://supabase.com/docs/guides/platform/backups 。本次採 Free，官方建議自行匯出並保留異地備份，不能套用 Pro 的可存取每日備份承諾。
- 本機加密主要保護尚未解鎖的持久資料；網站程式在使用 Key 時仍接觸明文，不保證抵禦惡意前端更新或受控裝置。若代理轉發 Key，後端在該請求期間亦可接觸明文。
- Key 已採僅當次分頁記憶體使用（不另設解鎖密碼）＋可選密碼加密記住本機；後續再評估 WebAuthn PRF 解鎖。Google 登入本身不會提供本機解密密碼，不能以 Email／userId 作為解密秘密。
- 最小化機密保存與明確區分資料竊取／執行中攻擊： https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html 。PRF 可衍生加密材料，但須確認瀏覽器與驗證器支援： https://developer.mozilla.org/en-US/docs/Web/API/Web_Authentication_API/WebAuthn_extensions 。尚未承諾支援指紋／Windows Hello 解鎖。

## 接續方式

1. 完成 grilling 設計樹，將使用者已確認與待確認項目分開記錄。
2. 取得共同理解確認，再依使用者指定的 to-spec → to-tickets → implement 流程。
3. 各 ticket 保留狀態、commit、驗證證據、外部設定與未完成項目；目前只有文件決策，沒有登入、雲端保存、部署或真實整合驗證。

相關決策：`docs/adr/0002-online-cloud-library-with-manual-local-transfer.md`。
