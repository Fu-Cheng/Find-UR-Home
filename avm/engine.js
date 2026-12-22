// 估價引擎（竹北、板橋共用）：查門牌、找相近成交、跑 LightGBM 樹。頁面和測試共用。
const HAN='零一二三四五六七八九';
const han=n=>{n=+n;const t=Math.floor(n/10),o=n%10;return (t<2?'':HAN[t])+(t?'十':'')+(o||!t?HAN[o]:'')};
function normAddr(a){
  a=a.replace(/[０-９]/g,c=>String.fromCharCode(c.charCodeAt(0)-65248)).replace(/臺/g,'台').replace(/\s/g,'').replace(/^(新竹縣|新北市)?(竹北市|板橋區)?/,'');
  a=a.replace(/(\d+)[-－](\d+)號/g,'$1之$2號').replace(/^[^路街道段巷弄]{1,3}里(\d+鄰)?/,'').replace(/\d+鄰/,'');
  return a.replace(/(\d+)段/g,(m,n)=>han(n)+'段').replace(/(\d+)(?=[路街])/g,(m,n)=>han(n));
}
const ST=/^(.+?[路街道](?:[東西南北]?[一二三四五六七八九十]+段|[東西南北]段)?(?:\d+巷)?(?:\d+弄)?)(?:(\d+)(?:之\d+)?號?)?/;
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
    let b=null;for(let i=1;i<r.length;i+=3){const e=Math.abs(r[i]-n)+((r[i]-n)%2?.5:0);if(!b||e<b.e)b={e,no:r[i],x:120.9+r[i+1]/1e5,y:24.7+r[i+2]/1e5};}
    return {street:s,no:n,x:b.x,y:b.y,exact:b.no===n,near:b.no,far:Math.abs(b.no-n)>20};
  }
  function buildings(street,max=24){ // 這條路上有成交的房子，給只知道路名的人挑
    const G=new Map();
    for(const r of D){if(r.B)continue;const m=normAddr(r.a).match(ST);if(!m||!m[2]||!(m[1]===street||m[1].startsWith(street)))continue;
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
  function mid(street){const r=streets.get(street);if(!r)return null;const i=1+3*Math.floor((r.length-1)/6);return {street,no:r[i],near:r[i],x:120.9+r[i+1]/1e5,y:24.7+r[i+2]/1e5,exact:false,far:true};}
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
  // q: x,y,kc,pg(不含車位坪數),fl,tf,age,rm,npk,mez,com,lnd,ppe(車位總價)
  function estimate(q){
    const c=comps(q),near=cfg.geo.map(g=>{const b=nearest(g.p,q.x,q.y);return {k:g.k,label:g.n,name:Object.keys(g.p).length>1&&!g.anon?b.n:null,km:b.km}});
    const f={x:q.x,y:q.y,mon:cfg.mon,pg:q.pg,fl:q.fl,tf:q.tf,flr:q.fl&&q.tf?q.fl/q.tf:null,kc:q.kc,age:q.age,rm:q.rm||null,npk:q.npk,mez:q.mez?1:0,com:q.com?1:0,roof:q.roof?1:0,lp:q.kc===3?q.lnd:null,pre:0,...(cfg.nocu?.includes(q.kc)?{cu:null,cw:null,c1:null}:{cu:c.cu,cw:c.cw,c1:c.c1})};
    for(const g of near)f[g.k]=g.km;
    const v=cfg.fn.map(k=>f[k]);const m=run(.5,v),lo=run(.1,v),hi=run(.9,v),Q=cfg.q[q.kc===0?0:q.kc===3?2:1];
    const l=m-Math.max(m-lo,.04)-Q,h=m+Math.max(hi-m,.04)+Q,T=u=>Math.exp(u)*q.pg+q.ppe;
    return {mid:T(m),lo:T(l),hi:T(h),um:Math.exp(m),ul:Math.exp(l),uh:Math.exp(h),f,near,thin:c.cw==null||c.cw<-1,
      comps:c.list.filter(o=>!o.r.B).slice(0,5).map(o=>({...o.r,dk:o.dk,now:Math.exp(o.r.ty+cfg.tiq)}))};
  }
  return {locate,buildings,guess,mid,estimate,parking,run,D,cfg};
}
if(typeof module!=='undefined')module.exports={makeEngine,normAddr};
