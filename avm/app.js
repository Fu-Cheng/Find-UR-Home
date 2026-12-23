{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nf=n=>Math.round(n).toLocaleString('en-US'),num=i=>{const v=$(i).value.trim();return v===''||!isFinite(v)?null:+v};
const IDS=['addr','kc','pt','age','area','rm','fl','tf','lnd','npk','pa','pp','ask','mez','roof','pre'],CK=['mez','roof','pre'];const A=window.AREA;let E=null,chosen='',unit='',fit=0; // fit：屋況選了哪一級，0 是沒選，見 engine.js 的 FITS
const top=Math.max(...A.acc.map(a=>a[1]));$('acc').innerHTML=A.acc.map(([n,v,c])=>`<span>${n}</span><i class="${v===top?'r':''}" style="width:${v/top*100}%"></i><span>${v}%（${c} 筆）</span>`).join('');
const KIND=['大樓','華廈','公寓','透天'];
function fail(m){fitBox.hidden=true;seenNow=null;facts=null;$('askc').hidden=true;$('say').textContent=m;$('who').textContent='';$('res').innerHTML='';$('more').innerHTML='';past.innerHTML='';$('ctx').innerHTML='';$('same').innerHTML='';$('comps').innerHTML='';$('info').hidden=true;$('dock').hidden=true;formFold()}
// 地址寫的是哪一區：town 是支援的區，bad 是還不能估的地方，rest 是去掉「竹北」「板橋」簡稱後的地址
const TOWNS=[A.town,...Object.keys(A.others)],only=x=>`這間在${x}，目前只能估${TOWNS.join('、')}。`;
function place(text){
  const t=text.replace(/臺/g,'台').replace(/\s/g,'').replace(/^(台灣(省)?)?\d{0,6}/,''),c=(t.match(/^([台新桃高基嘉苗彰南雲屏宜花澎金連][^路街道段\d][縣市])/)||[])[1]||'',r=t.slice(c.length);
  const w=(r.match(/^([^路街道段巷弄號\d]{1,3}?[區鄉鎮市])(?=.)/)||[])[1]||'',full=TOWNS.includes(w)&&(!c||/新北市|新竹縣|台北市/.test(c));
  if(full)return {town:w,rest:text};
  const l=!c&&E?.locate(t);if(l&&!l.missing)return {rest:text};
  if(w||(c&&!/新北市|新竹縣|台北市/.test(c)))return {bad:c+w,rest:text};
  const s=TOWNS.find(n=>r.startsWith(n.slice(0,-1))&&r.length>n.length-1&&!/^([東西南北]?[路街]|大道|公園|紀念堂)/.test(r.slice(n.length-1))); // 中山北路、中正路、大安路是路名，不是區名
  return s?{town:s,rest:r.slice(s.length-1)}:{rest:r}}
function go(town,q){try{localStorage.setItem('avm-handoff',JSON.stringify({...q,city:town}));location.href=A.others[town];return true}catch{note(`這間在${town}，請回首頁選${town}再估一次。`,1);return false}}
const roads={};async function elsewhere(street){ // 這一區沒有的路，到其他支援的區找
  for(const t in A.others){try{roads[t]??=new Set((await (await fetch(A.others[t]+'data/addr.json')).json()).map(r=>r[0]));if(roads[t].has(street))return t}catch(x){console.error(x)}}return null}
const TPE=['萬華區','大安區','士林區','中正區','中山區']; // 台北市的路常跨好幾區（例如新生南路一段），這一區沒有的門牌到市內其他區找
async function sameRoad(street,no){for(const t of TPE){if(!A.others[t])continue;try{const r=(await (await fetch(A.others[t]+'data/addr.json')).json()).find(r=>r[0]===street);if(r)for(let i=1;i<r.length;i+=3)if(r[i]===no)return t}catch(x){console.error(x)}}return null}
async function settle(){ // 地址打完才換區，避免打到一半跳頁
  const text=$('addr').value.trim();if(!E||!text)return;const p=place(text);let t=p.town;
  if(!t&&!p.bad){const l=E.locate(p.rest);if(l?.missing)t=await elsewhere(l.street);else if(l?.no!=null&&!l.exact&&TPE.includes(A.town))t=await sameRoad(l.street,l.no)}
  if(t&&t!==A.town&&$('addr').value.trim()===text)go(t,{form:state()})}
function verdict({ask,mid,lo,hi,pre}){
  if(!ask)return pre?'預售屋只能粗估':'模型估的合理總價';const d=(ask/mid-1)*100,p=Math.abs(d).toFixed(0);
  if(pre)return Math.abs(ask/mid-1)<.02?'預售屋只能粗估，開價和粗估差不多':`預售屋只能粗估，開價比粗估${ask>=mid?'高':'低'} ${p}%`;
  return ask>hi?`開價比估價高 ${p}%，超過合理區間`:ask<lo?`開價比估價低 ${p}%，低於合理區間，先查屋況或特殊原因`:Math.abs(d)<1?'開價和估價差不多':`開價比估價${d>0?'高':'低'} ${p}%，還在合理區間內`}
const unitName=h=>`${h.door}號 ${h.unit.replace(/^\d+(?=之|號)/,'').replace(/^號/,'')}`;
const fitBox=document.createElement('div');fitBox.id='fit';fitBox.hidden=true;fitBox.innerHTML=`<div role="group" aria-label="屋況">${FITS.map((f,i)=>f?`<button type="button" data-f="${i}">${f.s}</button>`:'').join('')}</div><p class="mut" aria-live="polite"></p>`;
const fitNote=(k,d,mid0,a,half)=>!FITS[k]?'':!Math.round(d)?`${FITS[k].n}，不加不減。`:`${FITS[k].n}，依屋齡${d>0?'加':'扣'} ${nf(Math.abs(d))} 萬${a?`（粗估 ${a.map(Math.abs).sort((x,y)=>x-y).map(nf).join(' 到 ')}）`:''}，沒算屋況是 ${nf(mid0)} 萬。${half?'這一戶最近賣過，價格已含部分屋況，只算一半。':''}`;
fitBox.onclick=e=>{const b=e.target.closest('[data-f]');if(!b)return;fit=fit===+b.dataset.f?0:+b.dataset.f;changed()};
const per=u=>u.toFixed(1)+' 萬／坪'; // um：估價的每坪單價，ua：開價的，大樓公寓都不含車位
function priceBar({ask,mid,lo,hi,pp,last,maybe=[],fit,um,ua}){ // maybe：分不出是哪一戶時，每一戶最近一次成交都標上，由左到右編號
  const M=maybe.map(h=>({h,d:h.deals[0]})).sort((a,b)=>a.d.t-b.d.t),vals=[lo,hi,...(ask?[ask]:[]),...(last?[last.t]:[]),...M.map(m=>m.d.t)],a=Math.min(...vals),b=Math.max(...vals),pad=(b-a)*.2||1,x=v=>Math.min(94,Math.max(6,(v-a+pad)/(b-a+2*pad)*100));
  const c=(x(lo)+x(hi))/2,w=Math.max(8,(x(hi)-x(lo))/2),xl=Math.max(6,Math.min(78,c-w)),xh=Math.min(94,Math.max(xl+16,c+w)),G=[]; // 區間很窄時把兩個數字撐開
  M.forEach((m,i)=>{const p=x(m.d.t),g=G.at(-1);if(g&&p-g.p.at(-1)<6){g.p.push(p);g.n.push(i+1)}else G.push({p:[p],n:[i+1]})});
  const list=M.length?`<div class="maybe"><p>同樓層、同坪數的成交，不一定是這一間。知道是哪一戶就點它。</p>${M.map(({h,d},i)=>`<button type="button" data-u="${esc(h.door+'|'+h.unit)}"><i>${i+1}</i><span><b>${ym(d.d)} 成交 ${nf(d.t)} 萬</b><small>${esc(unitName(h))}${tag(d)}${h.deals.length>1?`，共成交 ${h.deals.length} 次`:''}</small></span></button>`).join('')}</div>`:'';
  return `<div class="big"><b>${nf(mid)}<small>萬</small></b>${um>0?`<span><b>${um.toFixed(1)}</b> 萬／坪${pp?'<i>不含車位</i>':''}</span>`:''}</div><p class="mut">${fit?'大約':'八成把握'}落在 ${nf(lo)} 到 ${nf(hi)} 萬${pp?`，<span style="white-space:nowrap">含車位 ${nf(pp)} 萬</span>`:''}</p>
  <div class="bar"><i style="left:${x(lo)}%;width:${x(hi)-x(lo)}%"></i><span style="left:${xl}%">${nf(lo)}</span><span style="left:${xh}%">${nf(hi)}</span>${ask?`<u style="left:${x(ask)}%"></u><b style="left:${ua>0?Math.min(68,Math.max(32,x(ask))):Math.min(84,Math.max(16,x(ask)))}%">開價 ${nf(ask)}${ua>0?`<small>${per(ua)}</small>`:''}</b>`:''}${last?`<s style="left:${x(last.t)}%"></s><em style="left:${Math.min(78,Math.max(22,x(last.t)))}%">${ym(last.d)} 成交 ${nf(last.t)}</em>`:''}${M.map(m=>`<s style="left:${x(m.d.t)}%"></s>`).join('')}${G.map(g=>`<em class="n" style="left:${(g.p[0]+g.p.at(-1))/2}%">${g.n.length>2?`${g.n[0]}–${g.n.at(-1)}`:g.n.join('、')}</em>`).join('')}</div>${list}`}
function calc(){
  const kc=+$('kc').value,npk=num('npk')||0;$('roofw').hidden=!(A.roof&&kc>=2);
  document.querySelectorAll('.land').forEach(e=>e.hidden=kc!==3);document.querySelectorAll('.fl').forEach(e=>e.hidden=kc===3);document.querySelectorAll('.pk').forEach(e=>e.hidden=!npk||kc===3);
  if(!E)return;
  const text=$('addr').value.trim();let far=false,msg='',bad=false,road=null,P=text?place(text):null,off=P&&(P.bad||P.town&&P.town!==A.town),L=text&&!off?E.locate(P.rest):null;$('pick').innerHTML='';
  if(L&&!L.missing&&L.no==null&&$('pre').checked){L=E.mid(L.street);far=true;msg='預售屋還沒有門牌，用路段中間的位置估。'}
  else if(L&&!L.missing&&L.no==null){
    const B=E.buildings(L.street),st=L.street,age0=num('age'),tf0=num('tf'),pg0=(num('area')||0)-(npk&&kc!==3?num('pa')??9.5*npk:0);
    road=E.onRoad(st,{kc,fl:num('fl'),tf:tf0,area:num('area'),age:age0});const doors=new Set(road.map(h=>h.door)),same=!chosen&&doors.size===1?road[0].door+'號':null,g=same?{k:same}:E.guess(st,{tf:tf0,age:age0,pg:pg0,kc}),pick=chosen&&chosen.startsWith(st)?{k:chosen}:null,maybe=!pick&&!g&&road.length?road[0].door+'號':null,use=pick?.k||g?.k||maybe;
    if(use){L=E.locate(use);msg=pick?`用 ${use} 的位置估。`:same?`只有路名，但實價登錄裡同樓層、同坪數的成交只在 ${use}，用這一棟估。不對的話在下面改選。`:maybe?`只有路名。同樓層、同坪數的成交有好幾個門牌，先用 ${use} 的位置估，請在估價結果裡選是哪一戶。`:`只有路名，依樓層和屋齡推測是 ${use} 這一棟${g.pgHit?'，坪數也相符':''}。不對的話在下面改選。`}
    else{L=E.mid(st);far=true;msg=`只有路名，也找不到樓層和屋齡相符的房子，先用${st}中段的位置估，較不準。知道是哪一棟就在下面選，或補上門牌。`}
    B.sort((a,b)=>(b.k===use)-(a.k===use)||(b.tf===tf0)-(a.tf===tf0)||a.no-b.no);
    B.forEach(b=>{const x=document.createElement('button');x.type='button';x.setAttribute('aria-pressed',b.k===use);x.innerHTML=`${esc(b.k)}<small>${b.tf??'?'} 層${KIND[b.kc]}${b.age!=null?`，${b.age} 年`:''}，${b.n} 筆</small>`;
      x.onclick=()=>{chosen=b.k;unit='';typed=null;if(tf0==null&&b.tf){$('tf').value=b.tf;$('kc').value=b.kc}if(age0==null&&b.age!=null)$('age').value=b.age;changed()};$('pick').append(x)})}
  else if(L&&L.missing){msg=`${A.name}門牌裡找不到「${L.street}」。`+(L.hint.length?`是不是${L.hint.join('、')}？`:'請確認路名。');bad=true}
  else if(off){msg=P.bad?only(P.bad):`這間在${P.town}，地址輸入完會自動換過去。`;bad=true}
  else if(!L&&text){msg='看不懂這個地址，請輸入路名加門牌號，例如 文興路一段100號。';bad=true}
  else if(L)msg=L.exact?'已找到門牌位置。':`沒有完全相同的門牌，用 ${L.near} 號的位置估。${L.far?'距離較遠，結果較不準。':''}`;
  $('loc').textContent=msg;$('loc').className=bad?'err':'mut';
  if(!L||bad)return fail(text?'地址確認後就會算出估價。':'先輸入門牌或路名。');
  const pre=$('pre').checked&&kc<2,area=num('area'),age=pre?0:num('age'),tf=num('tf'),fl=num('fl'),lnd=num('lnd');
  const miss=[[area,'權狀坪數'],[age,'屋齡'],[tf,'總樓層'],kc===3?[lnd,'土地坪數']:[fl,'所在樓層']].filter(a=>a[0]==null).map(a=>a[1]);
  if(miss.length)return fail('還差：'+miss.join('、')+'。');
  if(kc!==3&&fl>tf)return fail('所在樓層比總樓層還高，請檢查。');
  const flat=kc!==3,pa=flat&&npk?num('pa')??9.5*npk:0,auto=E.parking(L.x,L.y,age,+$('pt').value)*npk,pp=flat&&npk?num('pp')??auto:0,pg=area-pa;
  $('pp').placeholder=`自動 ${auto}`;$('pa').placeholder=`自動 ${9.5*npk}`;
  if(pg<6)return fail('扣掉車位後不到 6 坪，請檢查坪數。');
  const door=L.street+L.no,atDoor=L.exact===false?[]:E.history(door,{kc,fl,area,npk:flat?npk:0,pa}).map(h=>({...h,door}));
  const sure=!road||!!chosen,H=pre?[]:sure?atDoor:road,id=h=>h.door+'|'+h.unit,picked=H.find(h=>id(h)===unit)||null,one=picked||(H.length===1?H[0]:null),last=one?.deals[0],prior=one&&(picked||sure)?E.recent(one.door,last,{kc,fl}):null;
  const r0=E.estimate({prior,x:L.x,y:L.y,kc,pg,fl:flat?fl:null,tf,age,rm:num('rm'),npk,pre,mez:$('mez').checked,roof:$('roof').checked&&kc>=2,lnd,ppe:pp});
  const r=pre?r0:withFit(r0,fit,{kc,pg,pp,age,half:prior!=null,redo:A.redo});fitBox.hidden=pre;fitBox.querySelectorAll('[data-f]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.f===fit));fitBox.lastChild.textContent=r.fit?fitNote(fit,r.fit.d,r.fit.mid0,r.fit.a,r.fit.half):'';
  const ask=num('ask'),sum={um:r.um,ua:ask?r.um*(ask-pp)/(r.mid-pp):0,fit:!!r.fit,ask,mid:r.mid,lo:r.lo,hi:r.hi,pre,pp,last,maybe:one?[]:H.slice(0,8)};
  $('say').textContent=verdict(sum);
  $('res').innerHTML=priceBar(sum);const pu0=pre?preUnit(L,{pg,fl,tf,area,ask,street:L.street}):unitNote(H,one,last,prior,ask,!!picked||sure);const show=!!pu0&&(pre||!!one);past.innerHTML=show?pu0:'';const pu=show?'':pu0,W=E.route(L),go1=W?.[0];
  $('more').innerHTML=`${pre?`<p class="warn">${A.pre}</p>`:''}${far&&!pre?'<p class="warn">不知道是哪一棟，只用路段中間的位置估，結果較不準。</p>':''}${r.thin?`<p class="warn">附近相似的成交很少，這個估價較不準，誤差中位數約 ${A.thin}%。</p>`:''}${A.warn[kc]?`<p class="warn">${A.warn[kc]}</p>`:''}
  <div class="folds">${pu?fold('unit','這一戶過去的成交',!E.ready.hist?'載入中…':H.length?`可能的有 ${H.length} 戶`:'沒有找到',pu):''}${fold('ppp','每坪單價',`${ask?`開 ${(r.um*(ask-pp)/(r.mid-pp)).toFixed(1)}，`:''}估 ${r.um.toFixed(1)} 萬`,`<dl>${ask?`<div><dt>開價的單價（${flat?'不含車位':'含土地'}）</dt><dd>${(r.um*(ask-pp)/(r.mid-pp)).toFixed(1)} 萬／坪${flat&&npk&&num('pa')==null?`<small>車位坪數先當 ${pa} 坪</small>`:''}</dd></div>`:''}<div><dt>估價的單價${ask?'':`（${flat?'不含車位':'含土地'}）`}</dt><dd>${r.um.toFixed(1)} 萬／坪</dd></div><div><dt>估價的單價區間</dt><dd>${r.ul.toFixed(1)}–${r.uh.toFixed(1)}</dd></div></dl>`)}${fold('way','車站和學校多遠',go1?`${esc(go1.label)} ${far1(go1.km)}`:'載入中…',`<dl>${way(W)}</dl><p class="mut" style="margin:10px 0 0">距離沿著實際道路算，走路以每分鐘 80 公尺估，不含等紅燈。車站算到站體中心，學校算到校園邊，到出口或校門可能差一點。</p>`)}</div>${A.map?`<a class="onmap" href="${A.map}">在地圖上看</a>`:''}`;
  cname=naming(L,{kc,tf,age,far,pre,pg,fl,street:L.street,area});$('who').innerHTML=`<span class="cm">社區：${cname?`<b>${esc(cname)}</b>${typed==null&&!shotName?'<i>推測</i>':''}`:''}<button type="button" data-c="e">${cname?'改':'填名稱'}</button>${cname?'<button type="button" data-c="x">清空</button>':''}</span>${esc(L.street)}${L.no&&!far?`${L.no}號`:''}${flat?`，${fl} 樓`:''}，${area} 坪，<em class="nb">${pre?'預售':`屋齡 ${age} 年`}</em>`;
  seenNow={L,far,kc,pre,fl:flat?fl:null,tf,age:pre?null:age,area,ask,mid:r.mid,lo:r.lo,hi:r.hi,mid0:r.fit?.mid0,um:r.um,name:cname,guess:!!cname&&typed==null&&!shotName,sure:!far&&(!road||!!chosen)};if(track)later();else adopt();
  facts={L,q:{kc,fl:flat?fl:null,tf,age,pg,far,pre,street:L.street,area,ask,npk,rm:num('rm')},r,pp,ppGiven:num('pp')!=null,one,H,sure:!!picked||sure,name:cname,guess:!!cname&&typed==null&&!shotName};$('askc').hidden=false;$('info').hidden=false;fd.querySelector('em').textContent=`${KIND[kc]}，${area} 坪${flat?`，${fl}/${tf} 樓`:''}`;formFold();
  $('dk').innerHTML=`<small>${per(r.um)}</small>${nf(r.mid)} 萬`;dock();[live,past,more].flatMap(e=>[...e.querySelectorAll('[data-u]')]).forEach(x=>x.onclick=()=>{unit=x.dataset.u;chosen=unit.split('|')[0]+'號';changed()});context(L,{kc,tf,age,far,pre},door,one);
  deals(L,{kc,fl,tf,age,pg,far,pre,street:L.street,area,ask},r.near5);
}
const ym=d=>`${d.slice(0,4)}/${+d.slice(5,7)}`,tag=d=>(d.pre?'，預售時簽約':'')+(d.sp?'，特殊關係或非一般交易':'')+(d.bad?'，備註寫有非自然身故':'');
const size=c=>`${c.pg.toFixed(1)} 坪${c.npk?`＋${c.npk} 車位`:''}`;
const deal=(name,c,where)=>`<li><b>${esc(name)}</b><span class="p">${nf(c.t)} 萬</span><span class="mut">${esc(c.d)}${c.pre?'（預售時簽約）':''}${c.bad?'（備註寫有非自然身故）':''}，${where}${c.imp?'，車位價為推估':''}</span><span class="mut" style="text-align:right">${c.u?`${c.u.toFixed(1)} 萬／坪`:'含車位，未拆單價'}${c.now?`<br>換算現在 ${c.now.toFixed(1)}`:''}</span></li>`;
function preUnit(L,q){ // 預售登錄裡同一條路、同樓層、同坪數的簽約
  return E.presales(L.x,L.y,q).flatMap(g=>g.unit.map(r=>`<p class="unit"><b>${esc(g.name)}有同樓層、同坪數的簽約紀錄：${nf(r[2])} 萬</b><br>${esc(r[3])} 簽約，${r[4]} 樓，${r[5].toFixed(2)} 坪${r[1]?`，含車位${r[6]?` ${nf(r[6])} 萬`:''}`:''}，很可能就是這一戶。${q.ask?`這次開價比當時${q.ask>=r[2]?'多':'少'} ${nf(Math.abs(q.ask-r[2]))} 萬（${Math.abs((q.ask/r[2]-1)*100).toFixed(0)}%）。`:''}</p>`)).join('')}
const hint=(k,t)=>{document.querySelector(`[data-k=${k}] summary em`).textContent=t};
function deals(L,q,near){
  if(!E.ready.comm){$('same').innerHTML=$('comps').innerHTML='<li>載入中…</li>';return}
  const c=q.far?{doors:new Set(),sure:false}:E.community(L,q),o=E.outside(c,near,q);let h;
  if(q.pre){const S=E.presales(L.x,L.y,q),hit=S.filter(g=>g.me);h=(hit.length?`<li><b>可能就是這個建案：${hit.map(g=>esc(g.name)).join('、')}</b><span class="mut">同一條路、同樣 ${q.tf} 層，有預售登錄。請對一下案名，是的話，它的單價最值得參考。</span></li>`:'')+'<li class="mut">這裡列附近 1.5 公里內、近 30 個月有預售成交的建案，單價都不含車位。</li>'+(S.map(g=>`<li><b>${esc(g.name)}</b><span class="p">${g.med.toFixed(1)} 萬／坪</span><span class="mut">${esc(g.at)}，直線約 ${g.km<1?Math.max(10,Math.round(g.km*100)*10)+' 公尺':g.km.toFixed(1)+' 公里'}${g.rough?'（位置是概略的）':''}，${g.tf} 層，${g.n} 筆，最近 ${esc(g.last)}。坪數最接近的一筆：${g.near[0].toFixed(1)} 坪${g.near[1]?`＋${g.near[1]} 車位`:''}，${nf(g.near[2])} 萬</span><span class="mut" style="text-align:right">${g.n>4?`多在 ${g.lo.toFixed(0)}–${g.hi.toFixed(0)}`:''}</span></li>`).join('')||'<li>附近沒有預售成交。</li>')}
  else if(q.far)h='<li>還不知道是哪一棟，所以分不出同社區。請先選門牌。</li>';
  else{const s=E.inside(c,q),many=c.doors.size>1;
    h=(c.sure?'':`<li class="mut">這個門牌沒有成交過，依位置、樓高和屋齡判斷是同一個社區。</li>`)+(s.list.map(x=>deal(`${x.door}號 ${x.unit}`,x,`${size(x)}${q.kc===3?'':`，${x.fl||'?'}/${x.tf||'?'} 樓`}`)).join('')||'<li>這個社區在 2012 年 8 月以後沒有找到一般成交。</li>')+(s.n>s.list.length?`<li class="mut">這個社區${many?`（${c.doors.size} 個門牌）`:''}從 2012 年 8 月起共 ${s.n} 筆，這裡列坪數和時間最接近的 ${s.list.length} 筆。</li>`:'')}
  $('same').innerHTML=h;const s1=q.far||q.pre?null:E.inside(c,q);hint('same',q.pre?'附近預售建案':s1?s1.n?`${s1.n} 筆`:'沒有找到':'先選門牌');hint('comps',o.length?`${o.length} 筆`:'沒有');
  $('comps').innerHTML=o.map(x=>deal(x.a,x,`${size(x)}，${x.kc===3?`${x.tf??'?'} 層透天，地 ${x.lnd} 坪`:`${x.fl??'?'}/${x.tf??'?'} 樓`}，屋齡 ${Math.max(0,x.yrs).toFixed(0)} 年，直線 ${Math.max(10,nf(x.dk*100)*10)} 公尺`)).join('')||'<li>600 公尺內沒有屋齡相近的成交。</li>'}
const far1=km=>km<1?Math.max(10,Math.round(km*100)*10)+' 公尺':km.toFixed(1)+' 公里';
const way=a=>a?a.map(g=>`<div><dt>${esc(g.label)}</dt><dd>${g.km<1?Math.max(10,Math.round(g.km*100)*10)+' 公尺':g.km.toFixed(1)+' 公里'}<small>${g.name?esc(g.name)+'，':''}${g.mode==='d'?'開車路程':`走路約 ${Math.max(1,Math.round(g.km*1000/80))} 分`}</small></dd></div>`).join(''):'<div><dt>到車站和學校的路程</dt><dd><small>載入中…</small></dd></div>';
function unitNote(H,one,last,prior,ask,sure){
  if(!E.ready.hist)return '<p class="mut">正在找這一戶過去的成交…</p>';
  if(!H.length)return `<p class="mut">沒有找到這一戶過去的成交。這很常見：${A.name} 2025 年以後轉手的房子，約${A.nohist}成在 2012 年 8 月以後沒有更早的成交紀錄。可能是更早以前買的，或是繼承、贈與。也請確認門牌、樓層和權狀坪數有沒有填對。</p>`;
  const opts=H.length>1?`<div class="units">${H.slice(0,8).map(h=>`<button type="button" data-u="${esc(h.door+'|'+h.unit)}" aria-pressed="${h===one}">${esc(unitName(h))}<small>${ym(h.deals[0].d)} ${nf(h.deals[0].t)} 萬${tag(h.deals[0])}</small></button>`).join('')}</div>`:'';
  if(!one)return H.length>8?`<p class="mut">同樓層、同坪數共有 ${H.length} 戶成交過，圖上只標最近的 8 戶。</p>`:''; // 都標在區間圖上了
  const up=ask?(ask/last.t-1)*100:null;
  return `<div class="unit"><b>${sure?'這一戶':'很可能是這一戶：'+esc(one.door)+'號，'}在實價登錄成交過 ${one.deals.length} 次</b><br>${one.deals.slice(0,5).map(d=>`${d.d}　${nf(d.t)} 萬${tag(d)}`).join('<br>')}${up!=null?`<br>這次開價比最近一次${up>=0?'高':'低'} ${Math.abs(up).toFixed(0)}%。`:''}<br><small>${prior!=null?'最近一次成交已算進估價，占一半權重。':sure?'最近一次成交只供對照：測試時，超過一年的大樓成交、預售簽約和特殊交易直接算進去反而較不準。':'只有路名，是依樓層、坪數和年份對到的，所以只供對照。測試時約八成對到的是同一戶，請向仲介確認門牌。'}</small>${opts}</div>`}
const NUI={substation:'變電所',tower:'高壓電塔',line:'高壓電線',waste:'垃圾或回收場',gas:'加油站',funeral:'殯葬設施或業者',temple:'宮廟',night:'KTV 或夜店',industry:'工業用地'};
// 可以展開的一列：標題、右邊一句重點、點開才看到的內容。展開過哪些會記住，換一間也一樣
let folds;try{folds=new Set(JSON.parse(localStorage.getItem('fuh.open')||'[]'))}catch{folds=new Set()}
const fold=(k,h,v,b)=>`<details class="fold" data-k="${k}"${folds.has(k)?' open':''}><summary><span>${h}</span><em>${v||''}</em></summary><div class="fb">${b}</div></details>`;
document.addEventListener('toggle',e=>{const k=e.target.dataset?.k;if(!k||k==='form'||!e.target.isConnected||folds.has(k)===e.target.open)return;e.target.open?folds.add(k):folds.delete(k);try{localStorage.setItem('fuh.open',JSON.stringify([...folds]))}catch{}},true);
const li=a=>`<ul class="n">${a.map(t=>`<li>${t}</li>`).join('')}</ul>`;
function school(z,n){const f=a=>a.map(([s,c])=>esc(s)+(c?`（${esc(c)}）`:'')).join('、'),b=z.filter(e=>!e[2]),s=z.filter(e=>e[2]);
  return `<b>${n}</b>：${b.length?f(b):''}${b.length&&s.length?'；':''}${s.length?`共同或自由學區 ${f(s)}`:''}`}
const pct=v=>Math.abs(v)<3?'和附近同齡房屋差不多':`比附近同齡房屋${v>0?'高':'低'}約 ${Math.abs(v)}%`;
const GOV=A.gov||'新北市',stat=(s,w)=>s&&s[0]?`${GOV}執照資料裡有 ${s[0]} 件${w}、共 ${nf(s[1])} 戶（${s[2]}–${s[3]} 年）${s.length>4?`；在${A.name}有 ${s[4]} 棟可比，成交單價${pct(s[6])}`:''}。`:'';
let facts=null; // 目前這間算出來的東西，給 brief.js 整理成帶去 Claude 的分析
let cname='',typed=null,shotName=''; // 社區名稱：自己填的 → 截圖上的 → 門牌對到的 → 預售登錄對到的
function naming(L,q){if(typed!=null)return typed;if(shotName)return shotName;if(q.far&&!q.pre)return '';
  if(q.pre){const S=E.presales(L.x,L.y,q).filter(g=>g.me),u=S.filter(g=>g.unit.length),g=u.length===1?u[0]:S.length===1?S[0]:null;return g?g.name:''}
  const c=E.ready.comm?E.community(L,q):null;return E.nameOf(L.street+L.no,c?.doors)}
const find=(what,site)=>{const r=what.replace(/(\d+巷)?(\d+弄)?$/,''),n=cname?`"${cname}"`:`"${r}"`;return site?`https://www.google.com/search?q=${encodeURIComponent('site:unluckyhouse.com '+n)}`:`https://www.google.com/search?tbm=nws&q=${encodeURIComponent(`${A.name} ${n} (墜樓 OR 跳樓 OR 輕生 OR 命案 OR 火警 OR 身亡)`)}`};
function incidents(L,q,one){ // 這一戶 → 同社區 → 同一條路，把握程度分開寫
  const c=q.far||q.pre||!E.ready.comm?null:E.community(L,q),F=c?E.flagged(c,one):[],V=E.events(L.street),T=[];
  if(one?.deals.some(d=>d.bad))T.push('<b>這一戶</b>：實價登錄備註寫有非自然身故');
  for(const f of F)T.push(`<b>同社區</b>：${esc(f.door)}號${f.fl?` ${f.fl} 樓`:''}在 ${esc(f.d)} 成交時，實價登錄備註寫有非自然身故`);
  for(const e of V||[])T.push(`<b>同一條路，不確定是不是這個社區</b>：${esc(e[1])} ${esc(e[0])}有${esc(e[2])}死亡事件，<a href="${esc(e[4])}" target="_blank" rel="noopener">${esc(e[3])}報導</a>`);
  return T}
function incident(L,T){const V=E.events(L.street);
  return `${T.length?li(T):`<p>${V?'目前查不到，不代表沒有。':'載入中…'}</p>`}<label for="cn">社區名稱</label><input id="cn" data-st="${esc(L.street)}" type="text" value="${esc(cname)}" placeholder="查不到，可以自己填"><p class="lk"><a id="cn1" href="${esc(find(L.street))}" target="_blank" rel="noopener">查這裡的意外新聞</a><a id="cn2" href="${esc(find(L.street,1))}" target="_blank" rel="noopener">查凶宅網的討論</a><a href="https://www-ws.land.ntpc.gov.tw/001/upload/oldfile/userfiles/fe/file/0721%E5%87%B6%E5%AE%85%E9%80%99%E6%A8%A3%E6%9C%89%E7%AE%97%E5%97%8E.pdf" target="_blank" rel="noopener">官方怎麼認定凶宅</a></p>`}
function context(L,q,door,one){
  if(!E.ready.extra){$('ctx').innerHTML='<p class="mut">載入中…</p>';return}
  let h='';if(q.far)h+='<p class="mut">還不知道是哪一棟，以下用路段中間的位置查，僅供參考。</p>';
  const z=E.zone(L),N=E.nuisance(L.x,L.y),b=q.far||q.pre?null:E.builder(L,q);
  const el=z?.el?.find(e=>!e[2])||z?.el?.[0],T=incidents(L,q,one);
  h+=fold('school','學區',el?esc(el[0]):z?esc(z.li):'查不到','<p class="mut">115 學年度</p>'+(z&&!z.el?`<p>${esc(z.li)}。學區還沒放進來，請先用里名到學校或教育局網站查。</p>`:z?`<p>${esc(z.li)}</p>${li([school(z.el,'國小'),school(z.jh,'國中')])}<p class="mut">括號是限定的鄰，沒寫就是全里。鄰別請看戶籍或問里辦公處。額滿學校可能改分發，最後以學校公告為準。</p>`:'<p>查不到這個門牌的里別。</p>'));
  h+=fold('nuis','嫌惡設施',N.length?`${NUI[N[0].c]} ${Math.max(10,Math.round(N[0].km*100)*10)} 公尺${N.length>1?`，共 ${N.length} 種`:''}`:'附近沒有',(N.length?li(N.map(g=>`<b>${NUI[g.c]}</b>：${g.n&&g.n!==NUI[g.c]?esc(g.n)+'，':''}直線約 ${Math.max(10,Math.round(g.km*100)*10)} 公尺${g.m>1&&!['line','industry'].includes(g.c)?`，附近共 ${g.m} 處`:''}`)):'<p>開放地圖上，附近沒有列到的嫌惡設施。</p>'));
  h+=fold('event','凶宅和意外',T.length?`<b class="red">有 ${T.length} 則</b>`:E.events(L.street)?'目前查不到':'載入中…',incident(L,T));
  const MK='<p class="mut">甲、乙、丙等是營造廠的法定登記等級，看資本額、年資和承攬業績，不是施工品質的分數。建商沒有官方等級，所以用它蓋過的房子賣得比附近高或低來看。營造廠現在的等級可在 <a href="https://cloudbm.cpami.gov.tw/CPTL/" target="_blank" rel="noopener">國土管理署</a> 查。</p>';
  if(q.pre)h+=fold('build','建商和營造廠','還查不到','<p>預售屋還沒有使用執照，查不到。請看建案的建造執照，上面有起造人和承造人。</p>');
  else if(A.builder){h+=fold('build','建商和營造廠',b?esc(b.dev&&!b.trust?b.dev:b.con||'查不到建商'):'查不到',(b?`${b.exact?'':`<p class="mut">依位置、樓高和年份對到 ${esc(b.addr)} 的使用執照，很可能是同一案。</p>`}${li([
    `<b>建商</b>：${b.dev?b.trust?`執照登記在${esc(b.dev)}名下，這是信託或融資的登記人，查不到實際建商。`:`${esc(b.dev)}。${stat(b.devS,'使用執照')}`:A.nodev||'執照登記為個人或沒有資料。'}`,
    `<b>營造廠</b>：${b.con?esc(b.con)+'。':'沒有資料。'}${b.con?b.grade?`<b class="gr">${b.grade}等</b>${b.gy?`（民國 ${b.gy} 年紀錄）`:''} `:'等級查不到。':''}${stat(b.conS,'使用執照')}`,
    ...(b.pr!=null?[`<b>這棟的市場評價</b>：${b.pn} 筆成交，單價${pct(b.pr)}。`]:[])])}`:`<p>${GOV}公開的使用執照裡沒有對到這一棟。${A.bldnote||'資料只有部分建案，較早的房子常常沒有。'}</p>`)+MK)}
  else h+=fold('build','建商和營造廠','還沒有資料',`<p>${A.nobld||'新竹縣的建照資料目前連不上，還不能自動帶入。'}請向仲介要使用執照影本，上面的起造人通常是建商，承造人是營造廠。</p>`);
  $('ctx').innerHTML=h}
let seen=false;const dock=()=>{$('dock').hidden=seen||document.body.classList.contains('listing')||document.body.classList.contains('away')||!$('dk').textContent||!$('res').innerHTML};
const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting;dock()});io.observe($('out'));
$('dock').onclick=()=>$('out').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
const state=()=>Object.fromEntries(IDS.map(i=>[i,CK.includes(i)?$(i).checked:$(i).value]).concat([['chosen',chosen],['unit',unit],['nm',typed],['sn',shotName],['cur',cur],['fit',fit]]));
const put=s=>{chosen=s.chosen||'';unit=s.unit||'';fit=FITS[s.fit]?+s.fit:0;typed=s.nm??null;shotName=s.sn||'';IDS.forEach(i=>{if(i in s)CK.includes(i)?$(i).checked=!!s[i]:$(i).value=s[i]})};
$('addr').addEventListener('input',()=>{chosen='';unit='';fit=0;typed=null;shotName='';if(cur!=null){flush();pend=cur;cur=null;at=null}track=false;clearTimeout(tm);tm=0});$('addr').addEventListener('change',settle);
function note(t,err){$('ist').textContent=t;$('ist').className=err?'err':''}
let shots=[]; // 截圖只留在記憶體裡
const F=[['price','開價（萬，含車位）','dec'],['address','地址','text'],['total','權狀總坪數（含車位）','dec'],['age','屋齡（年）','dec'],['floor','所在樓層','num'],['floors','總樓層','num'],['type','型態','sel'],['rooms','幾房','num'],['pkCount','車位數','num'],['pkPrice','車位總價（萬）','dec'],['pkArea','車位坪數','dec'],['pkType','車位型態','sel']];
const TYPE=[['0','電梯大樓（11 層以上）'],['1','華廈（10 層以下有電梯）'],['2','公寓（沒電梯）'],['3','透天厝']],PKT=[['0','不確定'],['1','平面'],['2','機械']];
const kindOf=o=>{const t=o.type||'';return /透天|別墅/.test(t)?3:/公寓/.test(t)?2:/華廈/.test(t)?1:o.floors&&o.floors<=10?1:0};
// 讀到的資料由程式自己核對：ok 有別的數字能驗證、read 讀到了、ask 有疑問、miss 沒讀到。只有 ask、miss 會標在表格上
function judge(o,v){
  const R={},g=(k,s,m)=>R[k]={s,m},conf=k=>Math.min(1,...(o.src[k]||[]).map(p=>p.conf??1)),n=k=>v[k]===''||v[k]==null?null:+v[k];
  for(const [k] of F)v[k]===''||v[k]==null?g(k,'miss','沒讀到，請補上'):conf(k)<.9?g(k,'ask','字不太清楚，請確認'):g(k,'read','讀到了');
  for(const k in o.alts)if(R[k]&&R[k].s!=='miss')g(k,'ask','截圖裡有不同的數字：'+[...new Set(o.alts[k].map(a=>a.v))].join('、'));
  const near=(a,b)=>Math.abs(a/b-1)<.004,P=n('price'),T=n('total'),pk=n('pkPrice')||0,pa=n('pkArea')||0,U=[['uIn',o.uIn],['uEx',o.uEx],['u',o.u]].filter(u=>u[1]);
  if(P&&T){const a=U.find(u=>near(P/T,u[1])),b=U.find(u=>pa&&T>pa&&near((P-pk)/(T-pa),u[1]));
    if(a||b&&!o.pkDerived){g('price','ok',`和單價 ${(a||b)[1]} 萬、坪數算起來相符`);if(R.total.s!=='miss')g('total','ok','和開價、單價相符')}
    else if(U.length&&!b)g('price','ask',`和單價 ${U.map(u=>u[1]).join('、')} 萬、坪數算起來不符，開價、坪數或車位可能有一個讀錯`);
    }
  const inner=[o.mainAux,o.mainAux!=null&&o.aux?o.mainAux+o.aux:null,o.main!=null?o.main+(o.aux||0)+(o.bal||0):null,o.main!=null?o.main+(o.aux||0):null].filter(x=>x!=null);
  if(T&&o.common!=null&&inner.length&&!o.pkDerived){const ok=inner.some(x=>Math.abs(x+o.common+pa-T)<=.035);if(ok){g('total','ok','各項坪數加起來相符');if(pa)g('pkArea','ok','各項坪數加起來相符')}else if(R.total.s!=='ok')g('total','ask','主建物、附屬、共有和車位加起來不等於總坪數')}
  if(T&&(T<6||T>260))g('total','ask','坪數不太合理');if(pa&&T&&pa>=T)g('pkArea','ask','車位坪數比總坪數大');
  const fl=n('floor'),tf=n('floors'),age=n('age'),kc=+v.type;
  if(fl&&tf){if(fl>tf){g('floor','ask','比總樓層還高');g('floors','ask','比所在樓層低')}}
  if(age!=null&&(age<0||age>70))g('age','ask','屋齡不太合理');
  if(v.presale)g('age','read','預售屋，不用填屋齡');
  if(!o.type&&v.type!==''&&!v._type)g('type',!(n('floors')>7)?'ask':'read','沒讀到型態，依總樓層猜的');else if(o.type)g('type','read',`截圖寫「${o.type}」`);
  if(+v.type===3){g('floor','read','透天不用填');}
  const has=+v.pkCount>0;if(!has){g('pkCount',o.parkingSeen||v._pkCount?'read':'ask',o.parkingSeen?'沒有車位':'沒看到車位，請確認是不是沒有');for(const k of['pkPrice','pkArea','pkType'])g(k,'hide','')}
  else{if(R.pkPrice.s==='miss')g('pkPrice','opt','沒寫，會用附近行情估');if(R.pkArea.s==='miss')g('pkArea','opt','沒寫，先用一個 9.5 坪估');else if(o.pkDerived&&!v._pkArea)g('pkArea','read','從其他數字倒推的');if(!+v.pkType)g('pkType','opt','不確定也可以估')}
  if(R.rooms.s==='miss')g('rooms','opt','沒讀到，可以留空');
  if(E&&o.city===A.town&&v.address&&!v.presale&&tf&&age!=null){const l=E.locate(v.address);if(!l||l.missing)g('address','ask',`${A.name}門牌裡找不到這條路，請確認路名`);
    else{const h=E.onRoad(l.street,{kc,fl,tf,area:T,age});if(h.length&&fl&&T){for(const k of['floor','total'])if(R[k].s==='read')g(k,'ok','實價登錄有同樓層、同坪數的成交');if(R.address.s==='read')g('address','ok','實價登錄對得到')}
      else if(R.address.s==='read'&&!E.buildings(l.street,999).some(b=>b.tf===tf&&b.age!=null&&Math.abs(b.age-age)<=2)&&l.no==null)for(const k of['floors','age'])if(R[k].s==='read')g(k,'ask',`近期成交裡，這條路沒有 ${tf} 層、${age} 年左右的房子，請再看一眼`)}}
  if(E&&o.city===A.town&&v.address&&R.address.s==='read'&&v.presale){const l=E.locate(v.address);if(!l||l.missing)g('address','ask','找不到這條路，請確認路名')}
  if(R.price.s!=='miss'&&o.pkSeparate&&pk&&!v._price)g('price','ask','截圖寫不含車位，已加上車位價，請確認');
  return R}
