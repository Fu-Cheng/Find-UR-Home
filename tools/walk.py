import json, pyarrow.parquet as pq, shapely, math, collections
from shapely.geometry import shape
bq=shape(json.load(open('/tmp/work/bq.json'))); reg=bq.buffer(0.004)
d=pq.read_table('/tmp/work/seg.parquet').to_pandas()
d=d[(d.subtype=='road')&(~d['class'].isin(['motorway','trunk','footway','steps','path','cycleway','track','bridleway']))]
K=math.cos(math.radians(25.01))
def L(a,b): return math.hypot((a[0]-b[0])*K*111320,(a[1]-b[1])*110574)
idx={};nodes=[];use=collections.Counter();lines=[]
def nid(p):
    k=(round(p[0],6),round(p[1],6))
    if k not in idx: idx[k]=len(nodes);nodes.append(k)
    return idx[k]
for g in d['geometry']:
    g=shapely.from_wkb(g)
    if not reg.intersects(g): continue
    g=g.intersection(reg)
    for ln in (g.geoms if hasattr(g,'geoms') else [g]):
        if ln.geom_type!='LineString' or len(ln.coords)<2: continue
        ids=[nid(p) for p in ln.coords]
        lines.append(ids)
        for i in ids: use[i]+=1
        use[ids[0]]+=1;use[ids[-1]]+=1
# keep junctions (used >=2) and endpoints; compress interior vertices
keep=set(i for i,c in use.items() if c>=2)
from shapely.geometry import LineString
E={}
def addE(a,b,l):
    if a==b: return
    k=(min(a,b),max(a,b))
    if k not in E or E[k]>l: E[k]=l
for ids in lines:
    st=0
    for j in range(1,len(ids)):
        if ids[j] in keep or j==len(ids)-1:
            piece=ids[st:j+1]
            if len(piece)>2:
                sl=LineString([nodes[i] for i in piece]).simplify(0.000012)
                pts=[nid(p) for p in sl.coords]
                pts[0]=piece[0];pts[-1]=piece[-1]
            else: pts=piece
            for q in range(1,len(pts)): addE(pts[q-1],pts[q],L(nodes[pts[q-1]],nodes[pts[q]]))
            st=j
used=sorted(set(x for k in E for x in k));re={o:n for n,o in enumerate(used)}
N=[[round(nodes[o][0],6),round(nodes[o][1],6)] for o in used]
Ed=[[re[a],re[b],round(l,1)] for (a,b),l in E.items()]
print(len(N),len(Ed))
# connected components: keep largest + others >20 nodes
adj=collections.defaultdict(list)
for a,b,l in Ed: adj[a].append(b);adj[b].append(a)
comp=[-1]*len(N);cs=[]
for s in range(len(N)):
    if comp[s]>=0: continue
    st=[s];comp[s]=len(cs);n=0
    while st:
        u=st.pop();n+=1
        for v in adj[u]:
            if comp[v]<0: comp[v]=comp[s];st.append(v)
    cs.append(n)
print(sorted(cs)[-5:],len(cs))
big=set(i for i,n in enumerate(cs) if n>=50)
keepN=[i for i in range(len(N)) if comp[i] in big];m={o:i for i,o in enumerate(keepN)}
N=[N[i] for i in keepN];Ed=[[m[a],m[b],l] for a,b,l in Ed if a in m and b in m];print('kept',len(N),len(Ed))
json.dump({'n':[c for xy in N for c in (round((xy[0]-121.4)*1e6),round((xy[1]-24.9)*1e6))],'e':[x for a,b,l in Ed for x in (a,b,round(l))]},open('/home/user/bqwalk3d/banqiao/map/data/walk.json','w'),separators=(',',':'))
