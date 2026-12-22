# Find UR Home

首頁 https://fu-cheng.github.io/Find-UR-Home/ 是台灣地圖：點縣市看行政區，紅色是已支援的區，點下去進到那一區的頁面。

- 新增支援的區：在 `home/areas.js` 加一筆，地圖顏色和清單會自動更新
- `index.html`、`home/`：首頁。界線由 `tools/taiwan.py` 從 taiwan-atlas 2021.9.20（MIT，原始資料為內政部鄉鎮市區界線）產生，離島位置為示意
- `icon.svg`、`icon-192.png`、`apple-touch-icon.png`：網站圖示

# 板橋設施地圖（banqiao/map/）

在板橋的平面地圖上走走，看看身邊有哪些加分的設施、哪些需要留意。

## 玩法
- 開場選一個捷運站當起點：板南線（亞東醫院、府中、板橋、新埔、江子翠）或環狀線（板新、板橋、新埔民生）；左上角「換站」可以隨時換
- 畫面像 RPG 小鎮的俯視圖（顏色取自 True Form）：寬馬路、人行步道、公園樹木、學校操場、建築方塊
- 只能沿著馬路和步道走。電腦：方向鍵或 WASD，按住 Shift 跑；手機：左下角搖桿。到路口會轉向最接近你推的方向，遇到死巷會自己繞路；點地圖會沿最短的街道路線走過去
- 估價頁估過的板橋房子會以 🏠 標在地圖上，點開看開價、估價和區間，可以「走到這裡」或刪除；估價頁的「在地圖上看」會用 `#home=<id>` 直接打開那一間
- 右側（手機是下方）列出 300 m／500 m／1 km 內的設施，點一下會在地圖上找到它。加分設施用沿街走路的距離（橘色是範圍內走得到的街道）；留意設施用直線距離（紅色虛線圈），因為電塔、殯葬、加油站的影響不看路
- 上方的標籤可以開關每一類設施
- 「看附近在售的房子」：選型態、屋齡、房數、樓層、車位，再按 591、信義房屋、永慶房屋，在該網站打開板橋的在售物件（不抓取，只連結）

## 設施
- 加分：捷運站、公園、學校、圖書館、醫院、超市百貨、市場夜市、運動場館、警察消防
- 留意：變電所・高壓電塔・高壓線、加油站、殯葬、宮廟、垃圾回收場、KTV 卡拉OK、工廠工業區

## 資料
- 設施、公園學校範圍、高壓線、里界、路名：Overture Maps（含 © OpenStreetMap contributors，ODbL），可能有遺漏或過時
- 底圖：自己畫的（`rpg.js`），道路、水域、綠地來自 data/base.json（© OpenStreetMap contributors），建築來自 Overture Maps（data/bld.json）
- 實價登錄不顯示在地圖上，之後放進估價演算法

## 檔案
以下路徑都在 `banqiao/map/` 裡（`tools/` 除外）。
- `index.html`、`style.css`、`app.js`：網頁；`rpg.js`：RPG 風格底圖
- `data/fac.json`：設施；`data/villages.json`：里界；`data/roads.json`：路名；`data/banqiao.json`：板橋區界；`data/base.json`：道路、水域、綠地；`data/bld.json`：建築輪廓（`tools/bld.py` 產生）
- `data/walk.json`：板橋可步行路網，保留彎道（不含國道、快速道路與匝道），`tools/walk.py` 產生，人物只能走在上面，估價那邊要算走路距離也可以共用
- `tools/fac.py`：從 Overture Maps 產生 `data/fac.json` 的腳本
- 之前的 3D 版本在 git 歷史裡（commit 5753c37）

## 合理房價估算（zhubei/、banqiao/）
- 網址：https://fu-cheng.github.io/Find-UR-Home/zhubei/ 和 https://fu-cheng.github.io/Find-UR-Home/banqiao/
- 選物件頁的截圖（或貼上文字），在自己的裝置上辨識文字、自動填表並估出合理總價；圖片不會上傳
- `avm/`：兩頁共用的程式。`app.js` 頁面、`engine.js` 估價、`listing.js` 把辨識出的文字整理成欄位、`ocr/` 文字辨識
- 各區的 `data/`：由內政部實價登錄訓練的模型、成交和門牌（門牌：Overture Maps）
- 文字辨識：PP-OCRv5 mobile 模型（PaddleOCR，Apache-2.0）和 ONNX Runtime Web 1.24.3（MIT）
- `data/hist.json`：2012 年 8 月以後的實價登錄成交，用樓層和坪數找同一戶的前次成交
- `data/extra.json`：學區（新北市、新竹縣 115 學年度公告）、嫌惡設施（Overture Maps／OpenStreetMap）、板橋的使用執照與營造廠等級（新北市政府資料開放平臺）
- `data/route.json`：每個門牌沿路網到車站、學校（走路）和竹科、交流道、西門（開車）的距離，由 Overture Maps 路網算出
- `data/comm.json`：同社區的門牌，用建築完成日相同、門牌相連判斷

### 截圖核對與預售屋
- 截圖讀完直接填表並估價；`avm/app.js` 的 `judge` 自動核對，只有有疑問的欄位在表格裡標紅並附截圖片段。截圖只留在使用者的裝置。
- `avm/listing.js` 用「總價 ÷ 建坪」和「（總價 − 車位價）÷（建坪 − 車位坪）」兩種單價驗算開價，並核對坪數加總。
- `data/pre.json`：預售建案的實價登錄成交（不含解約），位置標 `rough` 的是用整條路的中點。
- `data/ev.json`：新聞報導過的死亡事件，人工整理，只收報導有寫路名的，欄位是路名、日期、種類、媒體、連結。報導對不到社區，頁面一律標「不確定是不是這個社區」。不放當事人資料。
- `data/name.json`：社區名稱 → 門牌。來源是預售登錄的案名（用簽約日期、總價、樓層對到門牌）和 Overture／OpenStreetMap 的大樓名稱，對不到就留空。
- 估過的房子存在使用者瀏覽器的 localStorage（`fuh.homes.v1`，由 `avm/app.js` 的 `keep` 寫入，`banqiao/map/` 讀取），不上傳、不進 repo。

## 新建案（new/）
- 網址：https://fu-cheng.github.io/Find-UR-Home/new/#banqiao 和 #zhubei。列出建商或代銷正在賣的預售屋和新成屋
- 自動更新：`.github/workflows/newcase.yml` 每月 2、12、22 日執行，資料有變才推送。下載失敗、日期倒退或筆數突然變少時不寫入，頁面維持舊資料，GitHub 會寄失敗通知
- 新增地區：在 `new/areas.json` 加一筆（`file` 是實價登錄的縣市代碼），並在 `home/areas.js` 加連結
- 手動更新：`python3 -I tools/newcase.py` 重新下載並產生 `new/data/<區>.json`（只用標準函式庫）。建案備查每月 1 日更新，成交每月 1、11、21 日更新
- 資料：內政部不動產交易實價查詢服務網的預售備查建案、預售屋成交、買賣成交。沒有建商現在的開價
- 分類：最新開案＝近一年開案；預售中＝近半年還有簽約；新成屋＝近一年完工或完工後近一年有 3 戶以上成交；半年沒新簽約＝其他還有未登錄戶數的預售案。未登錄 3% 以下視為賣完，不列出
- 完工後的成交用「這一戶沒有更早紀錄」判斷，可能混入少數轉賣
- 檔案裡缺字的案名用 `tools/newcase.py` 的 `SHOW`、`ALIAS`、`DOOR` 對照