// 社區名前面的樓房圖示常被讀成一個字（圍、自、匪…）。圖示和名稱之間的空隙比字距大，剩下的寬度也少一個字，看截圖就分得出來
function dropIcon(o){
  const t=o.community,b=o.src.community?.at(-1),c=t&&t.length>2&&b&&crop([b]);if(!c)return;
  const {width:w,height:h}=c,d=c.getContext('2d').getImageData(0,0,w,h).data,lum=i=>d[i]*.3+d[i+1]*.59+d[i+2]*.11,col=[];
  let lo=255,hi=0,dark=0,top=h,bot=0;for(let i=0;i<d.length;i+=4){const v=lum(i);lo=Math.min(lo,v);hi=Math.max(hi,v)}const mid=(lo+hi)/2;for(let i=0;i<d.length;i+=4)if(lum(i)<mid)dark++;const inv=dark>w*h/2;
  for(let x=0;x<w;x++){let n=false;for(let y=0;y<h;y++)if(lum((y*w+x)*4)<mid!==inv){n=true;top=Math.min(top,y);bot=Math.max(bot,y)}col.push(n)}
  const em=bot-top+1,x0=col.indexOf(true),end=col.lastIndexOf(true);let last=x0,at=0;
  for(let x=x0;x<x0+em*1.8&&x<w;x++)if(col[x]){if(x-last-1>=em*.22&&last-x0>=em*.6){at=x;break}last=x}
  if(!at)return;const wide=s=>[...s].reduce((n,c)=>n+(/[\u4e00-\u9fff]/.test(c)?1:.62),0)+(/[>›〉] *$/.test(b.text)?.9:0),rest=(end-at)/em;
  if(Math.abs(rest-wide(t.slice(1)))<Math.abs(rest-wide(t)))o.community=t.slice(1).trim()}
