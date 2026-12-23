// 把估價頁上這一間的資料整理成一份文字分析，讓人複製到自己的 Claude 接著問。
// 全部在瀏覽器裡做，不呼叫任何 AI，也不會自己送出任何東西。
const KINDS=['電梯大樓','華廈','公寓','透天厝'];
const NUIS={substation:'變電所',tower:'高壓電塔',line:'高壓電線',waste:'垃圾或回收場',gas:'加油站',funeral:'殯葬設施或業者',temple:'宮廟',night:'KTV 或夜店',industry:'工業用地'};
const plain=n=>Math.round(n).toLocaleString('en-US'),wan=n=>plain(n)+' 萬',tens=n=>Math.round(n/10)*10;
const meters=km=>km<1?Math.max(10,Math.round(km*100)*10)+' 公尺':km.toFixed(1)+' 公里';
const marks=d=>(d.pre?'，預售時簽約':'')+(d.sp?'，特殊關係或非一般交易':'')+(d.bad?'，登錄備註寫有非自然身故':'');
const months=(d,now)=>(now.getFullYear()-+d.slice(0,4))*12+now.getMonth()+1-+d.slice(5,7);

// 從多少談起、超過多少不追：只看估價區間和開價
function advice({ask,mid,lo,hi,pre}){
  if(pre)return '預售屋只能粗估，先拿同建案的實際簽約單價比，再決定出價。';
  if(!ask)return `還沒填開價。合理區間是 ${plain(lo)} 到 ${wan(hi)}，超過上限就不建議追。`;
  if(ask<lo)return `開價比合理區間還低，先查清楚屋況、產權和有沒有特殊原因，再談價。`;
  const from=Math.min(tens(lo),tens(ask*.95));
  return ask>hi?`可以從 ${wan(from)}左右談起，超過 ${wan(hi)}就不建議追。`:`開價在合理範圍內，可以從 ${wan(from)}左右談起。`}

function briefText({E,A,L,q,r,pp,ppGiven,one,H,sure,name,guess,note},now=new Date()){
  const flat=q.kc!==3,out=[],sec=(t,a)=>{a=a.filter(Boolean);if(a.length)out.push(`【${t}】\n`+a.map(x=>'- '+x).join('\n'))};
  const addr=A.town+L.street+(L.no&&!q.far?L.no+'號':''),diff=q.ask?Math.round((q.ask/r.mid-1)*100):null,last=one?.deals[0];
  const c=q.far||q.pre?null:E.community(L,q),same=c?E.inside(c,q):null;
  out.push(`${name?`「${name}」`:''}${addr}${flat?` ${q.fl} 樓`:''}：${q.ask?`開 ${wan(q.ask)}，`:''}合理約 ${wan(r.mid)}（範圍 ${plain(r.lo)} 到 ${wan(r.hi)}${pp?'，都含車位':''}）${diff==null?'':diff?`，開價${diff>0?'高':'低'}約 ${Math.abs(diff)}%`:'，開價和估價差不多'}。\n${advice({ask:q.ask,...r,pre:q.pre})}`);
  sec('物件',[`${q.pre?'預售屋，':''}${KINDS[q.kc]}，${flat?`${q.fl}/${q.tf} 樓`:`共 ${q.tf} 層`}${q.pre?'':`，屋齡 ${q.age} 年`}${q.rm?`，${q.rm} 房`:''}`,
    `權狀 ${q.area} 坪${flat&&q.npk?`，含 ${q.npk} 個車位；扣掉車位約 ${q.pg.toFixed(1)} 坪。車位價 ${wan(pp)}${ppGiven?'':'（用附近行情推估）'}`:''}`,
    `估價單價 ${r.um.toFixed(1)} 萬／坪${flat?'，不含車位':''}`,
    r.fit&&`我選的屋況：${r.fit.name}，上面的合理價已經${Math.round(r.fit.d)?`${r.fit.d>0?'加':'扣'} ${wan(Math.abs(r.fit.d))}（依屋齡粗估，沒有成交資料能驗證），沒算屋況是 ${wan(r.fit.mid0)}`:'照這個屋況算，不加不減'}。估價工具另外算的數字不含屋況`,
    guess&&'社區名稱是用門牌推測的，不是物件頁寫的',q.far&&'不知道是哪一棟，只用路段中間的位置估，結果較不準',!q.far&&!sure&&'門牌是用樓層和坪數推測的，要用謄本確認',
    r.thin&&'附近相似的成交很少，估價較不準',note&&`我的註解：${note.replace(/\s*\n\s*/g,'；')}`]);
  const list=d=>`${d.d} 成交 ${wan(d.t)}${marks(d)}`;
  sec('這一戶的成交紀錄',one?[...one.deals.slice(0,5).map(list),q.ask&&last&&`現在開價比最近一次${q.ask>=last.t?'高':'低'} ${wan(Math.abs(q.ask-last.t))}`,!sure&&'依樓層和坪數比對到的，不保證是同一戶']
    :H.length?['同樓層、同坪數有好幾戶，分不出是哪一戶：',...H.slice(0,6).map(h=>`${h.door}號：${list(h.deals[0])}`)]:['2012 年 8 月以後查不到這一戶的成交，這很常見']);
  const row=x=>`${x.d} ${wan(x.t)}，${x.pg.toFixed(1)} 坪${x.npk?`＋${x.npk} 車位`:''}${x.fl?`，${x.fl} 樓`:''}${x.u?`，${x.u.toFixed(1)} 萬／坪`:''}${x.pre?'，預售時簽約':''}`;
  if(same?.list.length)sec(c.sure?'同社區的成交（坪數不含車位，總價含車位）':'可能是同社區的成交（依位置、樓高和屋齡判斷；坪數不含車位，總價含車位）',same.list.map(x=>`${x.door}號${x.unit?' '+x.unit:''}：${row(x)}`));
  if(q.pre)sec('附近預售建案的單價（不含車位）',E.presales(L.x,L.y,q).slice(0,5).map(g=>`${g.name}：中位數 ${g.med.toFixed(1)} 萬／坪，${g.n} 筆，最近 ${g.last}${g.me?'，同一條路、同樓高，可能就是這個建案':''}`));
  else if(c)sec('附近其他社區的成交',E.outside(c,r.near5,q).map(x=>`${x.a}：${row(x)}，屋齡 ${Math.max(0,Math.round(x.yrs))} 年，直線 ${meters(x.dk)}`));
  const go=E.route(L)||[],z=E.zone(L),S=a=>a.map(([s,n,k])=>s+(n?`（${n}）`:'')+(k?'（共同或自由學區）':'')).join('、');
  sec('交通和學區',[...go.map(g=>`${g.label}：${g.name?g.name+'，':''}${g.mode==='d'?'開車':'走路'} ${meters(g.km)}`),z&&`${z.li}`,z?.el&&`國小：${S(z.el)}`,z?.jh&&`國中：${S(z.jh)}`]);
  const N=E.nuisance(L.x,L.y),F=c?E.flagged(c,one):[],V=E.events(L.street)||[];
  sec('要留意',[...N.map(g=>`${NUIS[g.c]}${g.n&&g.n!==NUIS[g.c]?`（${g.n}）`:''}：直線約 ${meters(g.km)}`),one?.deals.some(d=>d.bad)&&'這一戶的實價登錄備註寫有非自然身故',
    ...F.map(f=>`同社區 ${f.door}號${f.fl?` ${f.fl} 樓`:''}在 ${f.d} 成交時，登錄備註寫有非自然身故`),...V.map(e=>`${e[1]} 同一條路有${e[2]}死亡的新聞，不確定是不是這個社區（${e[3]}）`),
    `這份資料沒有快速道路、淹水、${r.fit?'':'屋況、'}漏水和管理費，還要另外查`]);
  const b=q.far||q.pre?null:E.builder(L,q);
  if(b)sec('建商和營造廠',[b.dev&&(b.trust?`使用執照登記在${b.dev}名下，是信託或融資的登記人，查不到實際建商`:`建商：${b.dev}`),b.con&&`營造廠：${b.con}${b.grade?`，${b.grade}等`:''}`,!b.exact&&'依位置、樓高和年份對到的執照，不是同門牌']);
  if(last&&months(last.d,now)<=24&&!last.pre&&!last.sp&&sure)out.push('屋主兩年內才買進，記得確認轉手原因，以及房地合一稅會不會影響屋主的底價。');
  return out.join('\n\n')}

