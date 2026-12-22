{
const $=i=>document.getElementById(i),esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';'),nf=n=>Math.round(n).toLocaleString('en-US'),num=i=>{const v=$(i).value.trim();return v===''||!isFinite(v)?null:+v};
const IDS=['addr','kc','pt','age','area','rm','fl','tf','lnd','npk','pa','pp','ask','mez','roof'];const A=window.AREA;let E=null,chosen='';
const top=Math.max(...A.acc.map(a=>a[1]));$('acc').innerHTML=A.acc.map(([n,v,c])=>`<span>${n}</span><i class="${v===top?'r':''}" style="width:${v/top*100}%"></i><span>${v}%（${c} 筆）</span>`).join('');
const KIND=['大樓','華廈','公寓','透天'];
function fail(m){$('say').textContent=m;$('res').innerHTML='';$('comps').innerHTML='';$('dock').hidden=true}
function calc(){
  const kc=+$('kc').value,npk=num('npk')||0;$('roofw').hidden=!(A.roof&&kc>=2);
  document.querySelectorAll('.land').forEach(e=>e.hidden=kc!==3);document.querySelectorAll('.fl').forEach(e=>e.hidden=kc===3);document.querySelectorAll('.pk').forEach(e=>e.hidden=!npk||kc===3);
  if(!E)return;
  const text=$('addr').value.trim();let far=false,msg='',bad=false,L=text?E.locate(text):null;$('pick').innerHTML='';
  if(L&&!L.missing&&L.no==null){
    const B=E.buildings(L.street),st=L.street,age0=num('age'),tf0=num('tf'),pg0=(num('area')||0)-(npk&&kc!==3?num('pa')??9.5*npk:0);
    const g=E.guess(st,{tf:tf0,age:age0,pg:pg0,kc}),pick=B.find(b=>b.k===chosen)||null,use=pick?.k||g?.k;
    if(use){L=E.locate(use);msg=pick?`用 ${use} 的位置估。`:`只有路名，依樓層和屋齡推測是 ${use} 這一棟${g.pgHit?'，坪數也相符':''}。不對的話在下面改選。`}
    else{L=E.mid(st);far=true;msg=`只有路名，也找不到樓層和屋齡相符的房子，先用${st}中段的位置估，較不準。知道是哪一棟就在下面選，或補上門牌。`}
    B.sort((a,b)=>(b.k===use)-(a.k===use)||(b.tf===tf0)-(a.tf===tf0)||a.no-b.no);
    B.forEach(b=>{const x=document.createElement('button');x.type='button';x.setAttribute('aria-pressed',b.k===use);x.innerHTML=`${esc(b.k)}<small>${b.tf??'?'} 層${KIND[b.kc]}${b.age!=null?`，${b.age} 年`:''}，${b.n} 筆</small>`;
      x.onclick=()=>{chosen=b.k;if(tf0==null&&b.tf){$('tf').value=b.tf;$('kc').value=b.kc}if(age0==null&&b.age!=null)$('age').value=b.age;changed()};$('pick').append(x)})}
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
  const r=E.estimate({x:L.x,y:L.y,kc,pg,fl:flat?fl:null,tf,age,rm:num('rm'),npk,mez:$('mez').checked,roof:$('roof').checked&&kc>=2,lnd,ppe:pp});
  const ask=num('ask');let say='模型估的合理總價';
  if(ask){const d=(ask/r.mid-1)*100,p=Math.abs(d).toFixed(0);say=ask>r.hi?`開價比估價高 ${p}%，超過合理區間`:ask<r.lo?`開價比估價低 ${p}%，低於合理區間，先查屋況或特殊原因`:Math.abs(d)<1?'開價和估價差不多':`開價比估價${d>0?'高':'低'} ${p}%，還在合理區間內`}
  $('say').textContent=say;
  const vals=[r.lo,r.hi,...(ask?[ask]:[])],a=Math.min(...vals),b=Math.max(...vals),pad=(b-a)*.2,x=v=>Math.min(94,Math.max(6,(v-a+pad)/(b-a+2*pad)*100));
  $('res').innerHTML=`<div class="big">${nf(r.mid)}<small>萬</small></div><p class="mut">八成把握落在 ${nf(r.lo)} 到 ${nf(r.hi)} 萬${pp?`，含車位 ${nf(pp)} 萬`:''}</p>
  <div class="bar"><i style="left:${x(r.lo)}%;width:${x(r.hi)-x(r.lo)}%"></i><span style="left:${x(r.lo)}%">${nf(r.lo)}</span><span style="left:${x(r.hi)}%">${nf(r.hi)}</span>${ask?`<u style="left:${x(ask)}%"></u><b style="left:${Math.min(84,Math.max(16,x(ask)))}%">開價 ${nf(ask)}</b>`:''}</div>
  ${far?'<p class="warn">不知道是哪一棟，只用路段中間的位置估，結果較不準。</p>':''}${r.thin?'<p class="warn">附近相似的成交很少，這個估價較不準，誤差中位數約 ${A.thin}%。</p>':''}${A.warn[kc]?`<p class="warn">${A.warn[kc]}</p>`:''}
  <dl><div><dt>估計單價（${flat?'不含車位':'含土地'}）</dt><dd>${r.um.toFixed(1)} 萬／坪</dd></div><div><dt>單價區間</dt><dd>${r.ul.toFixed(1)}–${r.uh.toFixed(1)}</dd></div>
  ${r.near.map(g=>`<div><dt>${esc(g.label)}</dt><dd>${g.name?esc(g.name)+' '+g.km.toFixed(1):g.km.toFixed(1)+' 公里'}</dd></div>`).join('')}</dl><p class="mut" style="margin:10px 0 0">都是直線距離，過河的實際車程會更長。</p>`;
  $('dk').textContent=nf(r.mid)+' 萬';dock();
  $('comps').innerHTML=r.comps.map(c=>`<li><b>${esc(c.a)}</b><span class="p">${nf(c.t)} 萬</span><span class="mut">${esc(c.d)}${c.pre?'（預售時簽約）':''}，${c.pg.toFixed(1)} 坪${c.npk?`＋${c.npk} 車位`:''}${c.rm?`，${c.rm} 房`:''}，${c.kc===3?`${c.tf??'?'} 層透天，地 ${c.lnd} 坪`:`${c.fl??'?'}/${c.tf??'?'} 樓`}，${c.dk<.02?'同棟或緊鄰':"距離 "+nf(c.dk*1000/10)*10+' 公尺'}</span><span class="mut" style="text-align:right">${c.u.toFixed(1)} 萬／坪${c.imp?'（車位為推估）':''}<br>換算現在 ${c.now.toFixed(1)}</span></li>`).join('')||'<li>600 公尺內沒有相似成交。</li>';
}
let seen=false;const dock=()=>{$('dock').hidden=seen||!$('dk').textContent||!$('res').innerHTML};
const io=new IntersectionObserver(e=>{seen=e[0].isIntersecting;dock()});io.observe($('out'));
$('dock').onclick=()=>$('out').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});
const state=()=>Object.fromEntries(IDS.map(i=>[i,i==='mez'||i==='roof'?$(i).checked:$(i).value]).concat([['chosen',chosen]]));
const put=s=>{chosen=s.chosen||'';IDS.forEach(i=>{if(i in s)i==='mez'||i==='roof'?$(i).checked=!!s[i]:$(i).value=s[i]})};
$('addr').addEventListener('input',()=>{chosen=''});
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
  chosen='';IDS.forEach(i=>{if(i==='mez'||i==='roof')$(i).checked=!!o[i];else $(i).value=v[i]??(i==='pt'?0:'')});changed();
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
$('reset').onclick=()=>{chosen='';note('');IDS.forEach(i=>{if(i==='mez'||i==='roof')$(i).checked=false;else if(i!=='kc')$(i).value=i==='pt'?0:''});$('npk').value=0;changed();$('addr').focus()};
const start=d=>{let s=d&&d.addr!=null?d:null;if(!s)try{s=JSON.parse(localStorage.getItem(A.key))}catch{}if(s){put(s);$('eg').hidden=true}calc()};
start();
let got=0;const get=async f=>{const r=await fetch(f);if(!r.ok)throw Error(f);const rd=r.body.getReader(),ch=[];for(;;){const {done,value}=await rd.read();if(done)break;ch.push(value);got+=value.length;$('say').textContent=`載入成交資料… ${(got/1e6).toFixed(1)} / 2.5 MB`}return JSON.parse(await new Blob(ch).text())};
Promise.all(['data/cfg.json','data/deals.json','data/trees.json','data/addr.json'].map(get)).then(([cfg,deals,trees,addr])=>{E=makeEngine({cfg,deals,trees,addr});let h=null;try{h=JSON.parse(localStorage.getItem('avm-handoff'));localStorage.removeItem('avm-handoff')}catch{}if(h&&h.city===A.town)fill(h);else calc()}).catch(()=>fail('資料沒有載入成功，請重新整理頁面。'));
}
