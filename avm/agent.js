// 線上房仲「凹凹」的對話視窗。只有在自己 Mac 的伺服器、而且是主人的帳號時才會載入（login/sync.js）。
// 開場是這間的分析，由估價頁的資料直接整理；之後的問題送到伺服器回答，對話存在 Mac。
(()=>{
const E$=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
const es=s=>s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
// 只認粗體、連結和清單，其他一律當純文字
function md(t){
  const inl=s=>es(s).replace(/\*\*([^*]+)\*\*/g,'<b>$1</b>').replace(/\[([^\]]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  let h='',ul=false,p=[];const fp=()=>{if(p.length){h+=`<p>${p.join('<br>')}</p>`;p=[]}},fu=()=>{if(ul){h+='</ul>';ul=false}};
  for(const l of t.split('\n')){const m=l.match(/^\s*(?:[-*•]|\d+[.、])\s+(.*)/);if(m){fp();if(!ul){h+='<ul>';ul=true}h+=`<li>${inl(m[1])}</li>`}else if(!l.trim()){fp();fu()}else{fu();p.push(inl(l.replace(/^#+\s*/,'')))}}
  fp();fu();return h}
function opening(c){
  const {E,L,q,one,sure}=c,out=[briefText(c).split('\n\n')[0].replace(/^(.*)\n/,'**$1**\n')],pts=[],last=one?.deals[0],m=q.far||q.pre?null:E.community(L,q),same=m?E.inside(m,q).list.filter(x=>!x.pre&&!(last&&x.d===last.d&&x.t===last.t)):[];
  if(last)pts.push(`**${sure?'這一戶':'很可能是這一戶'}**：${last.d.slice(0,7).replace('-',' 年 ').replace(' 0',' ')} 月${last.pre?'預售簽約':'成交'} ${wan(last.t)}${q.ask?`，現在開價${q.ask>=last.t?'多':'少'}了 ${wan(Math.abs(q.ask-last.t))}`:''}。`);
  if(same[0]){const x=same[0];pts.push(`**同社區最近一筆**：${x.door}號${x.fl?` ${x.fl} 樓`:''}，${x.d.slice(0,7).replace('-',' 年 ').replace(' 0',' ')} 月賣 ${wan(x.t)}，扣掉車位 ${x.pg.toFixed(1)} 坪。`)}
  const N=E.nuisance(L.x,L.y).slice(0,3);if(N.length)pts.push(`**附近要留意**：${N.map(g=>`${NUIS[g.c]}約 ${meters(g.km)}`).join('、')}。`);
  const b=m&&E.builder(L,q);if(b&&(b.dev||b.con))pts.push(`**建商和營造**：${[b.dev&&(b.trust?`執照登記在${b.dev}（信託）`:b.dev),b.con&&b.con+(b.grade?`，${b.grade}等`:'')].filter(Boolean).join('；')}。`);
  if(!sure&&!q.pre)pts.push('門牌是比對出來的，要請房仲給謄本確認。');
  if(pts.length)out.push(pts.map(x=>'- '+x).join('\n'));
  out.push('社區評價、新聞、淹水和快速道路，這份資料裡沒有，要我上網查嗎？');return out.join('\n\n')}
const ASK=['上網查社區、建商和附近新聞','這間怎麼開口議價','看屋要確認哪些事','同樣預算附近還能買什麼'];
let d,now=null,poll=0,seq=0;
const $q=s=>d.querySelector(s);
async function api(p,b){const r=await fetch('/api/agent/'+p,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',signal:AbortSignal.timeout?.(20000),body:JSON.stringify({id:now.id,...b})}).catch(()=>{throw Error('連不上你的 Mac，請確認它開著。')});
  if(r.status===401)location.reload();const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw Error(j.msg||'連不上你的 Mac，請確認它開著。');return j}
let locked=false,back=0;
function lock(){if(locked||!matchMedia('(max-width:640px),(pointer:coarse)').matches)return;back=scrollY;locked=true;document.body.style.top=-back+'px';document.documentElement.classList.add('chat')}
function unlock(){if(!locked)return;locked=false;document.documentElement.classList.remove('chat');document.body.style.top='';scrollTo({top:back,behavior:'instant'});document.getElementById('askc')?.focus({preventScroll:true})}
function build(){
  d=E$('dialog');d.id='agent';d.setAttribute('aria-labelledby','agh');
  d.innerHTML='<div class="bh"><img src="../img/aoao-peek.svg" alt="" width="68" height="60"><div><h2 id="agh">凹凹</h2><p></p></div><button type="button" class="clr">清除</button><button type="button" class="x" aria-label="關閉">✕</button></div><div class="log" role="log" tabindex="0"></div><p class="er" role="alert" hidden></p><div class="sug"></div><form><textarea rows="1" maxlength="2000" aria-label="問凹凹" placeholder="問凹凹這間的事" enterkeyhint="send"></textarea><button type="submit">送出</button></form><p class="mut">AI 會出錯，下決定前請再確認。問題和這間的資料會送到你的 Claude。</p>';
  document.body.append(d);const ta=$q('textarea');
  $q('.x').onclick=()=>d.close();d.onclose=()=>{clearTimeout(poll);poll=0;seq++;unlock()};
  const grow=()=>{ta.style.height='auto';ta.style.height=Math.min(140,ta.scrollHeight+2)+'px'};ta.oninput=grow;
  ta.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&matchMedia('(pointer:fine)').matches){e.preventDefault();$q('form').requestSubmit()}};
  $q('form').onsubmit=e=>{e.preventDefault();const t=ta.value.trim();if(t)send(t)};
  for(const t of ASK){const b=E$('button','',t);b.type='button';b.onclick=()=>send(t);$q('.sug').append(b)}
  let sure=0;$q('.clr').onclick=async e=>{const b=e.target;if(!sure){b.textContent='確定清除？';sure=setTimeout(()=>{sure=0;b.textContent='清除'},4000);return}clearTimeout(sure);sure=0;b.textContent='清除';try{show({...await api('clear'),cleared:true})}catch(x){err(x.message)}};
  // iPhone 為了露出輸入框會把整頁往上推，收起鍵盤後又不一定推回來，後面的頁面就會蓋上來。所以：
  // 開著時鎖住並藏起後面的頁面（lock）；點輸入框時先把視窗縮到鍵盤上方再聚焦，它就不用推；還是被推了就推回去。
  // 沒在打字時一律用整個畫面的高度，因為鍵盤收起後可見範圍的高度可能沒更新，也不一定有通知，所以開著時定時核對
  const v=window.visualViewport;let left=0,fits=0,rise=0,kb=0,held=0,moved=false;
  const S=(k,x)=>{if(d.style.getPropertyValue(k)!==x)d.style.setProperty(k,x)},above=()=>Math.round(innerHeight-(kb||innerHeight*.45));
  const fit=()=>{if(!d.open||v.scale>1.01)return;const typing=document.activeElement===ta||Date.now()-left<150; // 剛離開輸入框先不動，免得「送出」在手指下移位
    if(typing&&innerHeight-v.height>150)kb=innerHeight-v.height;
    if(locked&&v.offsetTop>0)scrollTo(0,0);
    S('--vh',!typing?'100dvh':(Date.now()-rise<800?Math.min(v.height,above()):v.height)+'px');S('--vt',Math.max(0,v.offsetTop)+'px')};
  if(v){v.addEventListener('resize',fit);v.addEventListener('scroll',fit);ta.addEventListener('focus',fit);
    ta.addEventListener('blur',()=>{left=Date.now();setTimeout(fit,160)});
    ta.addEventListener('touchstart',()=>{held=Date.now();moved=false},{passive:true});ta.addEventListener('touchmove',()=>{moved=true},{passive:true});
    ta.addEventListener('touchend',e=>{if(document.activeElement===ta||moved||Date.now()-held>400||!e.cancelable)return;e.preventDefault();rise=Date.now();S('--vh',above()+'px');ta.focus({preventScroll:true})});
    d.fit=()=>{clearInterval(fits);fit();fits=setInterval(fit,300)};d.addEventListener('close',()=>clearInterval(fits))}
  // 只有真的能捲的地方才讓手指捲，其他地方滑動不會帶到後面的頁面
  d.addEventListener('touchmove',e=>{if(e.touches.length>1||!e.cancelable)return;const x=e.target.closest('.log,.sug,textarea');if(!x||(x.scrollHeight<=x.clientHeight&&x.scrollWidth<=x.clientWidth))e.preventDefault()},{passive:false});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&d.open&&poll){clearTimeout(poll);tick(seq,0)}}); // 切回來時馬上接上回答
  d.grow=grow}
const err=t=>{const e=$q('.er');e.hidden=!t;e.textContent=t||''};
let drawn='';
function show(s){
  const log=$q('.log'),end=log.scrollHeight-log.scrollTop-log.clientHeight<80,M=s.msgs.length?s.msgs:[{r:'a',t:now.open}],key=now.id+'|'+M.length+'|'+(M[0].t||'').length;
  let live=log.querySelector('.live');
  if(drawn!==key||!log.childElementCount){log.replaceChildren(...M.map(m=>{const e=E$('div','m '+m.r);if(m.r==='a')e.innerHTML=md(m.t);else e.textContent=m.t;return e}));drawn=key;live=null}
  if(s.busy){if(!live){live=E$('div','live');live.append(E$('div','m u',s.q),E$('div','m a'));log.append(live)}
    const a=live.lastChild;a.innerHTML=(s.text?md(s.text):'')+(s.note?`<p class="nt">${es(s.note)}</p>`:'')}
  else live?.remove();
  $q('[type=submit]').disabled=$q('.clr').disabled=s.busy;$q('.sug').hidden=s.busy||s.msgs.some(m=>m.r==='u');$q('.clr').hidden=!s.msgs.length;
  err(s.busy?'':s.err);if(s.err&&!s.busy&&!$q('textarea').value){$q('textarea').value=s.q||'';d.grow()}
  if(end||s.jump)log.scrollTop=log.scrollHeight;
  if(!s.busy&&s.sum!=null&&(s.sum||s.cleared))window.fuhSum?.(now.id,s.sum); // 結論放進卡片的筆記
  clearTimeout(poll);poll=0;if(s.busy){const n=seq;poll=setTimeout(()=>tick(n,0),700)}}
async function tick(n,bad){poll=0;try{const s=await api('state');if(n===seq)show(s)}catch(x){if(n!==seq)return;if(bad>4)err(x.message);poll=setTimeout(()=>tick(n,bad+1),Math.min(8000,1500*(bad+1)))}} // 斷線就慢慢重試，回答會在 Mac 上繼續
async function send(t){
  const ta=$q('textarea');if($q('[type=submit]').disabled)return;err('');$q('[type=submit]').disabled=true;const n=seq;
  try{const s=await api('ask',{q:t,area:now.area,facts:now.facts,open:now.open});if(n!==seq)return;if(ta.value.trim()===t){ta.value='';d.grow()}s.jump=true;show(s)}
  catch(x){if(n!==seq)return;$q('[type=submit]').disabled=false;if(!ta.value){ta.value=t;d.grow()}err(x.message)}}
// 按「上網查這間」查的那一輪。結果存在 Mac，也存進這間的紀錄；離開頁面它會繼續查，回來就看得到
const waiting=new Set(),bad=new Map();let lp=0;
const post=(p,b)=>fetch('/api/agent/'+p,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',body:JSON.stringify(b)}).then(async r=>{const j=await r.json().catch(()=>({}));if(!r.ok||!j.ok)throw Error(j.msg||'連不上你的 Mac，請確認它開著。');return j});
function got(id,s){if(s.looking)return;waiting.delete(id);if(!s.look)bad.set(id,s.lookErr||'上次沒有查完。');window.fuhLook(id,s.look||null)}
async function watch(){clearTimeout(lp);if(!waiting.size)return;if(!document.hidden)for(const id of [...waiting])try{got(id,await post('state',{id}))}catch(e){console.error(e)}lp=setTimeout(watch,5000)}
window.startLook=c=>{const id=c.lookId||c.id;bad.delete(id);waiting.add(id);post('look',{id,facts:factsOf(c)}).then(s=>{got(id,s);watch()}).catch(e=>{waiting.delete(id);bad.set(id,e.message);window.fuhLook(id,null)})};
window.lookRow=h=>{const L=h.look,n=t=>t?t.split('\n').length:0;
  if(L)return [`${n(L.found)?`${n(L.found)} 項`:'沒查到'}${n(L.miss)?`，還缺 ${n(L.miss)} 項`:''}`,`${L.found?md(L.found):'<p>網路上沒有查到這個社區可靠的資料。</p>'}${L.miss?`<h3>還缺的，截圖或問仲介</h3>${md(L.miss)}`:''}<p class="mut">${es((L.at||'').slice(0,10))} 查的，AI 可能看錯，重要的請點來源確認。</p>`];
  if(h.lookId&&waiting.has(h.lookId))return ['正在查…','<p class="mut">大約要一兩分鐘，可以先看別的，查好會自己出現。</p>'];
  const e=bad.get(h.lookId||h.id);return `${e?`<p class="warn">${es(e)}</p>`:''}<button type="button" class="golook">讓凹凹上網查這間</button>`};
const factsOf=c=>(briefText(c)+(c.seen?.length?`\n\n【截圖上另外寫的】\n- ${c.seen.join('\n- ')}`:'')).slice(0,12000);
window.openAgent=async c=>{
  if(!d)build();seq++;const n=seq;now={id:c.id,area:c.area,facts:(factsOf(c)+(c.look?`\n\n【你之前上網查到的】\n${c.look.found||'沒有查到'}\n還缺：\n${c.look.miss||'沒有'}`:'')).slice(0,12000),open:opening(c)};
  $q('.bh p').textContent=c.name||`${c.L.street}${c.L.no&&!c.q.far?c.L.no+'號':''}`;$q('textarea').value='';drawn='';$q('.log').replaceChildren();show({msgs:[],busy:false});$q('.log').scrollTop=0;lock();d.showModal();d.fit?.();$q('.log').focus();
  try{const s=await api('state');if(n===seq){s.jump=s.msgs.length>0||s.busy;show(s)}}catch(x){if(n===seq)err(x.message)}};
const b=document.getElementById('askc');if(b)b.textContent='跟凹凹聊這間';
for(const id of window.fuhReady())waiting.add(id);watch();
})();