async function review(o){ // 讀完直接填表、估價
  dropIcon(o);
  if(!o.city&&o.address){const p=place(o.src.address?.[0]?.text||o.address);if(p.bad)return note(only(p.bad),1);const l=E?.locate(o.address);o.city=p.town||(l?.missing?await elsewhere(l.street):null)}
  const got=[o.price,o.total,o.age??(o.presale||null),o.floors,o.address].filter(v=>v!=null).length;
  if(got<2)return note('這張讀不出物件資料。請截到有總價、坪數、屋齡和樓層的畫面，再選一次。',1);
  if(o.city&&o.city!==A.town&&!A.others[o.city])return note(only(o.city),1);
  const v={price:o.price==null?'':o.pkSeparate&&o.pkPrice?o.price+o.pkPrice:o.price,address:o.address||'',total:o.total??'',age:o.age??'',floor:o.floor??'',floors:o.floors??'',type:String(kindOf(o)),rooms:o.rooms??'',pkCount:o.parking?o.pkCount:0,pkPrice:o.pkPrice??'',pkArea:o.pkArea??'',pkType:String(o.pkType||0),presale:!!o.presale};
  const R=judge(o,v),ps=o.prices.filter(p=>p.kind!=='車位價');
  if(R.price.s==='read'&&ps.length>1)R.price={s:'ask',m:'截圖上有好幾個價格，不對的話點選開價'};
  const flags=F.filter(([k])=>/ask|miss/.test(R[k].s)&&!(k==='floor'&&+v.type===3)).map(([k])=>({k,m:R[k].m,pic:crop(o.src[k==='pkCount'||k==='pkType'?'parking':k])?.toDataURL('image/jpeg',.85)||'',opts:k==='price'?ps.filter(p=>p.v!==+v.price).slice(0,3).map(p=>[p.v,p.kind]):[]}));
  const q={...v,community:o.community||'',commAddr:!!o.addressOfCommunity,city:o.city,seen:o.seen,roof:o.roof,mez:o.mez,land:o.land,flags,ok:F.filter(([k])=>R[k].s==='ok').map(f=>f[0])};shots=[];
  if(o.city&&o.city!==A.town)return go(o.city,q);
  fill(q)}
