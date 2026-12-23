// 把辨識出的文字（或貼上的文字）整理成物件欄位。版面不固定，所以同時看：標籤同一格、右邊、下方。
const FIX={'总':'總','総':'總','价':'價','価':'價','龄':'齡','齢':'齡','楼':'樓','楼':'樓','层':'層','层':'層','厅':'廳','庁':'廳','卫':'衛','阳':'陽','车':'車','県':'縣','县':'縣','权':'權','権':'權','状':'狀','为':'為','万':'萬','户':'戶','产':'產','区':'區','电':'電','厦':'廈','华':'華','发':'發','兴':'興','胜':'勝','丰':'豐','国':'國','东':'東','业':'業','台':'台','臺':'台','号':'號','乡':'鄉','门':'門','庄':'莊','荘':'莊','义':'義','庆':'慶','环':'環','宝':'寶','乐':'樂','县':'縣','间':'間','设':'設','内':'內','积':'積','机':'機','数':'數','台':'台','无':'無','隐':'隱','豊':'豐'};
const clean=s=>s.replace(/[０-９Ａ-Ｚａ-ｚ．，／：（）]/g,c=>c==='．'?'.':c==='，'?',':c==='／'?'/':c==='：'?':':c==='（'?'(':c==='）'?')':String.fromCharCode(c.charCodeAt(0)-65248)).replace(/./gu,c=>FIX[c]??c).replace(/[ \u3000\t]+/g,' ').trim();
const NUM='(\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?)',val=s=>+s.replace(/,/g,'');
function fromText(t){return t.split(/\r?\n|\t/).map((text,i)=>({x:0,y:i*20,w:100,h:16,page:0,W:100,text,plain:true,conf:1})).filter(o=>o.text.trim())}
const KNOWN=/^(總價|售價|開價|建坪單價|單價|格局|加蓋格局|類型|型態|房屋類型|屋齡|樓層|所在樓層|總樓層|車位(?:坪數|面積|型態)?|謄本用途|騰本用途|使用分區|注意事項|地坪|土地(?:登記|坪數|面積)|建坪|總建坪|權狀(?:坪數)?|建物(?:面積|坪數|登記)|總坪數|登記坪數|主建物(?:坪數)?|陽台|主\+[附陽]|附屬建物|雨遮|共[有同用](?:部[份分]|使用)|公設|公共設施|管理費|朝向|邊間|物件編號|停車空間(?:\(含公設\))?|社區(?:名稱|樓高)?|總戶數|建設公司|公共項目|建案(?:名稱)?|坪數|房貸試算)[: ]*$/;
// 回傳各欄位的值，另有 src（每欄出自哪些文字框）、prices（畫面上所有可能的價格）、alts（同一欄讀到的不同數字）
function parseListing(raw){
  let L=raw.map(o=>({...o,text:clean(o.text)})).sort((a,b)=>a.page-b.page||a.y-b.y||a.x-b.x);
  // 推薦物件以下都不是這一間
  const cut=L.find(o=>/^(推薦物件|猜你喜歡|同社區物件|相似物件|其他物件|看過此|看了又看|更多物件|附近物件)/.test(o.text));if(cut)L=L.filter(o=>o.page<cut.page||(o.page===cut.page&&o.y<cut.y)||(o.page>cut.page&&!L.some(p=>p.page===o.page&&p.y<=o.y&&/^(推薦物件|猜你喜歡|同社區物件)/.test(p.text))));
  const src={},alts={},cyo=o=>o.y+o.h/2,cxo=o=>o.x+o.w/2;
  // 一個標籤的值：同一格 → 右邊同一列 → 上下最靠近的一格。右邊是 -- 或空白時不往下找，避免抓到下一列
  function at(o,label,re){
    const m=o.text.match(label);if(!m)return null;const rest=o.text.slice(m.index+m[0].length),a=rest.match(re);if(a&&a.index<=8)return {m:a,s:[o]};
    if(rest.replace(/[: ]/g,'').length>3)return null;
    if(o.plain){const p=L[L.indexOf(o)+1],b=p?.text.match(re);return b&&b.index<=8?{m:b,s:[o,p]}:null}
    const same=L.filter(p=>p!==o&&p.page===o.page),row=same.filter(p=>p.x>=o.x+o.w*.7&&Math.abs(cyo(p)-cyo(o))<Math.max(o.h,p.h)*.55).sort((p,q)=>p.x-q.x)[0];
    if(row&&!KNOWN.test(row.text)){const b=row.text.match(re);if(b&&b.index<=8)return {m:b,s:[o,row]};if(!/^[(]/.test(row.text)&&row.x-(o.x+o.w)<o.W*.45&&/\d|^-+$|無/.test(row.text))return null}
    const col=same.filter(p=>Math.abs(cyo(p)-cyo(o))<o.h*3.2&&Math.abs(cyo(p)-cyo(o))>o.h*.6&&(Math.abs(p.x-o.x)<o.h*1.3||Math.abs(cxo(p)-cxo(o))<o.h*1.3||(p.x<=o.x&&p.x+p.w>=o.x+o.w&&p.w<o.W*.45))).map(p=>({p,gap:p.y>o.y?p.y-(o.y+o.h):o.y-(p.y+p.h),up:p.y<o.y}));
    const dn=col.filter(c=>!c.up).sort((a,b)=>a.gap-b.gap),up=col.filter(c=>c.up).sort((a,b)=>a.gap-b.gap),ok=l=>{const c=l[0];if(!c||KNOWN.test(c.p.text))return null;const b=c.p.text.match(re);return b&&b.index<=8?{m:b,s:[o,c.p],gap:c.gap}:null},d=ok(dn),u=ok(up);
    return d&&u?(u.gap<d.gap-o.h*.25?u:d):d||u;
  }
  function field(k,label,re,read=m=>m[1]){
    const got=[];for(const o of L){const r=at(o,label,re);if(r)got.push({v:read(r.m),s:r.s})}
    if(!got.length)return null;src[k]=got[0].s;const d=[...new Set(got.map(g=>g.v))];if(d.length>1)alts[k]=got.filter((g,i)=>got.findIndex(q=>q.v===g.v)===i);return got[0].v;
  }
  const num=m=>val(m[1]),n=(k,l,r)=>field(k,l,r,num),any=(re,k)=>{for(const o of L){const m=o.text.match(re);if(m){if(k)src[k]=[o];return m}}return null};
  const area=new RegExp('^[: ]*(?:約)?'+NUM+' ?(?:坪(?!數)|$)'),o={src,alts};
  // 地址
  const RD=/((?:縣(?=[民政])|市(?=民大道))?[^\s,區鄉鎮市縣:()|\d]{1,6}(?:路|街|大道)(?:[東西南北]?[一二三四五六七八九十\d]+段)?(?:\d+巷)?(?:\d+弄)?(?:\d+(?:之\d+)?號)?)/;
  let ad=null;for(const p of L){const m=p.text.match(/(?:竹北市|[區鄉鎮]|市(?!民大道))\s*(?:\S{1,3}里)?((?:縣(?=[民政])|市(?=民大道))?[^\s,區鄉鎮市縣:()|\d]{1,6}(?:路|街|大道)[^\s,()|]*)/);if(m){ad=m[1];src.address=[p];break}}
  if(!ad)ad=field('address',/地址|位置/,RD)||(any(new RegExp('^'+RD.source),'address')||[])[1]||null;
  if(ad){const m=ad.match(RD);o.address=m?m[1]:ad}
  // 社區頁的地址是整個社區的代表門牌
  o.addressOfCommunity=!!src.address?.[0]&&!src.address[0].plain&&L.some(q=>q.page===src.address[0].page&&/^(?:近.{1,3}個月成交單價|社區樓高|完整社區詳情)/.test(q.text));
  const T0=(src.address||[])[0]?.text||'';
  o.city=(T0.match(/(竹北市|竹東鎮|湖口鄉|新豐鄉|板橋區|萬華區|大安區|士林區|中正區|中山區)/)||T0.replace(/^\S{2}[縣市]/,'').match(/([^\s縣市]{1,2}區)/)||any(/(竹北市|竹東鎮|湖口鄉|新豐鄉|板橋區|萬華區|大安區|士林區|中正區|中山區)(?=\S*[路街])/)||[])[1]||(L.some(p=>/竹北/.test(p.text))?'竹北市':L.some(p=>/板橋/.test(p.text))?'板橋區':L.some(p=>/萬華/.test(p.text))?'萬華區':null);
  const twin=/(基隆市(?:中正|中山)區|台中市大安區)/;o.city=(twin.exec(T0)||!T0&&any(twin)||[])[1]||o.city; // 別的縣市也有同名的區
  // 社區名稱：「社區」「建案」標示 → 社區頁的大標題 → 地址右邊、樓房圖示旁的名稱。物件標題多半是廣告詞，不用
  const NM=/^[\u4e00-\u9fffA-Za-z0-9+＋.·・&'\- ]{2,24}$/,isName=t=>NM.test(t)&&!(/^[\d.\- ]+$|^無|查看|更多|管理|規劃|地圖|樓高|坪|萬|樓$|年$|[縣市]\S{1,3}區/.test(t)||KNOWN.test(t));
  o.community=field('community',/^(?:社區|建案)(?:名稱)?(?![規管公總均大設戶平評有的樓詳行屋])/,/^[: ]*([\u4e00-\u9fffA-Za-z0-9+＋.·\- ]{2,24})$/);if(o.community&&!isName(o.community))o.community=null;
  const COMM=/^(?:近.{1,3}個月成交單價|總戶數|社區樓高|完整社區詳情)/,commPage=p=>!p.plain&&L.some(q=>q.page===p.page&&COMM.test(q.text));
  if(!o.community)for(const g of new Set(L.filter(commPage).map(p=>p.page))){
    const S=L.filter(p=>p.page===g),top=S.filter(p=>COMM.test(p.text)).sort((a,b)=>a.y-b.y)[0],c=S.filter(p=>p.y<top.y&&top.y-(p.y+p.h)<top.h*3&&p.h>=top.h*1.1&&isName(p.text)).sort((a,b)=>b.y-a.y)[0];if(c){o.community=c.text.replace(/[ >›〉]+$/,'');src.community=[c];break}}
  if(!o.community)for(const p of L){if(p.plain||!/^\S{2}[縣市]\S{1,3}[區鄉鎮市]/.test(p.text))continue;
    const c=L.filter(q=>q.page===p.page&&q.x>=p.x+p.w*.9&&Math.abs(cyo(q)-cyo(p))<p.h*.6&&/[>›〉]$/.test(q.text)).sort((a,b)=>a.x-b.x)[0],t=c?.text.replace(/[ >›〉]+$/,'');if(t&&isName(t)){o.community=t;src.community=[c];break}}
  // 坪數
  o.total=n('total',/^(?:總?建坪|權狀(?:坪數)?|建物(?:面積|坪數|登記)|總坪數|登記坪數)(?!單價|由)/,area)??n('total',/建坪(?!單價|由)|權狀坪數/,new RegExp(NUM+' ?坪(?!數)'));
  o.main=n('main',/^主建物(?:坪數)?/,area);o.bal=n('bal',/^陽台/,area);o.aux=n('aux',/^(?:附屬建物|雨遮)/,area);o.mainAux=n('mainAux',/^主\+[附陽]/,area);
  o.common=n('common',/^(?:共[有同用](?:部[份分]|使用)|公設(?!比)|公共設施)/,area);o.land=n('land',/^(?:地坪|土地(?:登記|面積|坪數)|持分)/,area);
  o.pkArea=n('pkArea',/^(?:車位(?:面積|坪數)?|停車(?:空間|位)(?:面積|坪數)?(?:\(含公設\))?)(?=[: ]*(?:$|\d+\.\d+ ?坪))/,new RegExp('^[: ]*'+NUM+' ?坪(?!數)'))??(m=>m?val(m[1]):null)(any(/車位(?:面積|坪數)?[^\d萬]{0,5}(\d+(?:\.\d+)?) ?坪/,'pkArea'));
  if(o.total==null){const a=[];for(const p of L)for(const m of p.text.matchAll(new RegExp(NUM+' ?坪(?!數)','g')))if(!/[\/每萬地]\s*$/.test(p.text.slice(0,m.index)))a.push({v:val(m[1]),p});const s=Math.max(o.main||0,o.common||0,o.mainAux||0),c=a.find(q=>q.v>s&&q.v<300);if(c){o.total=c.v;src.total=[c.p]}}
  // 單價：不含車位、含車位，或沒寫清楚
  // 社區頁和行情的單價是別戶的成交，不是這一間的
  const other=p=>commPage(p)||/成交|均價|平均|行情|實價/.test(p.text);
  o.uEx=o.uIn=o.u=null;
  for(const p of L)if(!other(p))for(const m of p.text.matchAll(new RegExp(NUM+' ?萬 ?[/每] ?坪 ?(\\(?不?含車位)?','g'))){const v=val(m[1]),k=/不含/.test(m[2]||'')?'uEx':/含車位/.test(m[2]||'')?'uIn':'u';if(o[k]==null){o[k]=v;src[k]=[p]}}
  if(o.u==null&&o.uEx==null){for(const p of L)if(/單價/.test(p.text)&&!p.plain&&!other(p)){const q=L.filter(q=>q.page===p.page&&q!==p&&new RegExp('^'+NUM+' ?萬$').test(q.text)&&val(q.text.match(NUM)[1])<400&&q.y>p.y-p.h*.6&&q.y<p.y+p.h*4.5&&q.x>p.x-p.h&&(q.x<p.x+p.w+p.h||Math.abs(cyo(q)-cyo(p))<p.h*.6)).sort((a,b)=>a.y-b.y)[0];if(q){o.u=val(q.text.match(NUM)[1]);src.u=[p,q];break}}}
  // 價格：先把每個「萬」分類，再用單價和坪數驗算
  const P=[],uset=new Set([o.u,o.uEx,o.uIn].filter(v=>v!=null));
  const under=(p,re)=>L.some(q=>q.page===p.page&&re.test(q.text)&&!q.plain&&((q.y<p.y&&p.y-(q.y+q.h)<p.h*1.3&&Math.abs(q.x-p.x)<p.h*1.5)||(Math.abs(cyo(q)-cyo(p))<p.h*.55&&q.x<p.x&&p.x-(q.x+q.w)<p.W*.45)));
  const add=(p,v,pre,post,s)=>{let kind='';
    if(/^ ?[/每] ?坪/.test(post)||/單價/.test(pre)||uset.has(v)||(v<400&&String(v).includes('.')))kind='單價';else if(/車位[^()萬]*$/.test(pre)&&!/含車位價?\)?\s*$/.test(pre)||/^車位/.test(p.text)&&v<700)kind='車位價';else if(/月付|貸|自備|頭期|元/.test(pre))kind='貸款試算';else if(/原價|降|省|折/.test(pre))kind='原價或降價';else if(v<100)kind='其他';
    P.push({v,h:p.h,kind,label:/總價|售價|開價/.test(pre)||under(p,/^(總價|售價|開價)[: ]*$/),s:s||[p]})};
  for(const p of L)for(const m of p.text.matchAll(new RegExp(NUM+' ?萬','g')))add(p,val(m[1]),p.text.slice(0,m.index),p.text.slice(m.index+m[0].length));
  for(const p of L)if(!p.plain&&new RegExp('^\\$?'+NUM+'$').test(p.text)){const q=L.find(q=>q.page===p.page&&/^萬/.test(q.text)&&q.x>p.x&&q.x-(p.x+p.w)<p.h*1.2&&q.y<p.y+p.h&&q.y+q.h>p.y);if(q)add(p,val(p.text.replace('$','')),'',q.text.slice(1),[p,q])}
  for(const m of [any(/^車位.*?(?:價|:) ?(\d[\d,]*) ?萬/),any(/車位[^\d萬坪]{0,8}(\d[\d,]*) ?萬/)])if(m&&o.pkPrice==null){o.pkPrice=val(m[1]);src.pkPrice=[L.find(p=>p.text.includes(m[0]))]}
  o.pkPrice??=null;
  const sepT=L.find(p=>/^\(?(?:總價)?不含車位價|車位(?:價)?另[計售]|未含車位/.test(p.text));o.pkSeparate=!!sepT;
  const near=(a,b)=>a>0&&b>0&&Math.abs(a/b-1)<.004,pk=o.pkPrice||0;
  // 每種可能的算法：uIn = 總價÷總坪；uEx = (總價−車位價)÷(總坪−車位坪)
  const verify=v=>{const t=o.total;if(!t)return false;const a=near(v/t,o.uIn)||near(v/t,o.u),pa=o.pkArea||0,e=x=>(pk||pa)&&(near((v-pk)/(t-pa),x)||near(v/(t-pa),x)&&!pk);return !!(a||e(o.uEx)||e(o.u)||(!pk&&!pa&&near(v/t,o.uEx)))};
  const C=[];for(const p of P){const d=C.find(q=>q.v===p.v);if(d){d.label||=p.label;d.h=Math.max(d.h,p.h);if(p.label&&!p.kind)d.kind='';else d.kind||=p.kind}else C.push({...p})}
  for(const c of C){c.ok=!c.kind&&verify(c.v);c.score=(c.kind?-100:0)+(c.ok?8:0)+(c.label?6:0)+c.h/20}
  C.sort((a,b)=>b.score-a.score);const best=C[0]&&!C[0].kind?C[0]:null;
  o.price=best?.v??null;if(best)src.price=best.s;o.priceOk=!!best?.ok;
  if(o.price==null){const v=n('price',/^(?:總價|售價|開價)/,new RegExp('^[: ]*'+NUM));if(v>=100)o.price=v}
  o.prices=C.filter(c=>c.v>=100&&c.kind!=='單價').slice(0,6).map(c=>({v:c.v,kind:c.kind,s:c.s,ok:c.ok}));
  if(o.priceOk)o.pkSeparate=false; // 驗算過的總價已經確定含不含車位
  // 屋齡
  const ag=field('age',/^屋齡/,/^[: ]*(?:約)?(預售|新成屋|(\d+(?:\.\d+)?) ?年(?: ?(\d{1,2}) ?個?月)?|(\d{1,2}) ?個月)/,m=>m[1]==='預售'?'預售':m[1]==='新成屋'?0:m[4]?+(m[4]/12).toFixed(1):+(+m[2]+(m[3]||0)/12).toFixed(1));
  o.presale=ag==='預售';o.age=o.presale?null:ag;
  if(ag==null){const m=any(/(?:^|[|/｜ ])(?:約)?(\d+(?:\.\d+)?) ?年(?=$|[|｜/ ])/,'age');if(m&&!/利率|貸/.test(src.age[0].text))o.age=val(m[1]);else{delete src.age;if(any(/^預售屋?$/,'age'))o.presale=true}}
  // 樓層：7樓/11樓、7/11樓、7F/11F、7樓 / 共11樓、1-2樓/4樓
  const FR=/(?:^|[^\d.,/]|[^\d\s/]\/)(\d{1,2})(?:(?:-|~|至)\d{1,2})? ?[樓F層]? ?\/ ?(?:共|總樓層)? ?(\d{1,2}) ?[樓F層]/;let f=null;
  for(const p of L){const r=at(p,/^(?:樓層|所在樓層)/,FR);if(r){f=r.m;src.floor=src.floors=r.s;break}}
  f??=any(FR,'floor')||any(/(\d{1,2}) ?[樓F] ?[,(]? ?(?:共|總樓層|地上) ?(\d{1,2}) ?[樓F層]/,'floor');
  if(f){o.floor=+f[1];o.floors=+f[2];src.floors=src.floor}else{o.floors=n('floors',/^(?:總樓層|地上層?)/,/(\d{1,2})/);o.floor=n('floor',/^(?:所在樓層|樓層)/,/(\d{1,2}) ?[樓F]/)}
  const RM=/(\d{1,2})(?:\+\d)? ?房/;o.rooms=n('rooms',/^格局/,RM);if(o.rooms==null){const r=any(/(\d{1,2})(?:\+\d)? ?房(?:\(室\))? ?\d ?廳/,'rooms')||any(RM,'rooms');o.rooms=r?+r[1]:null}
  const TY=/(透天|別墅|電梯大樓|住宅大樓|大廈|大樓|華廈|公寓)/;o.type=field('type',/^(?:房屋)?(?:類型|型態)/,TY)||(any(new RegExp('^'+TY.source+'$'),'type')||[])[1]||null;
  // 車位
  const all=L.map(p=>p.text).join('\n'),pv=field('parking',/^車位(?:型態)?(?![坪面價總])/,/^[: ]*(無(?:車位)?$|.*(?:\d ?個|平面|機械|塔式|其他|有).*)/),no=/^無/.test(pv||'')||/^無車位/m.test(all);
  const PT=/坡道平面|坡道機械|升降平面|升降機械|塔式|一樓平面|平面式|機械式|平面|機械/,pt=(pv||'').match(PT)||(pv?null:(any(/^(?:坡道|升降)(?:平面|機械)式?$|^塔式$|^(?:平面|機械)式(?:車位)?$/,'parking')||[])[0]?.match(PT));
  o.parking=no?false:!!(pv||pt||o.pkPrice||o.pkArea||/^\(?含車位|車位[: ]*有/m.test(L.filter(p=>!/^含車位$/.test(p.text)).map(p=>p.text).join('\n')));o.parkingSeen=no||!!pv||!!pt;
  o.pkType=o.parking&&pt?/平面/.test(pt[0])?1:2:0;const pc=(pv||'').match(/(\d) ?個/)||all.match(/(\d) ?個?車位/);o.pkCount=o.parking?+(pc?.[1]||1)||1:0;
  if(o.parking&&o.pkCount===1&&/雙車位|雙平車|雙平面/.test(all))o.pkCount=2;
  o.roof=/頂樓加蓋|頂加/.test(all)&&!/無頂樓加蓋|無頂加/.test(all)||!!field('roof',/^加蓋格局/,/^[: ]*(\d ?房)/);o.mez=/夾層/.test(all)&&!/無夾層/.test(all);
  if(!o.parking){o.pkArea=o.pkPrice=null}
  // 坪數加總：主建物＋（陽台）＋附屬＋共有＋車位
  const inner=[o.main!=null&&o.aux&&o.bal?o.main+o.aux+o.bal:null,o.mainAux,o.mainAux!=null&&o.aux?o.mainAux+o.aux:null,o.main!=null?o.main+(o.aux||0)+(o.bal||0):null,o.main!=null?o.main+(o.aux||0):null].filter(v=>v!=null);
  o.sumOk=null;if(o.total&&inner.length&&o.common!=null){o.sumOk=inner.some(v=>Math.abs(v+o.common+(o.pkArea||0)-o.total)<=.035||(o.pkArea&&Math.abs(v+o.common-o.total)<=.035));
    if(!o.sumOk&&o.parking&&o.pkArea==null){const d=inner.map(v=>+(o.total-v-o.common).toFixed(2)).find(d=>d/o.pkCount>=1&&d/o.pkCount<=20);if(d){o.pkArea=d;o.pkDerived=true;o.sumOk=null}}}
  const used=['main','bal','aux','common','total','mainAux','land'].some(k=>src[k]&&src.pkArea&&src[k].at(-1)===src.pkArea.at(-1));if(used&&!o.pkDerived){o.pkArea=null;delete src.pkArea;
    if(o.parking&&o.total&&o.common!=null&&inner.length){const d=+(o.total-inner[0]-o.common).toFixed(2);if(d/o.pkCount>=.5&&d/o.pkCount<=20){o.pkArea=d;o.pkDerived=true}}o.sumOk=null}
  // 只有概況頁時沒有車位坪數：用不含車位的單價倒推
  const uo=o.uEx??(o.u&&!near(o.price/o.total,o.u)?o.u:null);
  if(o.parking&&o.pkArea==null&&uo&&o.price&&o.pkPrice&&o.total){const d=+(o.total-(o.price-o.pkPrice)/uo).toFixed(2);if(d/o.pkCount>=.5&&d/o.pkCount<=20){o.pkArea=d;o.pkDerived=true}}
  if(o.pkArea!=null&&(o.pkArea/Math.max(1,o.pkCount)<.5||o.pkArea/Math.max(1,o.pkCount)>25))o.pkArea=null;
  // 表格裡沒有、但截圖上寫了的：告訴凹凹，才不會又列成缺的
  const S=(k,l,re)=>{const v=field('_'+k,l,re,m=>m[1]);return v?`${k} ${v}`:''};
  o.seen=[S('管理費',/^(?:每月|社區)?管理費/,/([\d,]+ ?元?(?:\/[月坪])?|無)/),S('朝向',/^(?:大樓|房屋)?(?:朝向|座向)/,/([朝座坐東西南北向]{2,8})/),S('格局',/^格局/,/(\d{1,2}(?:\+\d)? ?房[^\s，,]{0,10})/)].filter(Boolean);
  return o;
}
if(typeof module!=='undefined')module.exports={parseListing,fromText,clean};
