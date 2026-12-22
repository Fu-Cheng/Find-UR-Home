// 已支援的行政區。要新增一區，照格式加一筆就好：地圖上色、縣市標示和清單都會自動更新。
// county、town 用 home/counties.json 和 home/towns/ 裡的寫法（「台」不是「臺」）；links 第一個是點地圖時進入的頁面。
window.AREAS = [
  {county: '新北市', town: '板橋區', links: [['估合理房價', 'banqiao/'], ['看附近設施地圖', 'banqiao/map/'], ['看建商新建案', 'new/#banqiao']]},
  {county: '新竹縣', town: '竹北市', links: [['估合理房價', 'zhubei/'], ['看建商新建案', 'new/#zhubei']]},
  {county: '台北市', town: '萬華區', links: [['估合理房價', 'wanhua/'], ['看附近設施地圖', 'wanhua/map/'], ['看建商新建案', 'new/#wanhua']]},
  {county: '台北市', town: '大安區', links: [['估合理房價', 'daan/'], ['看附近設施地圖', 'daan/map/'], ['看建商新建案', 'new/#daan']]},
  {county: '台北市', town: '士林區', links: [['估合理房價', 'shilin/'], ['看附近設施地圖', 'shilin/map/'], ['看建商新建案', 'new/#shilin']]},
  {county: '台北市', town: '中正區', links: [['估合理房價', 'zhongzheng/'], ['看附近設施地圖', 'zhongzheng/map/'], ['看建商新建案', 'new/#zhongzheng']]},
  {county: '台北市', town: '中山區', links: [['估合理房價', 'zhongshan/'], ['看附近設施地圖', 'zhongshan/map/'], ['看建商新建案', 'new/#zhongshan']]},
];