function crop(boxes){ // 從截圖剪出這一欄的位置，連同左右一點空間
  const b=(boxes||[]).filter(p=>shots[p.page]);if(!b.length)return null;const pg=b[0].page,B=b.filter(p=>p.page===pg),h=Math.max(...B.map(p=>p.h));
  const x0=Math.max(0,Math.min(...B.map(p=>p.x))-h*.5),y0=Math.max(0,Math.min(...B.map(p=>p.y))-h*.25),im=shots[pg],x1=Math.min(im.width,Math.max(...B.map(p=>p.x+p.w))+h*.5),y1=Math.min(im.height,Math.max(...B.map(p=>p.y+p.h))+h*.25);
  const c=document.createElement('canvas');c.width=Math.round(x1-x0);c.height=Math.round(y1-y0);c.getContext('2d').drawImage(im,x0,y0,x1-x0,y1-y0,0,0,c.width,c.height);return c}
const BOX={price:'ask',address:'addr',total:'area',age:'age',floor:'fl',floors:'tf',type:'kc',rooms:'rm',pkCount:'npk',pkPrice:'pp',pkArea:'pa',pkType:'pt'},title=k=>F.find(f=>f[0]===k)[1].replace(/（.*/,'');
let left=[],good=[];
function unflag(id){left=left.filter(k=>BOX[k]!==id);const w=$(id)?.parentElement;if(w?.classList.contains('dbt')){w.classList.remove('dbt');w.querySelector('.hint')?.remove()}summary()}
function summary(){const c=$('chk');c.innerHTML='';if(left.length){const b=document.createElement('button');b.type='button';b.textContent=`有 ${left.length} 欄可能不對：${left.map(title).join('、')}。點這裡去看`;b.onclick=()=>$(BOX[left[0]]).parentElement.scrollIntoView({block:'center'});c.append(b)}else if(good.length)c.textContent=`已自動核對，${good.map(title).join('、')}和截圖上其他數字相符。`}
function mark(flags,ok){ // 有疑問的欄位在表格裡標出來，附上截圖片段；改了就取消
  document.querySelectorAll('.hint').forEach(h=>{h.parentElement.classList.remove('dbt');h.remove()});left=[];good=ok||[];
  for(const g of flags||[]){const id=BOX[g.k],w=$(id).parentElement,h=document.createElement('div');h.className='hint';left.push(g.k);w.classList.add('dbt');
    const p=document.createElement('p');p.textContent=g.m;h.append(p);if(/^data:image\/jpeg/.test(g.pic)){const i=new Image;i.alt='截圖片段';i.src=g.pic;h.append(i)}
    for(const [v,kind] of g.opts||[]){const b=document.createElement('button');b.type='button';b.textContent=`改成 ${nf(v)} 萬${kind?`（可能是${kind}）`:''}`;b.onclick=()=>{$(id).value=v;unflag(id);changed()};h.append(b)}
    w.append(h)}
  summary()}
