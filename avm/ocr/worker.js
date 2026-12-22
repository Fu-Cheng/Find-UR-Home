// 在瀏覽器裡跑 PP-OCRv5（PaddleOCR，Apache-2.0）。圖片不會離開這台裝置。
importScripts('ort.wasm.min.js');
ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('./',self.location.href).href;
const SIZES={'det.ort':4896928,'rec.onnx':16559278,'dict.txt':74014},ALL=Object.values(SIZES).reduce((a,b)=>a+b);
let got=0,ready=null;
async function load(name){
  const url=new URL(name,self.location.href).href;let store=null;
  try{store=await caches.open('ppocrv5-1');const old=(await store.keys()).find(k=>k.url.endsWith('/ocr/'+name)),hit=old&&await store.match(old);if(hit){got+=SIZES[name];return new Uint8Array(await hit.arrayBuffer())}}catch{}
  const r=await fetch(url);if(!r.ok)throw Error('download '+name);
  const rd=r.body.getReader(),parts=[];let n=0;
  for(;;){const {done,value}=await rd.read();if(done)break;parts.push(value);n+=value.length;got+=value.length;postMessage({load:Math.min(1,got/ALL)})}
  const u=new Uint8Array(n);let o=0;for(const p of parts){u.set(p,o);o+=p.length}
  try{await store?.put(url,new Response(u.slice()))}catch{}
  return u;
}
const init=()=>ready??=(async()=>{
  const [d,r,t]=await Promise.all(['det.ort','rec.onnx','dict.txt'].map(load)),o={executionProviders:['wasm']};
  const det=await ort.InferenceSession.create(d,o),rec=await ort.InferenceSession.create(r,o);
  return {det,rec,chars:new TextDecoder().decode(t).replace(/\r/g,'').split('\n').map((c,i,a)=>i===a.length-1&&!c?' ':c)};
})().catch(e=>{ready=null;got=0;throw e});

function resize(im,x0,y0,w,h,W,H,put){ // 雙線性取樣，put(y,x,r,g,b)
  const {data,width,height}=im;
  for(let y=0;y<H;y++){const sy=Math.min(height-1,Math.max(0,y0+(y+.5)*h/H-.5)),a=Math.floor(sy),b=Math.min(height-1,a+1),fy=sy-a;
    for(let x=0;x<W;x++){const sx=Math.min(width-1,Math.max(0,x0+(x+.5)*w/W-.5)),c=Math.floor(sx),d=Math.min(width-1,c+1),fx=sx-c,v=[0,0,0];
      for(let k=0;k<3;k++){const p=data[(a*width+c)*4+k],q=data[(a*width+d)*4+k],r=data[(b*width+c)*4+k],s=data[(b*width+d)*4+k];v[k]=(p+(q-p)*fx)*(1-fy)+(r+(s-r)*fx)*fy}
      put(y,x,v[0],v[1],v[2])}}
}
async function detect(im,det){
  const k=Math.min(1,1600/Math.max(im.width,im.height)),W=Math.max(32,Math.round(im.width*k/32)*32),H=Math.max(32,Math.round(im.height*k/32)*32),N=W*H,t=new Float32Array(3*N);
  resize(im,0,0,im.width,im.height,W,H,(y,x,r,g,b)=>{const i=y*W+x;t[i]=(b/255-.485)/.229;t[N+i]=(g/255-.456)/.224;t[2*N+i]=(r/255-.406)/.225});
  const p=(await det.run({[det.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])}))[det.outputNames[0]].data;
  const seen=new Uint8Array(N),stack=new Int32Array(N),out=[],sx=im.width/W,sy=im.height/H;
  for(let i=0;i<N;i++){if(seen[i]||p[i]<.3)continue;
    let n=0,x0=W,x1=0,y0=H,y1=0,s=0,c=0;stack[n++]=i;seen[i]=1;
    while(n){const j=stack[--n],x=j%W,y=(j-x)/W;c++;s+=p[j];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
      if(x&&!seen[j-1]&&p[j-1]>=.3){seen[j-1]=1;stack[n++]=j-1}if(x<W-1&&!seen[j+1]&&p[j+1]>=.3){seen[j+1]=1;stack[n++]=j+1}
      if(y&&!seen[j-W]&&p[j-W]>=.3){seen[j-W]=1;stack[n++]=j-W}if(y<H-1&&!seen[j+W]&&p[j+W]>=.3){seen[j+W]=1;stack[n++]=j+W}}
    const w=x1-x0+1,h=y1-y0+1;if(c<12||s/c<.5||h<4)continue;
    const e=w*h*1.6/(2*(w+h));
    const X=Math.max(0,x0-e),Y=Math.max(0,y0-e),X1=Math.min(W,x1+1+e),Y1=Math.min(H,y1+1+e);
    out.push({x:X*sx,y:Y*sy,w:(X1-X)*sx,h:(Y1-Y)*sy});}
  return out.sort((a,b)=>a.y-b.y||a.x-b.x);
}
async function recog(im,b,{rec,chars}){
  const H=48,W=Math.max(48,Math.min(2400,Math.ceil(b.w/b.h*H))),N=W*H,t=new Float32Array(3*N);
  resize(im,b.x,b.y,b.w,b.h,W,H,(y,x,r,g,bl)=>{const i=y*W+x;t[i]=bl/127.5-1;t[N+i]=g/127.5-1;t[2*N+i]=r/127.5-1});
  const o=(await rec.run({[rec.inputNames[0]]:new ort.Tensor('float32',t,[1,3,H,W])}))[rec.outputNames[0]],[,T,C]=o.dims,d=o.data;
  let s='',last=0,sum=0,n=0;
  for(let i=0;i<T;i++){let m=0,v=-1;for(let c=0;c<C;c++){const q=d[i*C+c];if(q>v){v=q;m=c}}if(m&&m!==last){s+=chars[m]??'';sum+=v;n++}last=m}
  return {text:s.trim(),conf:n?sum/n:0};
}
onmessage=async({data:{images,warm}})=>{
  try{const m=await init();if(warm)return postMessage({warm:true});
    const items=[];let page=-1,top=[];
    for(let k=0;k<images.length;k++){const im=images[k];if(im.first){page++;top=[]}
      // 長截圖會切段：貼著切口的字可能只剩半個，丟掉；重疊的部分只留一次
      const B=(await detect(im,m.det)).filter(b=>(im.first||b.y>6)&&(im.last||b.y+b.h<im.height-6)).filter(b=>!top.some(t=>Math.abs(t.y-(b.y+im.top))<t.h*.5&&Math.abs(t.x-b.x)<t.h));
      for(let i=0;i<B.length;i++){const b=B[i];let r=await recog(im,b,m);
        if(r.conf<.93){const p=b.h*.12,b2={x:Math.max(0,b.x-p),y:Math.max(0,b.y-p),w:b.w+2*p,h:b.h+2*p},b3={x:b.x+p*.5,y:b.y+p*.6,w:b.w-p,h:b.h-p*1.2};for(const c of [b2,b3]){const q=await recog(im,c,m);if(q.conf>r.conf)r=q}}
        if(r.text&&r.conf>.5){const o={...b,y:b.y+im.top,page,W:im.width,...r};items.push(o);top.push(o)}if(i%4===0)postMessage({read:(k+i/B.length)/images.length})}}
    postMessage({items});
  }catch(e){postMessage({error:String(e?.message||e)})}
};
