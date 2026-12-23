// 估價引擎（各區共用）：查門牌、找相近成交、跑 LightGBM 樹。頁面和測試共用。
const HAN='零一二三四五六七八九';
const han=n=>{n=+n;const t=Math.floor(n/10),o=n%10;return (t<2?'':HAN[t])+(t?'十':'')+(o||!t?HAN[o]:'')};
function normAddr(a){
  a=a.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/臺/g,'台').replace(/\s/g,'').replace(/^((新竹縣|新北市|台北市)?(竹北市|板橋區|萬華區|大安區|士林區|中正區|中山區))*/,'');
  a=a.replace(/(\d+)[-－](\d+)號/g,'$1之$2號').replace(/^[^路街道段巷弄]{1,3}里(\d+鄰)?/,'').replace(/\d+鄰/,'');
  return a.replace(/(\d+)段/g,(m,n)=>han(n)+'段').replace(/(\d+)(?=[路街])/g,(m,n)=>han(n));
}
// 成交資料裡鄰區的門牌帶著區名（本區的不帶），區名要留著，否則會和本區同名的路混在一起
const dealAddr=a=>{const m=a.match(/^..區/);return m?m[0]+normAddr(a.slice(3)):normAddr(a)};
const ST=/^(.+?[路街道](?:[東西南北]?[一二三四五六七八九十]+段|[東西南北]段)?(?:\d+巷)?(?:\d+弄)?)(?:(\d+)(?:之\d+)?號?)?/;
const digits=s=>s.replace(/[一二三四五六七八九十]+(?=樓|$)/g,m=>{const [a,b]=m.includes('十')?m.split('十'):[null,m];return String((a===null?0:(a?HAN.indexOf(a):1)*10)+(b?HAN.indexOf(b):0))});
function makeEngine({cfg,deals,trees,addr}){
  const dist=(x,y,a,b)=>Math.hypot((x-a)*cfg.kx,(y-b)*cfg.ky);
  const streets=new Map(addr.map(r=>[r[0],r]));
  const D=deals.map(r=>({a:r[0],x:r[1],y:r[2],d:r[3],t:r[4],pg:r[5],fl:r[6],tf:r[7],kc:r[8],age:r[9],rm:r[10],npk:r[11],pre:r[12],mon:r[13],ty:r[14],ppe:r[15],lnd:r[16],u:r[17],B:r[18],imp:r[19],name:r[20]}));
  const forest={};for(const t of trees)(forest[t[0]]??=[]).push(t.slice(1));
  function tree([F,T,L,R,M,V],x){let i=0;
    while(i>=0){const v=x[F[i]],mt=M[i]>>1,dl=M[i]&1;let left;
      if(v==null||v!==v)left=mt===2?!!dl:mt===1?!!dl:0<=T[i];
      else if(mt===1&&Math.abs(v)<=1e-35)left=!!dl;
      else left=v<=T[i];
      i=left?L[i]:R[i];}
    return V[-i-1];}
  const run=(q,x)=>forest[q].reduce((s,t)=>s+tree(t,x),0);
  function locate(text){
    const m=normAddr(text).match(ST);if(!m)return null;
    const s=m[1],n=m[2]?+m[2]:null,r=streets.get(s);
    if(!r)return {street:s,missing:true,hint:[...streets.keys()].filter(k=>k.startsWith(s.slice(0,3))&&!/[巷弄]/.test(k)).slice(0,6)};
    if(n==null)return {street:s,no:null};
    let b=null;for(let i=1;i<r.length;i+=3){const e=Math.abs(r[i]-n)+((r[i]-n)%2?.5:0);if(!b||e<b.e)b={e,i:(i-1)/3,no:r[i],x:120.9+r[i+1]/1e5,y:24.7+r[i+2]/1e5};}
    return {street:s,no:n,i:b.i,x:b.x,y:b.y,exact:b.no===n,near:b.no,far:Math.abs(b.no-n)>20};
  }
  function buildings(street,max=24){ // 這條路上有成交的房子，給只知道路名的人挑
    const G=new Map();
    for(const r of D){if(r.B)continue;const m=dealAddr(r.a).match(ST);if(!m||!m[2]||!(m[1]===street||m[1].startsWith(street)))continue;
      const k=m[1]+m[2]+'號',g=G.get(k)||{k,n:0,tf:r.tf,kc:r.kc,age:null,no:+m[2],pgs:[]};g.n++;g.pgs.push(r.pg);if(r.age!=null)g.age=Math.max(0,Math.round((r.age+(cfg.mon-r.mon)/12)*10)/10);G.set(k,g);}
    return [...G.values()].sort((a,b)=>b.n-a.n).slice(0,max).sort((a,b)=>a.no-b.no);
  }
  function guess(street,q){ // 只知道路名時，用總樓層、屋齡、坪數猜是哪一棟
    if(q.tf==null||q.age==null)return null;let best=null;
    for(const b of buildings(street,999)){
      if(b.tf!==q.tf||b.age==null||Math.abs(b.age-q.age)>1.5)continue;
      const hit=b.pgs.some(p=>Math.abs(p-q.pg)<.35),s=(hit?10:0)-Math.abs(b.age-q.age)*2+Math.min(b.n,5)*.2;
      if(!best||s>best.s)best={k:b.k,s,pgHit:hit};}
    return best;
  }
  function mid(street){const r=streets.get(street);if(!r)return null;const i=1+3*Math.floor((r.length-1)/6);return {street,i:(i-1)/3,no:r[i],near:r[i],x:120.9+r[i+1]/1e5,y:24.7+r[i+2]/1e5,exact:false,far:true};}
  function comps(q){
    const a=q.age==null?15:q.age,L=[];
    for(const r of D){
      const dk=dist(r.x,r.y,q.x,q.y);if(dk>=.6||!(r.kc===q.kc||(r.kc<2&&q.kc<2))||r.mon<cfg.cut-30)continue;
      const ta=r.age==null?15:r.age;
      const w=Math.exp(-dk/.06)*Math.exp(-Math.abs(Math.max(ta,0)-Math.max(a,0))/5)*Math.exp(-Math.abs(Math.log(r.pg/q.pg))/.35)*Math.exp(-(cfg.cut-r.mon)/18)*(r.pre?.5:1);
      L.push({r,w,dk});}
    const W=L.reduce((s,o)=>s+o.w,0);if(W<1e-6)return {cu:null,cw:null,c1:null,list:[]};
    L.sort((a,b)=>b.w-a.w);const T=L.slice(0,15),s=T.reduce((v,o)=>v+o.w,0);
    return {cu:T.reduce((v,o)=>v+o.w*o.r.ty,0)/s+cfg.tiq,cw:Math.log(W),c1:T[0].w/s,list:L};
  }
  const nearest=(o,x,y)=>Object.entries(o).map(([n,p])=>({n,km:dist(x,y,p[0],p[1])})).sort((a,b)=>a.km-b.km)[0];
  function parking(x,y,age,type){let s=0,w=0;for(const [a,b,p,g,t] of cfg.pk){if(type&&t!==type)continue;const k=Math.exp(-dist(x,y,a,b)/.25)*Math.exp(-Math.abs(g-(age??10))/6);s+=k*p;w+=k;}return w>1e-9?Math.round(s/w/5)*5:type===2?80:155;}
  // 同一戶過去的成交。hist：{路名門牌號:[[戶別,樓層,總坪,車位坪,民國日期,總價萬,車位數,旗標(1預售簽約 2特殊交易 4登錄備註有非自然身故),總樓層]]}
  let hist=null,ex=null;
  const same=(r,q)=>r[1]===(q.kc===3?0:q.fl)&&(Math.abs(r[2]-q.area)<=.06||(q.npk?q.pa!=null&&Math.abs(r[2]-r[3]-(q.area-q.pa))<=.12&&r[3]!==r[2]:r[3]>0&&Math.abs(r[2]-r[3]-q.area)<=.06));
  const day=d=>`${Math.floor(d/1e4)+1911}-${String(Math.floor(d/100)%100).padStart(2,'0')}-${String(d%100).padStart(2,'0')}`;
  function history(door,q){ // 回傳各戶的成交，新的在前；戶別不同但同層同坪數時會有多戶
    const G=new Map();for(const r of hist?.[door]||[]){if(!same(r,q))continue;const k=digits(r[0]),l=G.get(k)||[];l.push({d:day(r[4]),t:r[5],area:r[2],npk:r[6],pre:!!(r[7]&1),sp:!!(r[7]&2),bad:!!(r[7]&4)});G.set(k,l);}
    return [...G].map(([unit,deals])=>({unit,deals:deals.sort((a,b)=>a.d<b.d?1:-1)}));
  }
  function onRoad(street,q){ // 只知道路名：整條路上同樓層、同坪數、同年份（沒有年份就比總樓層）的各戶
    if(!hist||q.fl==null||!q.area||q.kc===3)return [];const out=[],now=new Date(),y=q.age==null?null:now.getFullYear()+now.getMonth()/12-1911-q.age;
    for(const k in hist){if(!k.startsWith(street))continue;const s=k.replace(/\d+$/,'');if(s!==street&&!/^([東西南北]?[一二三四五六七八九十]+段)?(\d+[巷弄])*$/.test(s.slice(street.length)))continue;
      if(!hist[k].some(r=>r[1]===q.fl&&Math.abs(r[2]-q.area)<=.02&&(r[9]&&y!=null?Math.abs(r[9]+.5-y)<=1.6:q.tf==null||r[8]===q.tf)))continue;
      for(const h of history(k,{...q,npk:0,area:q.area}))if(h.deals.some(d=>Math.abs(d.area-q.area)<=.02))out.push({...h,door:k});}
    return out.sort((a,b)=>a.deals[0].d<b.deals[0].d?1:-1);
  }
  function recent(door,deal,q){ // 前次成交換算到現在的單價（對數）；盲測中只有一年內、或公寓的前次成交有幫助
    if(!deal||deal.pre||deal.sp)return null;const r=D.find(r=>!r.B&&!r.pre&&r.d===deal.d&&Math.abs(r.t-deal.t)<=1&&r.fl===q.fl&&dealAddr(r.a).startsWith(door.replace(/號$/,'')));
    return r&&q.kc!==3&&(cfg.mon-r.mon<=12||q.kc===2)?r.ty+cfg.tiq:null;
  }
  // 社區：建築完成日相同、門牌相連的一群。comm.json 是每個社區的門牌清單，沒列到的門牌自成一棟
  let CM=null,DK=null;
  const doorKey=a=>{const m=dealAddr(a).match(ST);return m&&m[2]?m[1]+m[2]:null};
  const now12=r=>r.age==null?null:r.age+(cfg.mon-r.mon)/12;
  const doorsOf=()=>DK??=new Map(D.filter(r=>!r.B).map(r=>[r,doorKey(r.a)]));
  function community(l,q){ // 門牌本身有成交就用它；沒有的話，找 45 公尺內、樓高和屋齡都相符的成交
    if(!CM)return null;doorsOf();
    let k=l.street+l.no,sure=true;
    if(!hist?.[k]&&!CM.has(k)){sure=false;let b=null;for(const [r,d] of DK){if(!d||r.tf!==q.tf||q.age==null)continue;const e=dist(l.x,l.y,r.x,r.y),g=now12(r);if(e<=.045&&g!=null&&Math.abs(g-q.age)<=1&&!(b?.e<=e))b={e,d}}if(b)k=b.d}
    return {doors:new Set(CM.get(k)||[k]),sure};
  }
  function inside(c,q){ // 同社區的成交：坪數相近、時間近的在前。近 30 個月的另有扣掉車位後的單價
    const near=new Map();for(const [r,d] of DK)if(c.doors.has(d))near.set(d+'|'+r.d+'|'+Math.round(r.t)+'|'+(r.fl??0),r);
    const L=[],Y=cfg.year;let n=0;
    for(const d of c.doors)for(const h of hist?.[d]||[]){if(h[7]&2)continue;n++;const day1=day(h[4]),y=+day1.slice(0,4)+(+day1.slice(5,7)-1)/12,r=near.get(d+'|'+day1+'|'+h[5]+'|'+h[1]),pg=r?.pg??h[2]-h[3];
      if(q.kc!==3&&h[1]===1&&q.fl!==1||pg<=0)continue;
      L.push({door:d,unit:digits(h[0]).replace(/^\d+(?=之|號)/,'').replace(/^號/,''),d:day1,t:h[5],pg,npk:h[6],fl:h[1],tf:h[8],pre:!!(h[7]&1),bad:!!(h[7]&4),u:r?.u??(h[6]?null:h[5]/pg),now:r?Math.exp(r.ty+cfg.tiq):null,imp:r?.imp,s:Math.abs(Math.log(pg/q.pg))/.3+Math.max(0,Y-y)/2});}
    return {n,list:L.sort((a,b)=>a.s-b.s).slice(0,5).sort((a,b)=>a.d<b.d?1:-1)};
  }
  let names=null; // 門牌 → 社區名稱
  // 社區名稱 → 門牌：完全相同，或其中一個是另一個的開頭（例如多了「-某某區」）
  const plainName=t=>t.toLowerCase().replace(/[^\u4e00-\u9fffa-z0-9]/g,'');
  function doorsNamed(name){if(!names)return [];const n=plainName(name),G=new Map();if(n.length<2)return [];
    for(const [d,v] of names){const k=plainName(v),s=k===n?99:Math.min(k.length,n.length)>=4&&(k.startsWith(n)||n.startsWith(k))?Math.min(k.length,n.length):0;if(s){const g=G.get(k)||{s,doors:[]};g.doors.push(d);G.set(k,g)}}
    const B=[...G.values()].sort((a,b)=>b.s-a.s);return B.length&&!(B[1]&&B[1].s===B[0].s)?B[0].doors:[]}
  const nameOf=(door,doors)=>{if(!names)return '';if(names.has(door))return names.get(door);const S=new Set([...(doors||[])].map(d=>names.get(d)).filter(Boolean));return S.size===1?[...S][0]:''};
  let evs=null; // 新聞報導過的死亡事件：[路名,日期,種類,媒體,連結]，報導只寫到路名
  const events=st=>evs&&evs.filter(e=>st.startsWith(e[0]));
  const flagged=(c,skip)=>[...c.doors].flatMap(d=>(hist?.[d]||[]).filter(h=>h[7]&4).map(h=>({door:d,fl:h[1],d:day(h[4])}))).filter(h=>!skip||skip.door!==h.door||!skip.deals.some(x=>x.d===h.d));
  function outside(c,list,q){ // 附近其他社區：屋齡差 5 年內，同一個社區最多 2 筆
    doorsOf();const seen={},out=[];for(const o of list){const r=o.r,d=DK.get(r);if(r.B||!d||c.doors.has(d)||q.age==null)continue;const g=now12(r);if(g==null||Math.abs(g-q.age)>5)continue;
      const id=CM.get(d)?.[0]||d;if((seen[id]=(seen[id]||0)+1)>2)continue;out.push({...r,dk:o.dk,yrs:g,now:Math.exp(r.ty+cfg.tiq)});if(out.length===5)break;}
    return out;
  }
  let pres=[]; // 預售建案，L 每列：主坪數、車位數、總價、簽約日、樓層、總坪數、車位價
  const isMe=(g,q)=>!!q.street&&g.tf===q.tf&&g.at.startsWith(q.street);
  const presales=(x,y,q)=>pres.map(g=>({...g,km:dist(x,y,g.x,g.y),near:[...g.L].sort((a,b)=>Math.abs(a[0]-q.pg)-Math.abs(b[0]-q.pg))[0],me:isMe(g,q),unit:isMe(g,q)?g.L.filter(r=>r[4]===q.fl&&Math.abs(r[5]-q.area)<=.03):[]})).filter(g=>g.me||(g.km<=1.5&&g.last>='2024-04-01')).sort((a,b)=>b.me-a.me||a.km-b.km).slice(0,8);
  let rt=null;
  function route(l){ // 沿路網的距離。w 走路、d 開車；每個門牌存 10 公尺為單位的距離，有多個目的地時再加上是哪一個
    const s=rt?.s[l.street];if(!s||l.i==null)return null;const n=rt.to.reduce((v,t)=>v+(t[2]?2:1),0);let j=l.i*n;
    return rt.to.map(([label,mode,names])=>{const km=s[j++]/100;return {label,mode,km,name:names?names[s[j++]]:null}});
  }
  const REACH={substation:.3,tower:.15,line:.15,waste:.3,gas:.1,funeral:.2,temple:.1,night:.1,industry:.1};
  function nuisance(x,y){const G={};for(const [c,n,a,b] of ex?.nuis||[]){const k=dist(x,y,a,b);if(k<=REACH[c]&&!(G[c]?.km<=k))G[c]={c,n,km:k,m:(G[c]?.m||0)+1};else if(G[c]&&k<=REACH[c])G[c].m++}return Object.values(G).sort((a,b)=>a.km-b.km);}
  function zone(l){const s=ex?.s[l.street];if(!s||l.i==null)return null;let i=l.i,k=-1;for(let j=0;j<s.length;j+=2){if(i<s[j]){k=s[j+1];break}i-=s[j]}return k<0?null:{li:ex.li[k],el:ex.zone?.[k][0],jh:ex.zone?.[k][1]};}
  function builder(l,q){ // 使用執照：先看同門牌，再看緊鄰、同樓高、同年份的一張
    if(!ex?.bld)return null;const y=cfg.year-(q.age??-99);let b=null;
    for(const r of ex.bld){const k=dist(l.x,l.y,r[1],r[2]),eq=r[0]===l.street+l.no+'號',dy=Math.abs(r[4]-y);if(!(dy<=1.6)||r[3]!==q.tf||!(eq||k<.045))continue;const s=(eq?0:1)+k*10+dy*.2;if(!b||s<b.s)b={s,eq,r};}
    if(!b)return null;const r=b.r,c=ex.co||{};return {exact:b.eq,addr:r[0],year:Math.floor(r[4]),homes:r[5],dev:r[6],trust:!!r[7],con:r[8],grade:r[9],gy:r[10],pr:r[11],pn:r[12],devS:c[r[6]]?.d,conS:c[r[8]]?.c};
  }
  // q: x,y,kc,pg(不含車位坪數),fl,tf,age,rm,npk,mez,com,lnd,ppe(車位總價),prior(同一戶前次成交換算現在的單價對數)
  function estimate(q){
    const c=comps(q),near=cfg.geo.map(g=>{const b=nearest(g.p,q.x,q.y);return {k:g.k,label:g.n,name:Object.keys(g.p).length>1&&!g.anon?b.n:null,km:b.km}});
    const f={x:q.x,y:q.y,mon:cfg.mon,pg:q.pg,fl:q.fl,tf:q.tf,flr:q.fl&&q.tf?q.fl/q.tf:null,kc:q.kc,age:q.pre?-1:q.age,rm:q.rm||null,npk:q.npk,mez:q.mez?1:0,com:q.com?1:0,roof:q.roof?1:0,lp:q.kc===3?q.lnd:null,pre:q.pre?1:0,...(cfg.nocu?.includes(q.kc)?{cu:null,cw:null,c1:null}:{cu:c.cu,cw:c.cw,c1:c.c1})};
    for(const g of near)f[g.k]=g.km;
    const v=cfg.fn.map(k=>f[k]);let m=run(.5,v),lo=run(.1,v),hi=run(.9,v);const Q=cfg.q[q.kc===0?0:q.kc===3?2:1];
    if(q.prior!=null){const s=.5*(q.prior-m);m+=s;lo+=s;hi+=s;}
    const l=m-Math.max(m-lo,.04)-Q,h=m+Math.max(hi-m,.04)+Q,T=u=>Math.exp(u)*q.pg+q.ppe;
    return {mid:T(m),lo:T(l),hi:T(h),um:Math.exp(m),ul:Math.exp(l),uh:Math.exp(h),f,near,thin:c.cw==null||c.cw<-1,near5:c.list,
      comps:c.list.filter(o=>!o.r.B).slice(0,5).map(o=>({...o.r,dk:o.dk,now:Math.exp(o.r.ty+cfg.tiq)}))};
  }
  return {doorsNamed,setHist:h=>{hist=h},setExtra:e=>{ex=e},setRoute:r=>{rt=r},route,setComm:c=>{CM=new Map();for(const s of c)for(const d of s)CM.set(d,s)},community,inside,outside,presales,setPre:d=>{pres=d},setEv:d=>{evs=d},setNames:o=>{names=new Map();for(const n in o)for(const d of o[n])names.set(d,n)},nameOf,events,flagged,history,onRoad,recent,nuisance,zone,builder,get ready(){return {comm:!!CM&&!!hist,hist:!!hist,extra:!!ex,names:!!names}},locate,buildings,guess,mid,estimate,parking,run,D,cfg};
}
// 屋況：實價登錄沒有，所以估完再加減，都是粗估。加價用不含車位的權狀坪數，最多一成；重做用室內坪數
const FITS=[null,{n:'要拆掉重做',s:'拆掉<br>重做'},{n:'沒有裝潢',s:'沒有<br>裝潢',u:[0,0]},{n:'只包天花板',s:'只包<br>天花板',u:[0,1]},{n:'有木工和冷氣',s:'木工<br>冷氣',u:[1,2]},{n:'豪華裝潢',s:'豪華<br>裝潢',u:[2,3]}];
const INDOOR=[.66,.75,.95,1]; // 室內（含陽台）占權狀的比例，七區近一年半約 2.3 萬筆成交的中位數；公寓扣一點樓梯間
const REDO=[12,20]; // 重做每坪室內幾萬，雙北 12 到 20，其他區寫在該頁的 AREA.redo：同屋齡的成交價本來就反映了一部分
// 屋齡推算裝潢新舊：3 年內當全新（行情約多四成），5 到 10 年照一般行情，10 年後漸減，20 年以上剩一半（留一半是因為老房子可能後來重裝過）
// 重做要扣幾成：附近同齡房子越老，成交價越已經反映舊屋況，所以扣越少
const DECO=[[3,1.4],[5,1],[10,1],[20,.5]],SHARE=[[10,.8],[20,.5],[30,.5],[40,.3]];
const along=(P,x)=>{if(x<=P[0][0])return P[0][1];for(let i=1;i<P.length;i++)if(x<=P[i][0]){const [a,b]=P[i-1],[c,d]=P[i];return b+(d-b)*(x-a)/(c-a)}return P.at(-1)[1]};
function withFit(r,k,{kc,pg,pp,age,half,redo=REDO}){ // half：前次成交已占估價一半，那一半本來就含屋況
  const f=FITS[k];if(!f)return r;const w=half?.5:1,cap=v=>Math.min(v,r.mid*.1),a=(f.u?f.u.map(u=>cap(u*pg*along(DECO,age))):redo.map(c=>Math.max(-c*pg*INDOOR[kc]*along(SHARE,age),-r.mid*.4)).reverse()).map(v=>v*w),d=(a[0]+a[1])/2;
  const mid=r.mid+d,lo=r.lo+a[0],hi=r.hi+a[1],U=(t,T,u)=>u*(T-pp)/(t-pp);
  return {...r,mid,lo,hi,um:U(r.mid,mid,r.um),ul:U(r.lo,lo,r.ul),uh:U(r.hi,hi,r.uh),fit:{k,name:f.n,d,a,mid0:r.mid,half:!!half}}}
if(typeof module!=='undefined')module.exports={makeEngine,normAddr,withFit,FITS};