function byName(q){ // 截圖的地址被截掉時，用社區名稱找門牌；名稱資料可能還在載入，到了再補
  const D=E?.doorsNamed(q.community)||[],st=D[0]?.replace(/\d+(之\d+)?$/,''),past=st&&q.total?E.onRoad(st,{kc:+q.type,fl:+q.floor||null,tf:+q.floors||null,area:+q.total,age:q.age===''?null:+q.age}).find(h=>D.includes(h.door)):null,n=past?past.door+'號':D.map(d=>E.buildings(d.replace(/\d+(之\d+)?$/,''),999).find(b=>b.k===d+'號'&&b.tf===+q.floors)).find(Boolean)?.k||(D[0]?D[0]+'號':'');
  const f=(q.flags||[]).find(f=>f.k==='address');if(n){q.address=n;if(f)f.m=`截圖沒有完整地址，用社區名稱找到 ${n}，請確認`}else if(!E?.ready.names&&!q.wait)late=q}
function unitDoor(q){ // 社區頁的門牌不一定是這一戶的：同社區別的門牌有同樓層、同坪數的成交，就只留路名，讓成交紀錄去對
  const l=E?.locate(q.address);if(!l||l.missing||l.no==null||!q.total)return;const k={kc:+q.type,fl:+q.floor||null,tf:+q.floors||null,area:+q.total,age:q.age===''?null:+q.age},S=new Set([l.street+l.no,...(E.doorsNamed(q.community||'')),...(E.ready.comm?E.community(l,k).doors:[])]);
  const H=E.onRoad(l.street,k).filter(h=>S.has(h.door));if(H.length&&!H.some(h=>h.door===l.street+l.no))q.address=l.street}
let late=null;const named=()=>{const q=late;late=null;if(q&&!$('addr').value.trim()&&shotName===q.community){q.wait=1;byName(q);if(q.address)fill(q)}};
let shot=null; // 剛放的截圖上另外寫了什麼，存進紀錄，凹凹查的時候才不會當成缺的
function fill(q){typed=null;shot={seen:(q.seen||[]).map(String).slice(0,5)};shotName=q.community||'';
  if(!q.address&&q.community)byName(q);
  if(q.commAddr)unitDoor(q);
  const kc=+q.type,npk=+q.pkCount||0;chosen='';unit='';fit=0;
  const w={addr:q.address,kc,pt:npk?q.pkType:0,age:q.age,area:q.total,rm:q.rooms,fl:kc===3?'':q.floor,tf:q.floors,lnd:kc===3?q.land??'':'',npk,pa:npk?q.pkArea:'',pp:npk?q.pkPrice:'',ask:q.price,mez:q.mez,roof:q.roof,pre:q.presale};
  IDS.forEach(i=>{if(CK.includes(i))$(i).checked=!!w[i];else $(i).value=w[i]??''});again();mark(q.flags,q.ok);listing=false;changed();render();note('已填進表格並估價。');$('out').scrollIntoView({block:'start'})}
async function pixels(f){ // 縮到寬 1200 左右，太長的截圖切段
  const u=URL.createObjectURL(f),im=new Image();im.src=u;await im.decode();
  const k=Math.min(1,1200/im.naturalWidth),W=Math.round(im.naturalWidth*k),H=Math.round(im.naturalHeight*k),step=H<=3000?3000:2400,out=[];
  const shot=document.createElement('canvas');shot.width=W;shot.height=Math.min(H,step*4);shot.getContext('2d').drawImage(im,0,0,W,H);
  for(let y=0;y<H;y+=step-160){const h=Math.min(step,H-y),c=document.createElement('canvas');c.width=W;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,-y,W,H);const d=g.getImageData(0,0,W,h);out.push({data:d.data,width:W,height:h,top:y,first:y===0,last:y+h>=H});if(y+h>=H||out.length>=4)break}
  out[0].shot=shot;
  URL.revokeObjectURL(u);return out;
}
let wk=null,busy=false;
const prog=v=>{$('prog').hidden=v==null;if(v!=null)$('prog').value=v};
function ocr(images){return new Promise((ok,no)=>{
  wk??=new Worker('../avm/ocr/worker.js');
  wk.onmessage=({data:m})=>{if(m.load!=null){note('第一次使用，正在下載文字辨識模型（約 34 MB，之後不用再下載）…');prog(m.load)}else if(m.read!=null){note('正在辨識截圖…');prog(m.read)}else if(m.items)ok(m.items);else if(m.error)no(Error(m.error))};
  wk.onerror=e=>{wk?.terminate();wk=null;no(Error(e.message||'worker'))};
  wk.postMessage({images:images.map(({shot,...i})=>i)},images.map(i=>i.data.buffer))})}
$('shot').addEventListener('change',async e=>{
  const files=[...e.target.files].slice(0,4);if(!files.length||busy)return;busy=true;$('shot').disabled=true;note('正在準備辨識…');prog(0);
  try{const im=[];for(const f of files)im.push(...await pixels(f));const items=await ocr(im);shots=im.filter(i=>i.shot).map(i=>i.shot);await review(parseListing(items))}
  catch(x){console.error(x);note(/download|fetch|network|Load failed/i.test(x.message)?'模型沒有下載成功，請確認網路後再試一次。':'這張圖辨識失敗，請換一張，或改貼物件頁的文字。',1)}
  finally{busy=false;$('shot').disabled=false;$('shot').value='';prog(null)}
});
$('txt').addEventListener('paste',()=>setTimeout(()=>$('read').click()));$('read').onclick=()=>{const t=$('txt').value.trim();
  if(!t)return note('先貼上物件頁的文字。',1);
  if(/^https?:\/\/\S+$/.test(t))return note('只有網址讀不到。請打開物件頁截圖，再按「選擇截圖」。',1);
  shots=[];review(parseListing(fromText(t)))};
// 這一區看過的房子排成一排，左右滑切換。紀錄存在自己的瀏覽器（fuh.homes.v1，和地圖共用），不會上傳
const HOMES='fuh.homes.v1',AR=location.pathname.match(/\/(zhubei|wanhua|daan|shilin|zhongzheng|zhongshan)(?=\/|$)/)?.[1]||'banqiao';
let seenNow=null,track=false,cur=null,at=null,tm=0,pend=null,draft=null; // cur：表格裡這間的紀錄，at：畫面上那一張，draft：滑走時還沒存的表格
const readH=()=>{let r=null;try{r=localStorage.getItem(HOMES);const a=JSON.parse(r||'[]');return Array.isArray(a)?a.filter(h=>h&&typeof h.id==='string'):[]}catch{if(r)try{localStorage.setItem(HOMES+'.bad',r)}catch{}return []}}; // 讀不懂時先留一份原文，才不會被蓋掉
const writeH=H=>{while(H.length>200){const bare=H.filter(h=>!h.vote&&!h.note&&!h.sum),P=bare.length?bare:H;H.splice(H.indexOf(P.reduce((m,h)=>h.t<m.t?h:m)),1)} // 滿了先刪沒評價、沒註解的
  try{localStorage.setItem(HOMES,JSON.stringify(H))}catch(x){console.error(x);toast('手機空間不足，剛剛的修改沒有存到。');return false}dispatchEvent(new Event('fuh-homes'));return true};
// 這一區的順序：還沒排過的新房子在最前面（新到舊），其他照自己拖曳的順序 pos
const newest=H=>H.filter(h=>h.area===AR).sort((a,b)=>(a.pos??-1)-(b.pos??-1)||(a.t<b.t?1:a.t>b.t?-1:0)),homeAddr=n=>n.L.street+(n.L.no&&!n.far?n.L.no+'號':''),homeId=n=>[AR,homeAddr(n),n.fl??'',n.area].join('|');
const formOf=()=>{const {cur:_,...f}=state();return f},saveState=()=>{try{localStorage.setItem(A.key,JSON.stringify(state()))}catch{}};
const later=()=>{clearTimeout(tm);tm=setTimeout(keep,700)},flush=()=>{if(tm)keep();slides.forEach(s=>s.save?.())};
function keep(){
  clearTimeout(tm);tm=0;const n=seenNow;if(!n||!track)return;const id=homeId(n),r1=v=>Math.round(v*10)/10,H=readH(),old=cur&&cur!==id?H.find(h=>h.id===cur):null,i=H.findIndex(h=>h.id===id),was=H[i];
  const h={...old,...was,id,area:AR,lat:+n.L.y.toFixed(6),lng:+n.L.x.toFixed(6),approx:!n.sure||n.L.exact===false,addr:homeAddr(n),name:n.name||'',floor:n.fl?`${n.fl}/${n.tf}`:'',ping:n.area,price:n.ask??null,est:Math.round(n.mid),est0:n.mid0==null?undefined:Math.round(n.mid0),lo:Math.round(n.lo),hi:Math.round(n.hi),unit:r1(n.um),t:new Date().toISOString(),url:was?.url||old?.url||'',form:formOf()};
  if(shot){if(shot.seen.length)h.seen=shot.seen;shot=null}
  if(old){h.vote=was?.vote||old.vote||0;h.note=[...new Set([was?.note,old.note].filter(Boolean))].join('\n');h.sum=was?.sum||old.sum||''}
  if(i<0)H.push(h);else H[i]=h;if(old)H.splice(H.indexOf(old),1);
  if(!writeH(H))return;
  if(cur!==id&&!slides.has(id)&&slides.has(cur)&&!(cur==null&&draft)){slides.set(id,slides.get(cur));slides.delete(cur)}
  if(at===cur)at=id;cur=id;saveState();render()}
function look(id){if(!facts||cur!==id)return;if(askc.disabled)return toast('資料還在載入，等一下再按。');startLook(ctx());const H=readH(),h=H.find(x=>x.id===id);if(!h)return;h.lookId??=id;writeH(H);dress(id,h)}
function adopt(){ // 重新整理後，表格裡的這間如果有紀錄就接上
  if(cur!=null&&!track&&fit&&E.ready.hist&&seenNow?.mid0&&homeId(seenNow)===cur){const n=seenNow,H=readH(),h=H.find(x=>x.id===cur),m=Math.round(n.mid); // 屋況的算法改過時，列表和地圖上的數字跟著更新
    if(h&&h.est!==m){Object.assign(h,{est:m,est0:Math.round(n.mid0),lo:Math.round(n.lo),hi:Math.round(n.hi),unit:Math.round(n.um*10)/10});writeH(H)}}
  if(cur!=null||track||!seenNow)return;const id=homeId(seenNow),H=readH(),h=H.find(x=>x.id===id);if(!h)return;
  if(!h.form){h.form=formOf();writeH(H)}if(at==null||at===id)at=id;cur=id;saveState();render()}
const sameAt=(a,b)=>{const L=[a,b].map(t=>E?.locate(place(t).rest));return a===b||L.every(l=>l&&!l.missing)&&L[0].street===L[1].street&&L.some(l=>l.no==null)}; // 其中一次只有路名也算
function again(){ // 同一間再放一次截圖：接回原本的紀錄，評價、註解和選過的門牌都留著
  const f=state(),k=['fl','tf','area','kc'],nz=s=>String(s??'').replace(/臺/g,'台').replace(/\s/g,''),h=readH().find(h=>h.area===AR&&h.form&&sameAt(nz(h.form.addr),nz(f.addr))&&k.every(i=>String(h.form[i])===String(f[i])));
  cur=h?h.id:null;at=cur;draft=null;track=true;if(h){chosen=h.form.chosen||'';unit=h.form.unit||'';fit=FITS[h.form.fit]?+h.form.fit:0;typed=h.form.nm??null}}
