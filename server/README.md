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
