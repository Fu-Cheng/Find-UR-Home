// 把辨識出的文字（或貼上的文字）整理成物件欄位。版面不固定，所以同時看：標籤同一格、右邊、下方。
const FIX={'总':'總','総':'總','价':'價','価':'價','龄':'齡','齢':'齡','楼':'樓','楼':'樓','层':'層','层':'層','厅':'廳','庁':'廳','卫':'衛','阳':'陽','车':'車','県':'縣','县':'縣','权':'權','権':'權','状':'狀','为':'為','万':'萬','户':'戶','产':'產','区':'區','电':'電','厦':'廈','华':'華','发':'發','兴':'興','胜':'勝','丰':'豐','国':'國','东':'東','业':'業','台':'台','臺':'台','号':'號','乡':'鄉','门':'門','庄':'莊','荘':'莊','义':'義','庆':'慶','环':'環','宝':'寶','乐':'樂','县':'縣','间':'間','设':'設','内':'內','积':'積','机':'機','无':'無','隐':'隱','豊':'豐'};
const clean=s=>s.replace(/[０-９Ａ-Ｚａ-ｚ．，／：（）]/g,c=>c==='．'?'.':c==='，'?',':c==='／'?'/':c==='：'?':':c==='（'?'(':c==='）'?')':String.fromCharCode(c.charCodeAt(0)-65248)).replace(/./gu,c=>FIX[c]??c).replace(/[ \u3000\t]+/g,' ').trim();
const NUM='(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)',val=s=>+s.replace(/,/g,'');
function fromText(t){return t.split(/\r?\n|\t/).map((text,i)=>({x:0,y:i*20,w:100,h:16,page:0,W:100,text,plain:true})).filter(o=>o.text.trim())}
function parseListing(raw){
  const L=raw.map(o=>({...o,text:clean(o.text)})).sort((a,b)=>a.page-b.page||a.y-b.y);
  // 某個標籤的值：同一格 → 右邊同一列 → 正下方
  function field(label,re){
    for(const o of L){const m=o.text.match(label);if(!m)continue;
      const rest=o.text.slice(m.index+m[0].length),a=rest.match(re);if(a&&a.index<=8)return a;
      const cy=o.y+o.h/2,cx=o.x+o.w/2;
      if(o.plain){const i=L.indexOf(o),b=L[i+1]?.text.match(re);if(b&&b.index<=8)return b;continue}
      const row=L.filter(p=>p!==o&&p.page===o.page&&p.x>=o.x+o.w*.7&&Math.abs(p.y+p.h/2-cy)<Math.max(o.h,p.h)*.55).sort((p,q)=>p.x-q.x)[0];
      const b=row?.text.match(re);if(b&&b.index<=8)return b;
      for(const s of [1,-1]){ // 先找下面，再找上面（有些版面數值在標籤上方）
        const col=L.filter(p=>p.page===o.page&&(s>0?p.y>=o.y+o.h*.4:p.y+p.h<=o.y+o.h*.6)&&Math.abs((p.y+p.h/2)-cy)<o.h*3.4&&(Math.abs(p.x-o.x)<o.h*1.2||Math.abs(p.x+p.w/2-cx)<o.h*1.2)).sort((p,q)=>s*(p.y-q.y))[0];
        const c=col?.text.match(re);if(c&&c.index<=8)return c}
    }return null}
  const n=(l,r)=>{const m=field(l,r);return m?val(m[1]):null},area=new RegExp(NUM+' ?坪(?!數)'),any=re=>{for(const o of L){const m=o.text.match(re);if(m)return m}return null};
  const o={};
  // 地址
  const city=any(/(新竹縣|新竹市|新北市|台北市|桃園市|苗栗縣|台中市|台南市|高雄市|基隆市)?(\S{1,3}?[區鄉鎮市])(?=[^\s,]{1,8}?[路街])/),RD=/((?:縣(?=[民政]))?[^\s,區鄉鎮市縣:()|\d]{1,6}(?:路|街|大道)(?:[東西南北]?[一二三四五六七八九十\d]+段)?(?:\d+巷)?(?:\d+弄)?(?:\d+(?:之\d+)?號)?)/;
  let ad=null;for(const p of L){const m=p.text.match(/(?:竹北市|[區鄉鎮市])\s*(?:\S{1,3}里)?((?:縣(?=[民政]))?[^\s,區鄉鎮市縣:()|\d]{1,6}(?:路|街|大道)[^\s,()|]*)/);if(m){ad=m[1];break}}
  if(!ad){const m=field(/地址|位置/,RD)||any(new RegExp('^'+RD.source));ad=m&&m[1]}
  if(ad){const m=ad.match(RD);o.address=(m?m[1]:ad)}
  o.city=any(/(竹北市|竹東鎮|湖口鄉|新豐鄉|板橋區|[^\s縣市]{1,2}區)(?=\S*[路街])/)?.[1]||city?.[2]||(L.some(p=>/竹北/.test(p.text))?'竹北市':L.some(p=>/板橋/.test(p.text))?'板橋區':null);
  // 總價：不是單價、車位、月付、降價，字最大的那個
  const pr=[];for(const [i,p] of L.entries()){for(const m of p.text.matchAll(new RegExp(NUM+' ?萬(?! ?[/每坪])','g'))){const v=val(m[1]),pre=p.text.slice(Math.max(0,m.index-6),m.index);if(v<100||/車位|月付|降|原價|省|單價|貸|自備|\d\/$/.test(pre))continue;pr.push({v,h:p.h*(/總價|售價|開價/.test(pre)?2:1),i})}}
  // 大字價錢和「萬」常被切成兩塊
  for(const p of L)if(!p.plain&&new RegExp('^\\$?'+NUM+'$').test(p.text)&&L.some(q=>q.page===p.page&&/^萬(?! ?[/每坪])/.test(q.text)&&q.x>p.x&&q.x-(p.x+p.w)<p.h*1.2&&q.y<p.y+p.h&&q.y+q.h>p.y)){const v=val(p.text.replace('$',''));if(v>=100)pr.push({v,h:p.h,i:0})}
  pr.sort((a,b)=>b.h-a.h||a.i-b.i);o.price=pr[0]?.v??n(/總價|售價|開價/,new RegExp(NUM));
  o.pkPrice=(any(new RegExp('車位[^\\d萬]{0,6}'+NUM+' ?萬'))||[])[1];o.pkPrice=o.pkPrice?val(o.pkPrice):null;
  o.pkSeparate=L.some(p=>/不含車位|車位另[計售]/.test(p.text));
  // 坪數
  o.total=n(/建坪|權狀(?:坪數)?|建物(?:面積|坪數|登記)|總坪數|登記坪數/,area);
  o.main=n(/主建物/,area);o.bal=n(/陽台/,area);o.aux=n(/附屬建物|雨遮/,area);o.common=n(/共[有同用]部[份分]|公設(?!比)|共用|公共設施/,area);o.land=n(/地坪|土地(?:面積|坪數)|持分/,area);o.pkArea=n(/車位(?:面積|坪數)/,area)??(m=>m?val(m[1]):null)(any(new RegExp('車位[^\\d萬]{0,5}'+NUM+' ?坪')));
  if(o.total==null){const a=[];for(const p of L)for(const m of p.text.matchAll(new RegExp(NUM+' ?坪(?!數)','g')))if(!/[\/每萬地]\s*$/.test(p.text.slice(0,m.index)))a.push(val(m[1]));const s=Math.max(o.main||0,o.common||0);const c=a.filter(v=>v>s&&v<300);if(c.length)o.total=c[0]}
  o.age=n(/屋齡/,new RegExp(NUM+' ?年'))??(()=>{const m=any(new RegExp('^'+NUM+' ?年$'));return m?val(m[1]):null})();
  if(o.age==null&&L.some(p=>/預售|新成屋/.test(p.text)))o.age=0;
  // 樓層：7樓/11樓、7/11樓、7F/11F、7樓 / 共11樓
  const f=any(/(?:^|[^\d])(\d{1,2}) ?[樓F層]? ?\/ ?(?:共|總樓層)? ?(\d{1,2}) ?[樓F層]/)||any(/(\d{1,2}) ?[樓F] ?[,(]? ?(?:共|總樓層|地上) ?(\d{1,2}) ?[樓F層]/);
  if(f){o.floor=+f[1];o.floors=+f[2]}
  else{const g=any(/(\d{1,2}) ?(?:-|~|至) ?(\d{1,2}) ?[樓F]? ?\/ ?(\d{1,2}) ?[樓F層]/);if(g){o.floors=+g[3]}
    o.floors??=n(/總樓層|地上層?/,/(\d{1,2})/);o.floor=n(/所在樓層|^樓層/,/(\d{1,2}) ?[樓F]/)}
  const r=any(/(\d{1,2})(?:\+\d)? ?房/);o.rooms=r?+r[1]:null;
  const ty=any(/透天|別墅|電梯大樓|住宅大樓|大廈|大樓|華廈|公寓/);o.type=ty?ty[0]:null;
  const all=L.map(p=>p.text).join('\n'),no=/無車位|車位[: ]*無/.test(all),pk=all.match(/坡道平面|坡道機械|升降平面|升降機械|塔式|一樓平面|平面式?車位|機械式?車位|平面式|機械式|車位.{0,4}(?:平面|機械)/);
  o.parking=!no&&!!(pk||o.pkPrice||/含車位|車位[: ]*有/.test(all));o.pkType=pk?/平面/.test(pk[0])?1:2:0;
  const pc=all.match(/(\d) ?個?車位|車位 ?(\d) ?個/);o.pkCount=o.parking?+(pc?.[1]||pc?.[2]||1)||1:0;
  if(o.parking&&o.pkCount===1&&/雙車位|雙平車|雙平面/.test(all))o.pkCount=2;
  o.roof=/頂樓加蓋|頂加/.test(all)&&!/無頂樓加蓋|無頂加/.test(all);
  o.mez=/夾層|挑高/.test(all)&&!/無夾層/.test(all)?/夾層/.test(all):false;
  if(o.total&&o.parking&&o.pkArea==null&&o.main&&o.common){const v=o.total-o.main-o.common-(o.bal||0)-(o.aux||0);if(v/o.pkCount>=2&&v<=20*Math.max(2,o.pkCount))o.pkArea=Math.round(v*100)/100}
  if(!o.parking)o.pkArea=null;
  if(o.pkCount===1&&o.pkArea>15&&o.pkArea<=40)o.pkCount=2; // 一個車位很少超過 15 坪
  if(o.pkArea!=null&&(o.pkArea/Math.max(1,o.pkCount)<2||o.pkArea/Math.max(1,o.pkCount)>20))o.pkArea=null;
  return o;
}
if(typeof module!=='undefined')module.exports={parseListing,fromText,clean};