const ROLE=`你是站在買方這邊的房仲顧問，用台灣繁體中文回答，語氣直接，先講結論。
下面是我在估價網頁上看的一間房子，估價來自內政部實價登錄訓練的模型，不是正式鑑價。
請先上網查這個社區、建商和營造廠的新聞與評價，還有附近的快速道路、淹水紀錄和重大建設，附上來源。接著告訴我：這個開價合不合理、可以怎麼談、看屋要確認哪些事。
查不到就說查不到，不要猜；推測和確定的事分開講。需要物件頁的內容時請我貼截圖，不要自己去抓信義或 591 的網頁。之後我會繼續追問。`;

function openBrief(text){
  let d=document.getElementById('brief');
  if(!d){d=document.createElement('dialog');d.id='brief';d.setAttribute('aria-labelledby','brh');
    d.innerHTML='<div class="bh"><img src="../img/aoao-peek.svg" alt="" width="68" height="60"><h2 id="brh">這間的分析</h2><button type="button" class="x" aria-label="關閉">✕</button></div><pre tabindex="0"></pre><div class="bf"><p role="status"></p><a class="go" href="https://claude.ai/new" target="_blank" rel="noopener">打開 Claude</a><button type="button" class="cp">再複製一次</button><p class="mut">對話會存在你自己的 Claude 帳號，不會存回這個網站。</p></div>';
    document.body.append(d);d.querySelector('.x').onclick=()=>d.close();d.onclick=e=>{if(e.target===d)d.close()}}
  const p=d.querySelector('pre'),st=d.querySelector('[role=status]'),all=`${ROLE}\n\n———\n\n${text}`;
  const copy=async()=>{st.textContent='';try{await navigator.clipboard.writeText(all);st.textContent='已複製分析和提問。打開 Claude，貼上後送出。'}
    catch{const t=document.createElement('textarea');t.value=all;t.style.cssText='position:fixed;opacity:0';d.append(t);t.select();const ok=document.execCommand('copy');t.remove();
      if(ok)st.textContent='已複製分析和提問。打開 Claude，貼上後送出。';else{p.textContent=all;getSelection().selectAllChildren(p);st.textContent='這裡不能自動複製，文字已經選取，請自己按複製。'}}};
  p.textContent=text;d.querySelector('.cp').onclick=copy;d.showModal();p.scrollTop=0;copy()}
if(typeof module!=='undefined')module.exports={briefText,advice};