const BLANK=()=>({...Object.fromEntries(IDS.map(i=>[i,CK.includes(i)?false:i==='kc'?$('kc').value:i==='pt'||i==='npk'?'0':''])),chosen:'',unit:''});
function load(s,id){fopen=false;clearTimeout(tm);tm=0;pend=null;track=false;cur=id;put(s);mark();note('');$('eg').hidden=true;saveState();calc()}
const can=h=>h.form;
function show(id){ // 換到某一張
  flush();if(id===at)return;if(cur==null&&track&&$('addr').value.trim())draft=formOf();at=id;
  const h=id&&readH().find(x=>x.id===id);
  if(id==null&&draft){const d=draft;draft=null;load(d,null);track=true}else if(h&&id!==cur&&can(h))load(h.form,id);
  render()}

const out=$('out'),roofEl=out.querySelector('.roof'),live=document.createElement('div'),more=document.createElement('div'),past=document.createElement('div'),holder=document.createElement('div'),deck=document.createElement('div'),bar0=document.createElement('div'),bk=document.createElement('div'),list=document.createElement('ul'),tst=document.createElement('div');
more.id='more';list.id='homes';holder.hidden=true;deck.id='deck';bar0.className='where';bk.className='bk';tst.id='toast';tst.hidden=true;tst.setAttribute('role','status');
// 表格和下面的資料收成一張列表。電腦上表格在左邊，一直展開
const wrap=(k,h,nodes)=>{const t=document.createElement('template');t.innerHTML=fold(k,h,'','');const d=t.content.firstChild;d.querySelector('.fb').append(...nodes);return d};
const LF=document.querySelector('.L'),info=document.createElement('section'),how=document.querySelector('.how'),two=['same','comps'].map(i=>$(i).closest('section')),fd=wrap('form','這間房子的條件',[...LF.children].slice(1)),wide=matchMedia('(min-width:900px)');
LF.replaceChildren(fd);info.id='info';info.className='folds';$('ctx').before(info);info.append(wrap('same','同社區的成交',[...two[0].children].slice(1)),wrap('comps','附近屋齡相近的成交',[...two[1].children].slice(1)),$('ctx'));two.forEach(e=>e.remove());
{const d=how.querySelector('details'),s=d.querySelector('summary');d.className='fold';d.dataset.k='how';s.innerHTML='<span>估價準不準</span><em>'+s.textContent.replace('一半的估價誤差在','一半誤差在')+'</em>';d.querySelector('ul')?.insertAdjacentHTML('beforeend','<li>屋況的加減是粗估，沒有成交資料能驗證。裝潢依不含車位的權狀坪數加，屋齡越新加越多，20 年以上只加一半，最多一成（<a href="https://uptogo.com.tw/?p=1802902" target="_blank" rel="noopener">參考</a>）；重做依室內坪數，每坪 '+(A.redo||REDO).join(' 到 ')+' 萬（'+(A.redosrc||['https://www.pro360.com.tw/guide/old_house_cost']).map(u=>`<a href="${u}" target="_blank" rel="noopener">參考</a>`).join('、')+'），屋齡 10 年內扣八成，20 到 30 年扣一半，40 年以上扣三成，因為越老的房子，附近成交價越已經反映舊屋況。</li>');d.open=folds.has('how');info.append(d);how.remove()}
let fopen=true;fd.querySelector('summary').onclick=e=>{e.preventDefault();if(!wide.matches){fopen=!fd.open;fd.open=fopen}};
const formFold=()=>{if(fd.open&&fd.contains(document.activeElement))fopen=true;fd.open=wide.matches||fopen||!facts};wide.onchange=formFold; // 還沒算出來時一定展開，才看得到缺什麼
out.removeAttribute('aria-live');$('say').setAttribute('aria-live','polite');const askc=document.createElement('button');askc.type='button';askc.id='askc';askc.hidden=askc.disabled=true;askc.textContent='帶去問 Claude';
live.append($('chk'),$('who'),$('say'),$('res'),fitBox,askc);const ctx=()=>{const h=readH().find(h=>h.id===cur);return {E,A,...facts,id:homeId(seenNow),area:AR,note:h?.note||'',seen:h?.seen||[],look:h?.look,lookId:h?.lookId}};askc.onclick=()=>{if(!facts)return;flush();const c=ctx();window.openAgent?openAgent(c):openBrief(briefText(c))};holder.append(live,past,more);
bar0.innerHTML='<span>看過的房子</span><b></b><button type="button" aria-label="上一間">‹</button><button type="button" aria-label="下一間">›</button><button type="button" class="mode"></button>';
bk.innerHTML='<button type="button">匯出備份</button><label>匯入備份<input type="file" accept=".json,application/json,text/plain"></label>';bk.hidden=location.hash!=='#backup'; // 平常不顯示，網址加 #backup 才有
out.replaceChildren(bar0,deck,list,bk,holder);document.body.append(tst);
const slides=new Map();let order=[];
// 列表：像播放清單，點一間打開，長按（或按住右邊的把手）上下拖曳排序
let listing=false,drag=null;try{listing=localStorage.getItem('fuh.view')==='list'}catch{}
function mode(v){listing=v;try{localStorage.setItem('fuh.view',v?'list':'card')}catch{}render()}
bar0.querySelector('.mode').onclick=()=>{flush();mode(!listing)};
function rows(H){
  if(drag)return;list.innerHTML=H.map(h=>{const d=h.price?Math.round((h.price/h.est-1)*100):null,n=h.name||h.addr;
    return `<li data-id="${esc(h.id)}"${h.id===at?' class="on"':''}><button type="button" class="go"><b>${h.vote===1?'👍 ':h.vote===-1?'👎 ':''}${esc(n)}</b><span>${esc([h.name?h.addr:'',h.floor?String(h.floor).split('/')[0]+' 樓':'',h.ping?h.ping+' 坪':''].filter(Boolean).join('，'))}${ageOf(h)?`，<em class="nb">${esc(ageOf(h))}</em>`:''}</span>${h.note?`<span class="nt">${esc(h.note)}</span>`:''}</button><div class="pr"><b>${nf(h.est)}<small>萬</small></b>${d==null?'':`<span>${d?`開價${d>0?'高':'低'} ${Math.abs(d)}%`:'開價差不多'}</span>`}</div><button type="button" class="grip" aria-label="移動${esc(n)}，按上下鍵也可以"></button></li>`}).join('')}
function saveOrder(){const ids=[...list.children].map(e=>e.dataset.id),H=readH(),pt=new Date().toISOString();for(const h of H){const i=ids.indexOf(h.id);if(i>=0){h.pos=i;h.pt=pt}}writeH(H);render()}
const slideTo=(e,dy)=>{if(!matchMedia('(prefers-reduced-motion:reduce)').matches)e.animate([{transform:`translateY(${dy}px)`},{transform:'none'}],{duration:160,easing:'ease-out'})};
function follow(){ // 只搬旁邊的列，不搬手指按著的那一列，iPhone 才不會中斷觸控
  const {li,off}=drag,y=drag.y-off,R=e=>e.getBoundingClientRect(),h=li.offsetHeight,at=()=>R(list).top+li.offsetTop;
  // 一次只往手指的方向換，最多換完整排；過了中線再多 4px 才換，兩列才不會在交界處來回互換停不下來
  const up=y<at();for(let k=list.children.length;k--;){const o=up?li.previousElementSibling:li.nextElementSibling;if(!o)break;const m=R(list).top+o.offsetTop+o.offsetHeight/2;
    if(up?y>=m-4:y+h<=m+4)break;up?li.after(o):li.before(o);slideTo(o,up?-h:h)}
  li.style.transform=`translateY(${y-at()}px)`}
function lift(p){drag=p;p.li.classList.add('drag');p.off=p.y-p.li.getBoundingClientRect().top;navigator.vibrate?.(10);
  const tick=()=>{if(drag!==p)return;if(!p.li.isConnected)return finish();const v=p.y<90?-1:p.y>innerHeight-90?1:0;if(v){const y=scrollY;scrollBy({top:v*7,behavior:'instant'});if(scrollY!==y)follow()}requestAnimationFrame(tick)};tick()}
let press=null,moved=0;
list.addEventListener('pointerdown',e=>{const li=e.target.closest('li');if(!li||e.button)return;if(press){if(!e.isPrimary)return;finish()}const p=press={li,id:e.pointerId,x:e.clientX,y:e.clientY,y0:e.clientY};
  if(e.target.closest('.grip')){e.preventDefault();try{li.setPointerCapture(e.pointerId)}catch{}lift(p)}else p.t=setTimeout(()=>{if(press===p){try{li.setPointerCapture(e.pointerId)}catch{}lift(p)}},350)});
const at2=e=>press&&press.id===e.pointerId;
list.addEventListener('pointermove',e=>{if(!at2(e))return;if(!drag){if(Math.hypot(e.clientX-press.x,e.clientY-press.y0)>8){clearTimeout(press.t);press=null}return}drag.y=e.clientY;follow()});
function finish(){if(press)clearTimeout(press.t);const d=drag;press=drag=null;if(!d)return;moved=Date.now();d.li.classList.remove('drag');d.li.style.transform='';d.li.isConnected?saveOrder():render()}
const drop=e=>{if(at2(e))finish()};
// 手指放開的通知可能從別處來，或被系統手勢、切換 App 中斷，都要放下來
for(const t of ['pointerup','pointercancel'])addEventListener(t,drop);for(const t of ['touchend','touchcancel'])addEventListener(t,e=>{if(press&&!e.touches.length)finish()});
addEventListener('blur',finish);document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});
list.addEventListener('touchmove',e=>{if(drag)e.preventDefault()},{passive:false});list.addEventListener('contextmenu',e=>e.preventDefault());
list.addEventListener('click',e=>{const li=e.target.closest('li');if(!li||Date.now()-moved<350||e.target.closest('.grip'))return;const id=li.dataset.id;listing=false;try{localStorage.setItem('fuh.view','card')}catch{}if(id===at)render();else show(id);out.scrollIntoView({block:'start'})});
list.addEventListener('keydown',e=>{if(!e.target.closest('.grip')||!/^Arrow(Up|Down)$/.test(e.key))return;e.preventDefault();const li=e.target.closest('li'),up=e.key==='ArrowUp',o=up?li.previousElementSibling:li.nextElementSibling;if(!o)return;up?o.before(li):o.after(li);const id=li.dataset.id;saveOrder();[...list.children].find(x=>x.dataset.id===id)?.querySelector('.grip').focus()});
function slide(id){
  const el=document.createElement('div');el.className='sl';el.setAttribute('role','group');
  el.innerHTML='<div class="tag"><div class="vote"><button type="button" data-v="1" aria-label="喜歡">👍</button><button type="button" data-v="-1" aria-label="不喜歡">👎</button><button type="button" class="del" aria-label="移除這間" title="移除這間"></button></div><div class="top"></div><div class="mine"><div class="past"></div><div class="own"><textarea rows="1" aria-label="我的註解" placeholder="寫註解"></textarea><div class="sum" hidden><b>凹凹的結論</b><p></p></div></div></div><div class="look folds"></div><div class="bot"></div></div>';
  el.prepend(roofEl.cloneNode(true));const ta=el.querySelector('textarea'),s={el,ta,top:el.querySelector('.top'),bot:el.querySelector('.bot'),past:el.querySelector('.past'),t:0},idOf=()=>[...slides].find(([,v])=>v===s)?.[0];
  s.grow=()=>{ta.style.height='auto';if(ta.scrollHeight)ta.style.height=ta.scrollHeight+2+'px'};
  s.save=()=>{if(!s.t)return;clearTimeout(s.t);s.t=0;mine(idOf(),{note:ta.value.trim()})};
  ta.oninput=()=>{s.grow();clearTimeout(s.t);s.t=setTimeout(s.save,400)};ta.onblur=s.save;
  el.querySelectorAll('[data-v]').forEach(b=>b.onclick=()=>{const id=idOf(),v=+b.dataset.v,h=readH().find(x=>x.id===id);mine(id,{vote:h?.vote===v?0:v})});
  el.querySelector('.del').onclick=()=>{const eat=bites(el);if(remove(idOf()))eat()};return s}
