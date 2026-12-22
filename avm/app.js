{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nf=n=>Math.round(n).toLocaleString('en-US'),num=i=>{const v=$(i).value.trim();return v===''||!isFinite(v)?null:+v};
const IDS=['addr','kc','pt','age','area','rm','fl','tf','lnd','npk','pa','pp','ask','mez','roof'];const A=window.AREA;let E=null,chosen='',unit='';
const top=Math.max(...A.acc.map(a=>a[1]));$('acc').innerHTML=A.acc.map(([n,v,c])=>`<span>${n}</span><i class="${v===top?'r':''}" style="width:${v/top*100}%"></i><span>${v}%（${c} 筆）</span>`).join('');
const KIND=['大樓','華廈','公寓','透天'];
function fail(m){$('say').textContent=m;$('res').innerHTML='';$('ctx').innerHTML='';$('same').innerHTML='';$('comps').innerHTML='';$('dock').hidden=true}
function calc(){
  const kc=+$('kc').value,npk=num('npk')||0;$('roofw').hidden=!(A.roof&&kc>=2);
  document.querySelectorAll('.land').forEach(e=>e.hidden=kc!==3);document.querySelectorAll('.fl').forEach(e=>e.hidden=kc===3);document.querySelectorAll('.pk').forEach(e=>e.hidden=!npk||kc===3);
  if(!E)return;
  const text=$('addr').value.trim();let far=false,msg='',bad=false,road=null,L=text?E.locate(text):null;$('pick').innerHTML='';
  if(L&&!L.missing&&L.no==null){
    const B=E.buildings(L.street),st=L.street,age0=num('age'),tf0=num('tf'),pg0=(num('area')||0)-(npk&&kc!==3?num('pa')??9.5*npk:0);
    road=E.onRoad(st,{kc,fl:num('fl'),tf:tf0,area:num('area'),age:age0});const doors=new Set(road.map(h=>h.door)),same=!chosen&&doors.size===1?road[0].door+'號':null,g=same?{k:same}:E.guess(st,{tf:tf0,age:age0,pg:pg0,kc}),pick=chosen&&chosen.startsWith(st)?{k:chosen}:null,maybe=!pick&&!g&&road.length?road[0].door+'號':null,use=pick?.k||g?.k||maybe;
    if(use){L=E.locate(use);msg=pick?`用 ${use} 的位置估。`:same?`只有路名，但實價登錄裡同樓層、同坪數的成交只在 ${use}，用這一棟估。不對的話在下面改選。`:maybe?`只有路名。同樓層、同坪數的成交有好幾個門牌，先用 ${use} 的位置估，請在估價結果裡選是哪一戶。`:`只有路名，依樓層和屋齡推測是 ${use} 這一棟${g.pgHit?'，坪數也相符':''}。不對的話在下面改選。`}
    else{L=E.mid(st);far=true;msg=`只有路名，也找不到樓層和屋齡相符的房子，先用${st}中段的位置估，較不準。知道是哪一棟就在下面選，或補上門牌。`}
    B.sort((a,b)=>(b.k===use)-(a.k===use)||(b.tf===tf0)-(a.tf===tf0)||a.no-b.no);
    B.forEach(b=>{const x=document.createElement('button');x.type='button';x.setAttribute('aria-pressed',b.k===use);x.innerHTML=`${esc(b.k)}<small>${b.tf??'?'} 層${KIND[b.kc]}${b.age!=null?`，${b.age} 年`:''}，${b.n} 筆</small>`;
      x.onclick=()=>{chosen=b.k;unit='';if(tf0==null&&b.tf){$('tf').value=b.tf;$('kc').value=b.kc}if(age0==null&&b.age!=null)$('age').value=b.age;changed()};$('pick').append(x)})}
  else if(L&&L.missing){msg=`${A.name}門牌裡找不到「${L.street}」。`+(L.hint.length?`是不是${L.hint.join('、')}？`:'請確認路名。');bad=true}
  else if(!L&&text){msg='看不懂這個地址，請輸入路名加門牌號，例如 文興路一段100號。';bad=true}
  else if(L)msg=L.exact?'已找到門牌位置。':`沒有完全相同的門牌，用 ${L.near} 號的位置估。${L.far?'距離較遠，結果較不準。':''}`;
  $('loc').textContent=msg;$('loc').className=bad?'err':'mut';
  if(!L||bad)return fail(text?'地址確認後就會算出估價。':'先輸入門牌或路名。');
  const area=num('area'),age=num('age'),tf=num('tf'),fl=num('fl'),lnd=num('lnd');
  const miss=[[area,'權狀坪數'],[age,'屋齡'],[tf,'總樓層'],kc===3?[lnd,'土地坪數']:[fl,'所在樓層']].filter(a=>a[0]==null).map(a=>a[1]);
  if(miss.length)return fail('還差：'+miss.join('、')+'。');
  if(kc!==3&&fl>tf)return fail('所在樓層比總樓層還高，請檢查。');
  const flat=kc!==3,pa=flat&&npk?num('pa')??9.5*npk:0,auto=E.parking(L.x,L.y,age,+$('pt').value)*npk,pp=flat&&npk?num('pp')??auto:0,pg=area-pa;
  $('pp').placeholder=`自動 ${auto}`;$('pa').placeholder=`自動 ${9.5*npk}`;
  if(pg<6)return fail('扣掉車位後不到 6 坪，請檢查坪數。');
  const door=L.street+L.no,atDoor=L.exact===false?[]:E.history(door,{kc,fl,area,npk:flat?npk:0,pa}).map(h=>({...h,door}));
  const sure=!road||!!chosen,H=sure?atDoor:road,id=h=>h.door+'|'+h.unit,picked=H.find(h=>id(h)===unit)||null,one=picked||(H.length===1?H[0]:null),last=one?.deals[0],prior=one&&(picked||sure)?E.recent(one.door,last,{kc,fl}):null;
  const r=E.estimate({prior,x:L.x,y:L.y,kc,pg,fl:flat?fl:null,tf,age,rm:num('rm'),npk,mez:$('mez').checked,roof:$('roof').checked&&kc>=2,lnd,ppe:pp});
  const ask=num('ask');let say='模型估的合理總價';
  if(ask){const d=(ask/r.mid-1)*100,p=Math.abs(d).toFixed(0);say=ask>r.hi?`開價比估價高 ${p}%，超過合理區間`:ask<r.lo?`開價比估價低 ${p}%，低於合理區間，先查屋況或特殊原因`:Math.abs(d)<1?'開價和估價差不多':`開價比估價${d>0?'高':'低'} ${p}%，還在合理區間內`}
  $('say').textContent=say;
  const vals=[r.lo,r.hi,...(ask?[ask]:[]),...(last?[last.t]:[])],a=Math.min(...vals),b=Math.max(...vals),pad=(b-a)*.2,x=v=>Math.min(94,Math.max(6,(v-a+pad)/(b-a+2*pad)*100));
  $('res').innerHTML=`<div class="big">${nf(r.mid)}<small>萬</small></div><p class="mut">八成把握落在 ${nf(r.lo)} 到 ${nf(r.hi)} 萬${pp?`，含車位 ${nf(pp)} 萬`:''}</p>
  <div class="bar"><i style="left:${x(r.lo)}%;width:${x(r.hi)-x(r.lo)}%"></i><span style="left:${x(r.lo)}%">${nf(r.lo)}</span><span style="left:${x(r.hi)}%">${nf(r.hi)}</span>${ask?`<u style="left:${x(ask)}%"></u><b style="left:${Math.min(84,Math.max(16,x(ask)))}%">開價 ${nf(ask)}</b>`:''}${last?`<s style="left:${x(last.t)}%"></s><em style="left:${Math.min(78,Math.max(22,x(last.t)))}%">${ym(last.d)} 成交 ${nf(last.t)}</em>`:''}</div>
  ${unitNote(H,one,last,prior,ask,!!picked||sure)}${far?'<p class="warn">不知道是哪一棟，只用路段中間的位置估，結果較不準。</p>':''}${r.thin?`<p class="warn">附近相似的成交很少，這個估價較不準，誤差中位數約 ${A.thin}%。</p>`:''}${A.warn[kc]?`<p class="warn">${A.warn[kc]}</p>`:''}
  <dl><div><dt>估計單價（${flat?'不含車位':'含土地'}）</dt><dd>${r.um.toFixed(1)} 萬／坪</dd></div><div><dt>單價區間</dt><dd>${r.ul.toFixed(1)}–${r.uh.toFixed(1)}</dd></div>
  ${way(E.route(L))}</dl><p class="mut" style="margin:10px 0 0">距離沿著實際道路算，走路以每分鐘 80 公尺估，不含等紅燈。車站算到站體中心，學校算到校園邊，到出口或校門可能差一點。</p>`;
  $('dk').textContent=nf(r.mid)+' 萬';dock();document.querySelectorAll('#res [data-u]').forEach(x=>x.onclick=()=>{unit=x.dataset.u;chosen=unit.split('|')[0]+'號';changed()});context(L,{kc,tf,age,far},door,one);
  deals(L,{kc,fl,tf,age,pg,far},r.near5);
}
const ym=d=>`${d.slice(0,4)}/${+d.slice(5,7)}`,tag=d=>(d.pre?'，預售時簽約':'')+(d.sp?'，特殊關係或非一般交易':'')+(d.bad?'，備註寫有非自然身故':'');
const size=c=>`${c.pg.toFixed(1)} 坪${c.npk?`＋${c.npk} 車位`:''}`;
const deal=(name,c,where)=>`<li><b>${esc(name)}</b><span class="p">${nf(c.t)} 萬</span><span class="mut">${esc(c.d)}${c.pre?'（預售時簽約）':''}${c.bad?'（備註寫有非自然身故）':''}，${where}${c.imp?'，車位價為推估':''}</span><span class="mut" style="text-align:right">${c.u?`${c.u.toFixed(1)} 萬／坪`:'含車位，未拆單價'}${c.now?`<br>換算現在 ${c.now.toFixed(1)}`:''}</span></li>`;
function deals(L,q,near){
  if(!E.ready.comm){$('same').innerHTML=$('comps').innerHTML='<li>載入中…</li>';return}
  const c=q.far?{doors:new Set(),sure:false}:E.community(L,q),o=E.outside(c,near,q);let h;
  if(q.far)h='<li>還不知道是哪一棟，所以分不出同社區。請先選門牌。</li>';
  else{const s=E.inside(c,q),many=c.doors.size>1;
    h=(c.sure?'':`<li class="mut">這個門牌沒有成交過，依位置、樓高和屋齡判斷是同一個社區。</li>`)+(s.list.map(x=>deal(`${x.door}號 ${x.unit}`,x,`${size(x)}${q.kc===3?'':`，${x.fl||'?'}/${x.tf||'?'} 樓`}`)).join('')||'<li>這個社區在 2012 年 8 月以後沒有找到一般成交。</li>')+(s.n>s.list.length?`<li class="mut">這個社區${many?`（${c.doors.size} 個門牌）`:''}從 2012 年 8 月起共 ${s.n} 筆，這裡列坪數和時間最接近的 ${s.list.length} 筆。</li>`:'')}
  $('same').innerHTML=h;
  $('comps').innerHTML=o.map(x=>deal(x.a,x,`${size(x)}，${x.kc===3?`${x.tf??'?'} 層透天，地 ${x.lnd} 坪`:`${x.fl??'?'}/${x.tf??'?'} 樓`}，屋齡 ${Math.max(0,x.yrs).toFixed(0)} 年，直線 ${Math.max(10,nf(x.dk*100)*10)} 公尺`)).join('')||'<li>600 公尺內沒有屋齡相近的成交。</li>'}
const way=a=>a?a.map(g=>`<div><dt>${esc(g.label)}</dt><dd>${g.km<1?Math.max(10,Math.round(g.km*100)*10)+' 公尺':g.km.toFixed(1)+' 公里'}<small>${g.name?esc(g.name)+'，':''}${g.mode==='d'?'開車路程':`走路約 ${Math.max(1,Math.round(g.km*1000/80))} 分`}</small></dd></div>`).join(''):'<div><dt>到車站和學校的路程</dt><dd><small>載入中…</small></dd></div>';
function unitNote(H,one,last,prior,ask,sure){
  if(!E.ready.hist)return '<p class="mut">正在找這一戶過去的成交…</p>';
  if(!H.length)return `<p class="mut">沒有找到這一戶過去的成交。這很常見：${A.name} 2025 年以後轉手的房子，約${A.nohist}成在 2012 年 8 月以後沒有更早的成交紀錄。可能是更早以前買的，或是繼承、贈與。也請確認門牌、樓層和權狀坪數有沒有填對。</p>`;
  const opts=H.length>1?`<div class="units">${H.slice(0,8).map(h=>`<button type="button" data-u="${esc(h.door+'|'+h.unit)}" aria-pressed="${h===one}">${esc(h.door)}號 ${esc(h.unit.replace(/^\d+(?=之|號)/,'').replace(/^號/,''))}<small>${ym(h.deals[0].d)} ${nf(h.deals[0].t)} 萬${tag(h.deals[0])}</small></button>`).join('')}</div>`:'';
  if(!one)return `<div class="unit"><b>同樓層、同坪數有 ${H.length} 戶成交過</b><br>分不出是哪一戶，也可能都不是。知道的話點一下，就會標在圖上。${opts}${H.length>8?'<small>只列出最近的 8 戶。</small>':''}</div>`;
  const up=ask?(ask/last.t-1)*100:null;
  return `<div class="unit"><b>${sure?'這一戶':'很可能是這一戶：'+esc(one.door)+'號，'}在實價登錄成交過 ${one.deals.length} 次</b><br>${one.deals.slice(0,5).map(d=>`${d.d}　${nf(d.t)} 萬${tag(d)}`).join('<br>')}${up!=null?`<br>這次開價比最近一次${up>=0?'高':'低'} ${Math.abs(up).toFixed(0)}%。`:''}<br><small>${prior!=null?'最近一次成交已算進估價，占一半權重。':sure?'最近一次成交只供對照：測試時，超過一年的大樓成交、預售簽約和特殊交易直接算進去反而較不準。':'只有路名，是依樓層、坪數和年份對到的，所以只供對照。測試時約八成對到的是同一戶，請向仲介確認門牌。'}</small>${opts}</div>`}
const NUI={substation:'變電所',tower:'高壓電塔',line:'高壓電線',waste:'垃圾或回收場',gas:'加油站',funeral:'殯葬設施或業者',temple:'宮廟',night:'KTV 或夜店',industry:'工業用地'};
const row=(h,b)=>`<h3>${h}</h3>${b}`,li=a=>`<ul class="n">${a.map(t=>`<li>${t}</li>`).join('')}</ul>`;
function school(z,n){const f=a=>a.map(([s,c])=>esc(s)+(c?`（${esc(c)}）`:'')).join('、'),b=z.filter(e=>!e[2]),s=z.filter(e=>e[2]);
  return `<b>${n}</b>：${b.length?f(b):''}${b.length&&s.length?'；':''}${s.length?`共同或自由學區 ${f(s)}`:''}`}
const pct=v=>Math.abs(v)<3?'和附近同齡房屋差不多':`比附近同齡房屋${v>0?'高':'低'}約 ${Math.abs(v)}%`;
const stat=(s,w)=>s&&s[0]?`新北市執照資料裡有 ${s[0]} 件${w}、共 ${nf(s[1])} 戶（${s[2]}–${s[3]} 年）${s.length>4?`；在板橋有 ${s[4]} 棟可比，成交單價${pct(s[6])}`:''}。`:'';
function context(L,q,door,one){
  if(!E.ready.extra){$('ctx').innerHTML='<h2>環境、學區和建商</h2><p class="mut">載入中…</p>';return}
  let h='<h2>環境、學區和建商</h2>';if(q.far)h+='<p class="mut">還不知道是哪一棟，以下用路段中間的位置查，僅供參考。</p>';
  const z=E.zone(L),N=E.nuisance(L.x,L.y),b=q.far?null:E.builder(L,q);
  h+=row('學區（115 學年度）',z?`<p>${esc(z.li)}</p>${li([school(z.el,'國小'),school(z.jh,'國中')])}<p class="mut">括號是限定的鄰，沒寫就是全里。鄰別請看戶籍或問里辦公處。額滿學校可能改分發，最後以學校公告為準。</p>`:'<p>查不到這個門牌的里別。</p>');
  h+=row('嫌惡設施',(N.length?li(N.map(g=>`<b>${NUI[g.c]}</b>：${g.n&&g.n!==NUI[g.c]?esc(g.n)+'，':''}直線約 ${Math.max(10,Math.round(g.km*100)*10)} 公尺${g.m>1&&!['line','industry'].includes(g.c)?`，附近共 ${g.m} 處`:''}`)):'<p>開放地圖上，附近沒有列到的嫌惡設施。</p>')+'<p class="mut">這裡是直線距離，因為噪音、氣味和觀感跟直線遠近有關。變電所和垃圾場查 300 公尺內，殯葬 200，高壓電 150，其他 100。測試後加進模型沒有變準，影響多半已反映在附近成交價，所以只列出來，沒有另外扣價。開放地圖可能有缺漏。</p>');
  h+=row('凶宅',one?.deals.some(d=>d.bad)?'<p class="warn">這一戶的實價登錄備註寫有非自然身故。估價沒有扣這個因素。</p>':`<p>${one?'這一戶的實價登錄備註沒有寫非自然身故，但':''}沒有政府的凶宅名單可以查，備註也很少會寫。請要求賣方在不動產說明書和契約寫明有沒有發生過非自然身故，也可以到 <a href="https://unluckyhouse.com/" target="_blank" rel="noopener">凶宅網</a> 對照。</p>`);
  if(A.builder){h+=row('建商和營造廠',b?`${b.exact?'':`<p class="mut">依位置、樓高和年份對到 ${esc(b.addr)} 的使用執照，很可能是同一案。</p>`}${li([
    `<b>建商</b>：${b.dev?b.trust?`執照登記在${esc(b.dev)}名下，這是信託或融資的登記人，查不到實際建商。`:`${esc(b.dev)}。${stat(b.devS,'使用執照')}`:'執照登記為個人或沒有資料。'}`,
    `<b>營造廠</b>：${b.con?esc(b.con)+'。':'沒有資料。'}${b.con?b.grade?`<b class="gr">${b.grade}等</b>${b.gy?`（民國 ${b.gy} 年紀錄）`:''} `:'等級查不到。':''}${stat(b.conS,'使用執照')}`,
    ...(b.pr!=null?[`<b>這棟的市場評價</b>：${b.pn} 筆成交，單價${pct(b.pr)}。`]:[])])}`:'<p>新北市公開的使用執照裡沒有對到這一棟。資料只有部分建案，較早的房子常常沒有。</p>')}
  else h+=row('建商和營造廠','<p>新竹縣的建照資料目前連不上，還不能自動帶入。請向仲介要使用執照影本，上面的起造人通常是建商，承造人是營造廠。</p>');
  h+='<p class="mut">甲、乙、丙等是營造廠的法定登記等級，看資本額、年資和承攬業績，不是施工品質的分數。建商沒有官方等級，所以用它蓋過的房子賣得比附近高或低來看。營造廠現在的等級可在 <a href="https://cloudbm.cpami.gov.tw/CPTL/" target="_blank" rel="noopener">國土管理署</a> 查。</p>';
  $('ctx').innerHTML=h}
let seen=false;const dock=()=>{$('dock').hidden=seen||!$('dk').textContent||!$('res').innerHTML};
const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting;dock()});io.observe($('out'));
$('dock').onclick=()=>$('out').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
const state=()=>Object.fromEntries(IDS.map(i=>[i,i==='mez'||i==='roof'?$(i).checked:$(i).value]).concat([['chosen',chosen],['unit',unit]]));
const put=s=>{chosen=s.chosen||'';unit=s.unit||'';IDS.forEach(i=>{if(i in s)i==='mez'||i==='roof'?$(i).checked=!!s[i]:$(i).value=s[i]})};
$('addr').addEventListener('input',()=>{chosen='';unit=''});
const NAME={addr:'地址',age:'屋齡',area:'坪數',fl:'所在樓層',tf:'總樓層',ask:'開價'};
function note(t,err){$('ist').textContent=t;$('ist').className=err?'err':''}
function fill(o){
  const got=[o.price,o.total,o.age,o.floors,o.address].filter(v=>v!=null).length;
  if(got<2)return note('這張讀不出物件資料。請截到有總價、坪數、屋齡和樓層的畫面，再選一次。',1);
  if(o.city&&o.city!==A.town){const to=A.others[o.city];
    if(!to)return note(`這間在${o.city}，目前只能估竹北市和板橋區。`,1);
    try{localStorage.setItem('avm-handoff',JSON.stringify(o));note(`這間在${o.city}，正在切到那一頁…`);location.href=to;return}catch{return note(`這間在${o.city}，請按最上面切換後再選一次截圖。`,1)}}
  const t=o.type||'',kc=/透天|別墅/.test(t)?3:/公寓/.test(t)?2:/華廈/.test(t)?1:o.floors&&o.floors<=10?1:0;
  const v={addr:o.address,kc,pt:o.pkType,age:o.age,area:o.total,rm:o.rooms,fl:kc===3?null:o.floor,tf:o.floors,lnd:kc===3?o.land:null,npk:o.pkCount,pa:o.pkArea,pp:o.pkPrice,ask:o.price&&o.pkSeparate&&o.pkPrice?o.price+o.pkPrice:o.price};
  chosen='';unit='';IDS.forEach(i=>{if(i==='mez'||i==='roof')$(i).checked=!!o[i];else $(i).value=v[i]??(i==='pt'?0:'')});changed();
  const miss=Object.keys(NAME).filter(i=>(i!=='fl'||kc!==3)&&(v[i]==null||v[i]===''));
  note(miss.length?`填好了，但沒讀到：${miss.map(i=>NAME[i]).join('、')}。請在表格補上，或把有拍到的截圖一起重選一次。`:'填好了。請對一下下面的表格，尤其是坪數和車位。',miss.length>0);
  $(miss.length?'imp':'out').scrollIntoView({block:'start'});
}
async function pixels(f){ // 縮到寬 1200 左右，太長的截圖切段
  const u=URL.createObjectURL(f),im=new Image();im.src=u;await im.decode();
  const k=Math.min(1,1200/im.naturalWidth),W=Math.round(im.naturalWidth*k),H=Math.round(im.naturalHeight*k),step=2400,out=[];
  for(let y=0;y<H;y+=step-160){const h=Math.min(step,H-y),c=document.createElement('canvas');c.width=W;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,-y,W,H);const d=g.getImageData(0,0,W,h);out.push({data:d.data,width:W,height:h});if(y+h>=H||out.length>=5)break}
  URL.revokeObjectURL(u);return out;
}
let wk=null,busy=false;
const prog=v=>{$('prog').hidden=v==null;if(v!=null)$('prog').value=v};
function ocr(images){return new Promise((ok,no)=>{
  wk??=new Worker('../avm/ocr/worker.js');
  wk.onmessage=({data:m})=>{if(m.load!=null){note('第一次使用，正在下載文字辨識模型（約 34 MB，之後不用再下載）…');prog(m.load)}else if(m.read!=null){note('正在辨識截圖…');prog(m.read)}else if(m.items)ok(m.items);else if(m.error)no(Error(m.error))};
  wk.onerror=e=>{wk?.terminate();wk=null;no(Error(e.message||'worker'))};
  wk.postMessage({images},images.map(i=>i.data.buffer))})}
