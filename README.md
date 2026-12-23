# Find UR Home

首頁 https://fu-cheng.github.io/Find-UR-Home/ 是台灣地圖：點縣市看行政區，紅色是已支援的區，點下去進到那一區的頁面。

- 新增支援的區：在 `home/areas.js` 加一筆，地圖顏色和清單會自動更新
- `index.html`、`home/`：首頁。界線由 `tools/taiwan.py` 從 taiwan-atlas 2021.9.20（MIT，原始資料為內政部鄉鎮市區界線）產生，離島位置為示意
- `icon.svg`、`icon-192.png`、`apple-touch-icon.png`：網站圖示

# 板橋設施地圖（banqiao/map/）

在板橋的平面地圖上走走，看看身邊有哪些加分的設施、哪些需要留意。

## 用法
- 打開會直接對到你在估價頁查過的板橋物件（🏠，旁邊是估價）；沒有的話顯示整個板橋。右上「查過的物件」可以再對回全部
- 每個物件標記右上角有 ✕ 可以直接移除，誤按的話畫面上方會出現「復原」
- 點物件、設施或地圖任一點，按「從○○站走過來」：角色會從最近的捷運、台鐵或高鐵站沿著馬路走過去，並顯示步行距離和分鐘（每分鐘 80 公尺）；其他車站也列出來可以選，超過 2.5 公里只寫距離。角色不能手動操作，拖曳或縮放地圖時不會動
- 下方（電腦是右側）列出角色身邊 300 m／500 m／1 km 內的設施：加分設施用沿街走路的距離（橘色是走得到的街道），留意設施用直線距離（紅色虛線圈）
- 「🏗 新建案」：讀新建案頁的資料（`new/data/<區>.json` 的 id、x、y、rough），點開看案名、狀態、簽約單價、總價、戶數，也能從車站走過去；rough=1 標「大約位置」；按鈕可以開關這一層；`#case=<id>` 直接打開一個建案
- 上方的標籤可以開關每一類設施；「看附近在售的房子」連到 591、信義、永慶（不抓取，只連結）
- 畫面是 RPG 小鎮風格的俯視圖（顏色取自 True Form）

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
- `data/walk.json`：板橋可步行路網，保留彎道（不含國道、快速道路與匝道），`tools/walk.py` 產生，角色沿著它走，估價那邊要算走路距離也可以共用
- `tools/fac.py`：從 Overture Maps 產生 `data/fac.json` 的腳本
- 之前的 3D 版本在 git 歷史裡（commit 5753c37）

## 合理房價估算（zhubei/、banqiao/）
- 網址：https://fu-cheng.github.io/Find-UR-Home/zhubei/ 和 https://fu-cheng.github.io/Find-UR-Home/banqiao/
- 選物件頁的截圖（或貼上文字），在自己的裝置上辨識文字、自動填表並估出合理總價；圖片不會上傳
- `avm/`：兩頁共用的程式。`app.js` 頁面、`engine.js` 估價、`listing.js` 把辨識出的文字整理成欄位、`ocr/` 文字辨識
- `avm/brief.js`：「帶去問 Claude」。把這間的估價、成交、學區、嫌惡設施和建商整理成文字，連同提問一起複製，使用者自己貼到 Claude；網頁不呼叫 AI，也不留對話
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
- 估過的房子存在使用者瀏覽器的 localStorage（`fuh.homes.v1`，由 `avm/app.js` 的 `keep` 寫入，`banqiao/map/` 讀取），不上傳、不進 repo。不同瀏覽器和主畫面圖示各存各的。估價頁把同一區的排成一排左右滑，每筆另有 `vote`（1、-1、0）、`note`、`sum`（凹凹對話的結論）、`mt`（評價或註解的修改時間）、`form`（表格內容，用來重算）、`pos`／`pt`（自己排的順序和排的時間）。`<區>/#home=<id>` 會翻到那一間。備份按鈕平常不顯示，網址加 `#backup` 才會出現；匯出的備份是同樣格式的 JSON，各區都包含。

## 萬華（wanhua/）
- 估價頁和板橋、竹北共用 `avm/`，設施地圖共用 `banqiao/map/` 的程式，只在頁面裡用 `window.MAPAREA` 換設定，資料在 `wanhua/map/data/`
- 模型用萬華、中正、大同三區的成交訓練，準度只算萬華：2026 年 5 月以後 162 筆，誤差中位數 5.4%
- 學區是臺北市 115 學年度公告。使用執照來自臺北市資料大平臺（民國 90 年以後，沒有起造人），建商只有能用建照號碼對到內政部預售備查的才有

## 大安、士林、中正、中山（daan/、shilin/、zhongzheng/、zhongshan/）
- 做法和萬華相同：估價頁共用 `avm/`，設施地圖共用 `banqiao/map/` 的程式，資料在各區的 `data/` 和 `map/data/`
- 模型用本區加上鄰近行政區的成交訓練，準度只算本區。2026 年 5 月以後的誤差中位數：大安 5.8%（519 筆）、中正 6.1%（278 筆）、中山 6.8%（649 筆）、士林 7.9%（292 筆）。公寓約 8% 到 12%，透天筆數太少，只能粗估
- `data/deals.json` 裡鄰區的門牌前面帶區名，本區的不帶；`avm/engine.js` 的 `dealAddr` 靠這個分開兩區同名的路
- 學區是臺北市 115 學年度公告；使用執照沒有起造人，多數查不到建商
- 新增台北市的區：每一頁 `AREA.others`、`avm/engine.js` 的 `normAddr`、`avm/listing.js` 和 `avm/app.js` 的區名都要加

## 新建案（new/）
- 網址：https://fu-cheng.github.io/Find-UR-Home/new/#banqiao，`#` 後面換成區的代號。列出建商或代銷正在賣的預售屋和新成屋
- 自動更新：`.github/workflows/newcase.yml` 每月 2、12、22 日執行，資料有變才推送。下載失敗、日期倒退或筆數突然變少時不寫入，頁面維持舊資料，GitHub 會寄失敗通知
- 新增地區：在 `new/areas.json` 加一筆（`file` 是實價登錄的縣市代碼），並在 `home/areas.js` 加連結
- 手動更新：`python3 -I tools/newcase.py` 重新下載並產生 `new/data/<區>.json`（只用標準函式庫）。建案備查每月 1 日更新，成交每月 1、11、21 日更新
- 資料：內政部不動產交易實價查詢服務網的預售備查建案、預售屋成交、買賣成交。沒有建商現在的開價
- 分類：最新開案＝近一年開案；預售中＝近半年還有簽約；新成屋＝近一年完工或完工後近一年有 3 戶以上成交；半年沒新簽約＝其他還有未登錄戶數的預售案。未登錄 3% 以下視為賣完，不列出
- 完工後的成交用「這一戶沒有更早紀錄」判斷，可能混入少數轉賣
- 檔案裡缺字的案名用 `tools/newcase.py` 的 `SHOW`、`ALIAS`、`DOOR` 對照
- 座標：`x`、`y` 由 `<區>/data/addr.json` 的門牌推算，`rough: 1` 是大概位置；只知道在一條很長的路上就不給座標。`id` 不會隨更新改變，地圖用 `<區>/map/#case=<id>` 打開，新建案頁用 `new/#<區>/<id>`