function mine(id,p){const H=readH(),h=H.find(x=>x.id===id);if(!h)return;Object.assign(h,p,{mt:new Date().toISOString()});if(writeH(H)){navigator.storage?.persist?.().catch(()=>{});dress(id,h)}}
const ageOf=h=>h.form?.pre?'預售':h.form?.age!=null&&h.form.age!==''?`屋齡 ${h.form.age} 年`:'';
function unitsOf(h){ // 沒打開的那幾間，從紀錄算單價，和 calc 一樣扣掉車位
  const f=h.form;if(!(h.unit>0)||!f)return {um:h.unit};const npk=+f.kc===3?0:+f.npk||0,pg=h.ping-(npk?(f.pa===''||f.pa==null?9.5*npk:+f.pa):0),pp=h.est-h.unit*pg;
  return {um:h.unit,ua:h.price&&pg>=6?h.unit+(h.price-h.est)/pg:0,pp:npk&&pp>5?pp:0}}
function brief(h){const pre=!!h.form?.pre,o={ask:h.price,mid:h.est,lo:h.lo,hi:h.hi,pre,fit:h.est0!=null,...unitsOf(h)};
  return `<div class="who"><span class="cm">${h.name?`社區：<b>${esc(h.name)}</b>`:'社區：沒有資料'}</span>${esc(h.addr||'')}${h.floor?`，${esc(String(h.floor).split('/')[0])} 樓`:''}${h.ping?`，${esc(h.ping)} 坪`:''}${ageOf(h)?`，<em class="nb">${esc(ageOf(h))}</em>`:''}</div><div class="say">${verdict(o)}</div>${priceBar(o)}${o.fit&&h.form?`<p class="mut">${fitNote(h.form.fit,h.est-h.est0,h.est0)}</p>`:''}`}
// 按了「上網查這間」才會查。查到的由對話程式（agent.js）送回來存進這一間；條件改過、紀錄換了名字也找得到
window.fuhLook=(id,v)=>{const H=readH(),h=H.find(x=>x.lookId===id);if(!h)return;if(v)h.look=v;else delete h.lookId;if(writeH(H))dress(h.id,h)};
window.fuhReady=()=>{for(const h of readH())if(slides.has(h.id))dress(h.id,h);return readH().filter(h=>h.lookId&&!h.look).map(h=>h.lookId)};
document.addEventListener('click',e=>{if(e.target.closest('.golook')){flush();look(cur)}});
window.fuhSum=(id,t)=>{const h=readH().find(x=>x.id===id);if(h&&(h.sum||'')!==t)mine(id,{sum:t})}; // 對話視窗把凹凹的結論存到這一間
function dress(id,h){ // 評價、註解和凹凹的結論
  const s=slides.get(id);if(!s)return;s.el.querySelector('.own').hidden=s.el.querySelector('.vote').hidden=!h;if(!h){s.lk=s.el.querySelector('.look').innerHTML='';return}
  const sm=s.el.querySelector('.sum');sm.hidden=!h.sum;sm.lastChild.textContent=h.sum||'';
  const lk=s.el.querySelector('.look'),row=window.lookRow?.(h),html=!row?'':typeof row==='string'?row:fold('look','凹凹查到的',row[0],row[1]);if(s.lk!==html){s.lk=html;lk.innerHTML=html}
  s.el.querySelectorAll('[data-v]').forEach(b=>b.setAttribute('aria-pressed',h.vote===+b.dataset.v));
  if(document.activeElement!==s.ta&&!s.t&&s.ta.value!==(h.note||'')){s.ta.value=h.note||''}s.grow()}
function render(){
  const H=newest(readH()),by=new Map(H.map(h=>[h.id,h]));
  if(at!=null&&!by.has(at))at=cur!=null&&by.has(cur)?cur:null;
  const ids=[...(draft||cur==null&&(at==null||$('addr').value.trim())||!H.length?[null]:[]),...by.keys()];
  if(!ids.includes(at))at=ids[0];
  for(const id of [...slides.keys()])if(!ids.includes(id)){const s=slides.get(id);if(s.el.contains(live))holder.append(live,past,more);s.el.remove();slides.delete(id)}
  ids.forEach((id,i)=>{let s=slides.get(id);if(!s)slides.set(id,s=slide(id));if(deck.children[i]!==s.el)deck.insertBefore(s.el,deck.children[i]||null)});
  const host=cur,on=cur==null?!draft&&ids.includes(null):at===cur,H0=on?slides.get(host):null;
  if(!H0&&live.parentElement!==holder)holder.append(live,past,more);
  for(const id of ids){const s=slides.get(id),h=by.get(id);
    if(s===H0){if(live.parentElement!==s.top){s.top.replaceChildren(live);s.past.replaceChildren(past);s.bot.replaceChildren(more)}}
    else if(!h){s.top.innerHTML=`<div class="who">${esc(draft?.addr||'')}</div><div class="say">還沒估完</div>`;s.bot.innerHTML=''}
    else{s.top.innerHTML=brief(h);s.bot.innerHTML=h.form?'':'<p class="mut">這間是之前估的，再放一次截圖，就能看完整分析。</p>'}
    s.el.setAttribute('aria-label',h?h.name||h.addr:'目前這間');s.el.inert=id!==at;dress(id,h)}
  order=ids;const n=ids.indexOf(at),k=H.findIndex(h=>h.id===at);deck.classList.toggle('one',ids.length<2);bar0.hidden=ids.length<2;bar0.children[1].textContent=k<0?`共 ${H.length} 間`:`${k+1} / ${H.length}`;bar0.children[2].disabled=n<=0;bar0.children[3].disabled=n>=ids.length-1;
  if(listing&&H.length<2)listing=false;document.body.classList.toggle('listing',listing);deck.hidden=listing;list.hidden=!listing;bar0.children[2].hidden=bar0.children[3].hidden=listing;bar0.children[4].textContent=listing?'卡片':'列表';bar0.children[4].hidden=H.length<2;if(listing){bar0.children[1].textContent=`${H.length} 間`;rows(H)}else list.innerHTML='';
  document.body.classList.toggle('away',!H0||at!==(cur??null));dock();if(listing)return;slides.forEach(s=>s.grow());const x=spot(at);if(Math.abs(deck.scrollLeft-x)>1)deck.scrollTo({left:x,behavior:'instant'})}
const spot=id=>{const e=slides.get(id)?.el;return e?Math.max(0,Math.min(deck.scrollWidth-deck.clientWidth,e.offsetLeft-deck.offsetLeft-(deck.clientWidth-e.offsetWidth)/2)):0};
let st=0;deck.addEventListener('scroll',()=>{clearTimeout(st);st=setTimeout(()=>{if(listing)return;const x=deck.scrollLeft,id=order.reduce((m,i)=>Math.abs(spot(i)-x)<Math.abs(spot(m)-x)?i:m,order[0]);if(id===at||Math.abs(spot(id)-x)>4)return;show(id);if(out.getBoundingClientRect().bottom<160)out.scrollIntoView({block:'start'})},110)},{passive:true});
const step=d=>{const id=order[order.indexOf(at)+d];if(id!==undefined)deck.scrollTo({left:spot(id),behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})};
bar0.children[2].onclick=()=>step(-1);bar0.children[3].onclick=()=>step(1);
addEventListener('resize',()=>{deck.scrollTo({left:spot(at),behavior:'instant'})});
let tt=0;function toast(m,undo){clearTimeout(tt);tst.innerHTML=`<span>${esc(m)}</span>${undo?'<button type="button">復原</button>':''}`;tst.hidden=false;if(undo)tst.lastChild.onclick=()=>{tst.hidden=true;undo()};tt=setTimeout(()=>tst.hidden=true,8000)}
function leave(id){ // 這間的紀錄不在了：換到旁邊那間，沒有就清空表格
  const k=order.indexOf(id),H=newest(readH()),next=[...order.slice(k+1),...order.slice(0,k).reverse()].map(i=>H.find(h=>h.id===i)).filter(Boolean);
  const go=at===id?next[0]:null;if(go)at=go.id;else if(at===id)at=null;
  if(cur===id){if(go&&can(go))load(go.form,go.id);else load(BLANK(),null)}render()}
function remove(id){flush();const H=readH(),i=H.findIndex(h=>h.id===id);if(i<0)return;const [h]=H.splice(i,1);if(!writeH(H))return;leave(id);
  toast(`已移除「${h.name||h.addr||'這間'}」`,()=>{document.getElementById('eat')?.remove();const H=readH();if(!H.some(x=>x.id===h.id)){H.push(h);if(!writeH(H))return}if(at===h.id)return;if(can(h)&&cur!==h.id)load(h.form,h.id);at=h.id;render()});return true}
/* 移除時，凹凹從下面冒出來把卡片吃掉。只是動畫：紀錄在播放前就已經移除，也不擋操作 */
const EATER=`<svg viewBox="0 0 260 230"><g class="all"><g stroke="#0d0f12" stroke-width="3" stroke-linejoin="round"><path d="M50 380V215c4-46 30-78 80-81 50 3 76 35 80 81v165z" fill="#17191d"/><path d="M92 380V230c0-40 14-70 38-74 24 4 38 34 38 74v150z" fill="#fbfaf6"/></g>
<g class="head"><g stroke="#0d0f12" stroke-width="3" stroke-linejoin="round"><path d="M70 92 62 20c-1-8 6-11 12-6l46 40zM190 92l8-72c1-8-6-11-12-6l-46 40z" fill="#17191d"/><path d="M78 74 74 34l28 24zM182 74l4-40-28 24z" fill="#5a3a40" stroke="none"/><path d="M130 44c52 0 78 32 78 70 0 40-34 66-78 66s-78-26-78-66c0-38 26-70 78-70z" fill="#17191d"/><path d="M138 128c10-8 30-10 46-2 6 14 2 30-12 40-14 10-34 14-48 12 6-8 8-20 8-30zM122 72c4-8 12-10 16-4 2 6-2 14-8 16-5-2-9-6-8-12z" fill="#fbfaf6" stroke="none"/></g>
<g class="eyes"><path d="M86 104c8-10 26-10 34 0-8 10-26 10-34 0zM140 104c8-10 26-10 34 0-8 10-26 10-34 0z" fill="#b5cf7f"/><ellipse cx="103" cy="104" rx="4" ry="8" fill="#0d0f12"/><ellipse cx="157" cy="104" rx="4" ry="8" fill="#0d0f12"/><circle cx="106" cy="101" r="1.8" fill="#fff"/><circle cx="160" cy="101" r="1.8" fill="#fff"/></g><path class="yum" d="M88 107c7-10 23-10 30 0M142 107c7-10 23-10 30 0" stroke="#b5cf7f" stroke-width="4" fill="none" stroke-linecap="round"/>
<g stroke-width="1.6" stroke-linecap="round"><path d="M96 140 50 132M96 146 48 150M98 151 56 166" stroke="#f3f1ea"/><path d="M164 140l46-8M164 146l48 4M162 151l42 15" stroke="#9aa0a6"/></g>
<path d="M130 140c0 6-6 10-12 8M130 140c0 6 6 10 12 8" stroke="#55575c" stroke-width="2.4" fill="none" stroke-linecap="round"/><g class="maw"><path d="M100 142c10-5 50-5 60 0 4 22-10 36-30 36s-34-14-30-36z" fill="#7a1f2b" stroke="#0d0f12" stroke-width="3"/><path d="M112 168c6-9 30-9 36 0-8 10-28 10-36 0z" fill="#f08a94"/><path d="M107 141l5 12 6-12zM142 141l6 12 5-12z" fill="#fff"/></g><path d="M122 131h16l-8 9z" fill="#5a3a40"/></g></g>
<g stroke="#0d0f12" stroke-width="3" fill="#fbfaf6"><path d="M66 236c-4-22 4-36 24-36s28 14 24 36zM146 236c-4-22 4-36 24-36s28 14 24 36z"/></g><path d="M84 218v9M96 218v9M164 218v9M176 218v9" stroke="#c9c4b8" stroke-width="2" stroke-linecap="round"/></svg>`;
function bites(el){ // 先拍下卡片的樣子，回傳播放的函式
  if(!el.animate||matchMedia('(prefers-reduced-motion:reduce)').matches)return()=>{};
  const b=el.getBoundingClientRect(),y0=Math.max(b.top,0),w=b.width,h=Math.min(b.bottom,innerHeight)-y0,copy=el.cloneNode(true);if(h<80)return()=>{};
  const t=el.querySelectorAll('textarea,input,select');copy.querySelectorAll('textarea,input,select').forEach((x,i)=>{x.value=t[i].value});copy.style.cssText=`width:${w}px;height:${b.height}px;margin-top:${b.top-y0}px`;
  return async()=>{
    document.getElementById('eat')?.remove();const cx=b.left+w/2,T=tst.getBoundingClientRect(),B=!tst.hidden&&cx>T.left&&cx<T.right?T.top+3:innerHeight,W=Math.min(280,w*.8),k=W/260;
    const o=document.createElement('div');o.id='eat';o.inert=true;o.setAttribute('aria-hidden','true');o.style.height=B+'px';o.innerHTML=`<div class="dim"></div><div class="food"></div><div class="cat" style="left:${cx-W/2}px;width:${W}px;height:${W*230/260}px">${EATER}</div>`;document.body.append(o);
    const q=c=>o.querySelector(c),food=q('.food'),cat=q('.cat'),all=q('.all'),maw=q('.maw'),head=q('.head');food.append(copy);food.style.cssText=`left:${b.left}px;top:${y0}px;width:${w}px;height:${h}px`;
    const go=(e,f,duration,easing='ease-in-out')=>e.animate(f,{duration,easing,fill:'forwards'}).finished,E=B-188*k,s=Math.min(.62,Math.max(.2,(E-60)/h)),N=4,pos=H=>`translate(${cx-w*s/2-b.left}px,${E-H*s-y0}px) scale(${s})`;
    try{
      await Promise.all([go(q('.dim'),[{opacity:0},{opacity:1}],250),go(food,[{transform:'none'},{transform:pos(h)}],420),go(cat,[{transform:'translateY(105%)'},{transform:'none'}],420,'cubic-bezier(.2,1.3,.5,1)')]);
      for(let i=1;i<=N;i++){
        const H=h*(1-i/N),up=`translateY(-${i===N?70:58}px)`; // 張嘴撲上去、咬掉一截、縮回來
        await Promise.all([go(all,[{transform:'none'},{transform:up}],130,'ease-in'),go(maw,[{transform:'scaleY(0)'},{transform:'scaleY(1.15)'}],110)]);
        if(i===N)food.style.visibility='hidden';else{const r=w/5;for(const p of ['mask','webkitMask'])food.style[p]=`radial-gradient(circle ${r}px at 50% 100%,#0000 97%,#000) ${w*(i%2?.5:.32)-r}px 0/${r*2}px ${H}px repeat-x`}
        for(let c=0;c<5;c++){const d=document.createElement('i'),z=5+c%3*3;d.style.cssText=`left:${cx}px;top:${E}px;width:${z}px;height:${z}px`;o.append(d);go(d,[{transform:'none',opacity:1},{transform:`translate(${(c-2)*34+(i%2?9:-9)}px,${-34+c%2*22}px) rotate(120deg)`,opacity:1,offset:.45},{transform:`translate(${(c-2)*46}px,70px) rotate(300deg)`,opacity:0}],480,'ease-out').catch(()=>{})}
        await Promise.all([go(maw,[{transform:'scaleY(1.15)'},{transform:'scaleY(0)'}],70),go(all,[{transform:up},{transform:'none'}],150,'ease-out'),i<N&&go(food,[{transform:pos(h*(1-(i-1)/N))},{transform:pos(H)}],170)])}
      o.classList.add('full');await go(head,[0,1,0,1,0].map(v=>({transform:v?'scale(1.05,.93)':'none'})),620);
      await Promise.all([go(q('.dim'),[{opacity:1},{opacity:0}],240),go(cat,[{transform:'none'},{transform:'translateY(105%)'}],240,'ease-in')])}catch{}
    o.remove()}}
