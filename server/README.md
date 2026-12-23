# 在你自己的電腦上跑 Find UR Home（含登入）

```
cd ~/Find-UR-Home
node server/server.js
```

- 打開 http://localhost:8080/login/ ，同一個 Wi‑Fi 的手機用畫面上印出的網址。
- 帳號存在 `~/Find-UR-Home-data/users.json`，每個人的資料（看過的房子、排序、註解、地圖設定）存在 `~/Find-UR-Home-data/data/<帳號>.json`。這個資料夾不在 repo 裡，不會上傳到 GitHub。
- 密碼用 scrypt 加鹽後才存，看不到原文。同一支手機號碼只能註冊一次。
- 登入後，網頁原本存在手機瀏覽器的資料會先合併上來，然後從手機刪掉；之後都只存在這台電腦。
- 要換資料夾或連接埠：`FUH_DATA=/某處 PORT=9000 node server/server.js`
- 需要 Node.js 18 以上，不用安裝其他套件。

## 線上房仲「凹凹」（只給自己用）

- 用這台 Mac 上已登入的 Claude Code 回答，算進自己的 Claude 訂閱用量，不用 API 金鑰。先在終端機執行 `claude` 登入一次。
- 開啟：`node server/agent-setup.js [手機號碼]`；關掉：`node server/agent-setup.js off`。不用重開伺服器，重新整理網頁就會生效。
- 卡片上的「讓凹凹上網查這間」按了才會查（`/api/agent/look`），每間只查一次，算一題，實際用量約是上網問題的三倍。`server/search-guard.js` 在每次搜尋前強制排除 591、信義和永慶。
- 檢查這台 Mac 能不能用：`node server/agent-check.js`（真的問四題、上網查一間，也會檢查有沒有附結論）。
- 只能開給一個帳號，就是這個 Claude 訂閱的主人。[Anthropic 的規定](https://code.claude.com/docs/en/legal-and-compliance)不准用個人訂閱替別人回答，要開放給其他人得改用 API 金鑰。
- 對話存在 `~/Find-UR-Home-data/chats/<帳號>/`，每間房子一個檔。每天最多 80 題。
- 每次回答都附一段最多 3 行的結論，存進這間房子的筆記（`fuh.homes.v1` 的 `sum`），清除對話時一起清掉。
- Claude 在這裡只能上網搜尋，和用 `server/house-mcp.js` 查這個 repo 裡的實價登錄；不能執行指令，也不能讀寫檔案。
- `avm/agent.js` 是對話視窗，由 `login/sync.js` 在主人的帳號登入時才載入。GitHub Pages 上的網站沒有這個功能，按鈕是「帶去問 Claude」。