$('shot').addEventListener('change',async e=>{
  const files=[...e.target.files].slice(0,4);if(!files.length||busy)return;busy=true;$('shot').disabled=true;note('正在準備辨識…');prog(0);
  try{const im=[];for(const f of files)im.push(...await pixels(f));fill(parseListing(await ocr(im)))}
  catch(x){console.error(x);note(/download|fetch|network|Load failed/i.test(x.message)?'模型沒有下載成功，請確認網路後再試一次。':'這張圖辨識失敗，請換一張，或改貼物件頁的文字。',1)}
  finally{busy=false;$('shot').disabled=false;$('shot').value='';prog(null)}
});
$('read').onclick=()=>{const t=$('txt').value.trim();
  if(!t)return note('先貼上物件頁的文字。',1);
  if(/^https?:\/\/\S+$/.test(t))return note('只有網址讀不到。請打開物件頁截圖，再按「選擇截圖」。',1);
  fill(parseListing(fromText(t)))};
function changed(){$('eg').hidden=true;try{localStorage.setItem(A.key,JSON.stringify(state()))}catch{}calc()}
$('f').addEventListener('input',changed);$('f').addEventListener('submit',e=>{e.preventDefault();$('out').scrollIntoView()});
$('reset').onclick=()=>{chosen='';unit='';note('');IDS.forEach(i=>{if(i==='mez'||i==='roof')$(i).checked=false;else if(i!=='kc')$(i).value=i==='pt'?0:''});$('npk').value=0;changed();$('addr').focus()};
const start=d=>{let s=d&&d.addr!=null?d:null;if(!s)try{s=JSON.parse(localStorage.getItem(A.key))}catch{}if(s){put(s);$('eg').hidden=true}calc()};
start();
let got=0;const get=async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);const rd=r.body.getReader(),ch=[];for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);got+=value.length;$('say').textContent=`載入成交資料… ${(got/1e6).toFixed(1)} / 2.5 MB`}return JSON.parse(await new Blob(ch).text())};
Promise.all(['data/cfg.json','data/deals.json','data/trees.json','data/addr.json'].map(get)).then(([cfg,deals,trees,addr])=>{E=makeEngine({cfg,deals,trees,addr});let h=null;try{h=JSON.parse(localStorage.getItem('avm-handoff'));localStorage.removeItem('avm-handoff')}catch{}if(h&&h.city===A.town)fill(h);else calc();
  const more=(f,set)=>fetch('data/'+f).then(r=>{if(!r.ok)throw Error(f);return r.json()}).then(d=>{set(d);calc()}).catch(x=>console.error(x));more('route.json',E.setRoute);more('extra.json',E.setExtra);more('hist.json',E.setHist);more('comm.json',E.setComm)}).catch(()=>fail('資料沒有載入成功，請重新整理頁面。'));
}