function ext(){if(cur!=null&&!readH().some(h=>h.id===cur)){track=false;clearTimeout(tm);tm=0;leave(cur)}else render()}
addEventListener('storage',e=>{if(e.key===HOMES)ext()});addEventListener('pageshow',e=>{if(e.persisted)ext()});addEventListener('pagehide',flush);document.addEventListener('visibilitychange',()=>{if(document.hidden)flush()});
// 備份：一個 JSON 檔。匯入只會新增或更新，不會刪掉現有的
bk.firstChild.onclick=async()=>{flush();const d=new Date(),name=`看過的房子-${d.getFullYear()}${String(d.getMonth()+1).padStart(2,'0')}${String(d.getDate()).padStart(2,'0')}.json`,f=new File([JSON.stringify({app:HOMES,homes:readH()},null,1)],name,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]}))try{return await navigator.share({files:[f]})}catch(x){if(x.name==='AbortError')return}
  const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)};
function safeHome(h){ // 匯入的檔案只收認得的欄位
  const s=(v,n=200)=>typeof v==='string'?v.slice(0,n):'',d=v=>v!=null&&v!==''&&isFinite(v)?+v:null,iso=v=>isNaN(Date.parse(v))?'':new Date(v).toISOString();
  if(!h||typeof h.id!=='string'||!h.id||!/^[a-z]+$/.test(h.area)||d(h.lat)==null||d(h.lng)==null||d(h.est)==null||d(h.lo)==null||d(h.hi)==null)return null;
  const f=h.form&&typeof h.form==='object'?Object.fromEntries([...IDS,'chosen','unit','nm','sn','fit'].filter(k=>['string','number','boolean'].includes(typeof h.form[k])).map(k=>[k,typeof h.form[k]==='string'?h.form[k].slice(0,200):h.form[k]])):null;
  return {id:s(h.id),area:h.area,lat:+h.lat,lng:+h.lng,approx:!!h.approx,addr:s(h.addr),name:s(h.name),floor:s(h.floor),ping:d(h.ping),price:d(h.price),est:+h.est,...(d(h.est0)!=null?{est0:d(h.est0)}:{}),lo:+h.lo,hi:+h.hi,unit:d(h.unit),t:iso(h.t)||new Date().toISOString(),url:/^https:\/\//.test(h.url)?s(h.url,500):'',vote:[1,-1].includes(h.vote)?h.vote:0,note:s(h.note,5000),sum:s(h.sum,1000),...(h.look&&typeof h.look==='object'?{look:{at:iso(h.look.at),found:s(h.look.found,3000),miss:s(h.look.miss,800)},lookId:s(h.lookId||h.id)}:{}),mt:iso(h.mt),...(d(h.pos)!=null&&iso(h.pt)?{pos:d(h.pos),pt:iso(h.pt)}:{}),...(f&&f.addr!=null?{form:f}:{})}}
bk.querySelector('input').onchange=async e=>{const file=e.target.files[0];if(!file)return;let L;
  try{const j=JSON.parse(await file.text());L=(Array.isArray(j)?j:j.homes).map(safeHome).filter(Boolean)}catch{L=[]}finally{e.target.value=''}
  if(!L.length)return toast('這個檔案不是這裡匯出的備份。');bring(L)};
function bring(L){flush();
  const H=readH();let add=0,up=0;for(const n of L){const i=H.findIndex(h=>h.id===n.id);if(i<0){H.push(n);add++;continue}
    const o=H[i],M=(n.mt||'')>(o.mt||'')?n:o,B=n.t>o.t?n:o,r={...o,...B,form:B.form||o.form||n.form,vote:M.vote||0,note:M.note||'',est0:B.est0,sum:M.sum||o.sum||n.sum||'',mt:M.mt||''},P=(n.pt||'')>(o.pt||'')?n:o;delete r.pos;delete r.pt;if(P.pt){r.pos=P.pos;r.pt=P.pt}if(B===n||M===n||P===n)up++;H[i]=r}
  if(!writeH(H))return;if(cur==null&&!track&&!draft){const f=newest(readH())[0];if(f){at=f.id;load(can(f)?f.form:BLANK(),can(f)?f.id:null)}}render();toast(add||up?`已匯入：新增 ${add} 間，更新 ${up} 間。`:'備份裡的房子這裡都有了。')}
$('f').addEventListener('change',e=>{if(e.target.id==='addr'&&pend){ // 只有路名補上門牌算同一間，其他算新的一間
    const h=readH().find(x=>x.id===pend),a=h?.form&&E?.locate(h.form.addr),b=E?.locate($('addr').value.trim());if(a&&b&&a.no==null&&a.street===b.street){cur=pend;if(at==null)at=cur;fit=FITS[h.form.fit]?+h.form.fit:0;calc();render()}pend=null}
  track=true;later()});
more.addEventListener('click',e=>{const a=e.target.closest('.onmap');if(!a)return;keep();if(cur)a.href=a.href.split('#')[0]+'#home='+encodeURIComponent(cur)});
function changed(){$('eg').hidden=true;if(cur!=null)track=true;saveState();calc()}
$('f').addEventListener('input',e=>{if(e.target.id==='pre')unflag('age');unflag(e.target.id);changed();if(e.target.id==='addr')render()});$('f').addEventListener('submit',e=>{e.preventDefault();$('out').scrollIntoView()});
$('who').onclick=e=>{const c=e.target.dataset?.c;if(c==='x'){typed='';changed()}else if(c==='e'){const s=e.target.parentElement;s.innerHTML='<label for="cne">社區：</label><input id="cne" type="text" enterkeyhint="done"><button type="button">好</button>';const n=$('cne'),old=cname;n.value=old;n.focus();n.select();n.onkeydown=k=>{if(k.key==='Enter'&&!k.isComposing)n.blur()};n.onblur=()=>{if(n.value.trim()!==old)typed=n.value.trim();changed()}}};
$('ctx').addEventListener('change',e=>{if(e.target.id==='cn')changed()});
$('ctx').addEventListener('input',e=>{if(e.target.id!=='cn')return;cname=typed=e.target.value.trim();const st=$('cn').dataset.st;$('cn1').href=find(st);$('cn2').href=find(st,1)});
$('reset').onclick=()=>{fopen=true;listing=false;flush();track=false;cur=null;pend=null;draft=null;at=null;typed=null;shotName='';mark();chosen='';unit='';fit=0;note('');IDS.forEach(i=>{if(CK.includes(i))$(i).checked=false;else if(i!=='kc')$(i).value=i==='pt'?0:''});$('npk').value=0;changed();render();$('addr').focus()};
function start(){ // 網址指定的那一間 → 上次停在的那間 → 這一區最近看過的 → 示範條件
  const H=newest(readH()),own=H.filter(can);let s=null,id=null;try{s=JSON.parse(localStorage.getItem(A.key))}catch{}
  try{id=decodeURIComponent(location.hash.match(/^#home=(.+)/)?.[1]||'')}catch{}if(id)history.replaceState(null,'',location.pathname+location.search);
  const h=H.find(x=>x.id===id);if(h)listing=false;if(h&&can(h))return load(h.form,at=h.id);
  if(s?.cur&&!H.some(x=>x.id===s.cur)||!s&&own.length){if(own.length)return load(own[0].form,at=own[0].id);s=BLANK()}
  if(s){put(s);$('eg').hidden=true;cur=s.cur??null;fopen=cur==null;try{track=localStorage.getItem(HOMES)==null}catch{}}at=h?h.id:cur;calc()}
start();render();if(readH().length)navigator.storage?.persist?.().catch(()=>{});addEventListener('hashchange',()=>{bk.hidden=location.hash!=='#backup';const m=location.hash.match(/^#home=(.+)/);if(!m)return;let id;try{id=decodeURIComponent(m[1])}catch{return}history.replaceState(null,'',location.pathname+location.search);if(newest(readH()).some(h=>h.id===id)){listing=false;render();show(id);out.scrollIntoView()}});
let got=0;const get=async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);const rd=r.body.getReader(),ch=[];for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);got+=value.length;$('say').textContent=`載入成交資料… ${(got/1e6).toFixed(1)} / 2.5 MB`}return JSON.parse(await new Blob(ch).text())};
Promise.all(['data/cfg.json','data/deals.json','data/trees.json','data/addr.json'].map(get)).then(([cfg,deals,trees,addr])=>{E=makeEngine({cfg,deals,trees,addr});let h=null;try{h=JSON.parse(localStorage.getItem('avm-handoff'));localStorage.removeItem('avm-handoff')}catch{}if(h&&h.city===A.town){if(h.form){for(const i of IDS)if(CK.includes(i))$(i).checked=!!h.form[i];else $(i).value=h.form[i]??'';again();changed();render()}else fill(h);note(`這間在${A.town}，已自動換過來。`)}else calc();
  let wait=7;const more=(f,set)=>fetch('data/'+f).then(r=>{if(!r.ok)throw Error(f);return r.json()}).then(d=>{set(d);calc()}).catch(x=>console.error(x)).finally(()=>{askc.disabled=--wait>0});more('route.json',E.setRoute);more('extra.json',E.setExtra);more('hist.json',E.setHist);more('comm.json',E.setComm);more('pre.json',E.setPre);more('ev.json',E.setEv);more('name.json',d=>{E.setNames(d);setTimeout(named)})}).catch(()=>fail('資料沒有載入成功，請重新整理頁面。'));
}
