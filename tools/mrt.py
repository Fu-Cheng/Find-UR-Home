# Banqiao MRT line shapes for the map (banqiao/map/data/mrt.json).
# 1) Overture rail segments near Banqiao (pyarrow, anonymous S3), 2) node the subway tracks,
# 3) shortest track path through each line's stations. Needs pyarrow, shapely, networkx.
import json, pyarrow.dataset as ds, pyarrow.fs as fs, pyarrow.compute as pc, networkx as nx
from shapely import wkb
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
R='overturemaps-us-west-2/release/2026-12-16.0/theme=transportation/type=segment/'
d=ds.dataset(R,filesystem=fs.S3FileSystem(anonymous=True,region='us-west-2'),format='parquet')
f=(pc.field('bbox','xmin')<121.50)&(pc.field('bbox','xmax')>121.40)&(pc.field('bbox','ymin')<25.05)&(pc.field('bbox','ymax')>24.96)&(pc.field('subtype')=='rail')
lines=[]
for r in d.to_table(columns=['class','names','geometry'],filter=f).to_pylist():
  if r['class']!='subway' or '袋狀' in ((r['names'] or {}).get('primary') or ''): continue
  g=wkb.loads(r['geometry']); lines+=list(getattr(g,'geoms',[g]))
G=nx.Graph()
for ln in unary_union(lines).geoms:
  c=list(ln.coords)
  for a,b in zip(c,c[1:]): G.add_edge(a,b,w=Point(a).distance(Point(b)))
N=list(G.nodes)
snap=lambda la,lo:min(N,key=lambda n:(n[0]-lo)**2+(n[1]-la)**2)
ST={'Y':[(25.0035,121.4925),(25.008178,121.484274),(25.014475,121.472369),(25.015542,121.464619),(25.026152,121.466694),(25.0397,121.4617)],
    'BL':[(24.985318,121.448786),(24.998261,121.452532),(25.00877,121.459281),(25.0145,121.462993),(25.023461,121.468308),(25.030424,121.472777),(25.034,121.4880)]}
out={}
for k,st in ST.items():
  pts=[]
  for (a1,o1),(a2,o2) in zip(st,st[1:]):
    p=nx.shortest_path(G,snap(a1,o1),snap(a2,o2),weight='w'); pts+=p if not pts else p[1:]
  # snapping a station to the opposite-direction track makes short out-and-back spikes: cut any loop that
  # comes back within ~25 m of a point it passed in the last 400 m
  clean=[]
  for q in pts:
    for j in range(len(clean)-1,-1,-1):
      if Point(clean[j]).distance(Point(q))*111000<25 and LineString(clean[j:]+[q]).length*111000>30: clean=clean[:j];break
      if LineString(clean[j:]+[q]).length*111000>400: break
    clean.append(q)
  out[k]=[[round(x,5),round(y,5)] for x,y in LineString(clean).simplify(0.00002).coords]
import math
for k,v in out.items(): # north hook: drop end points that turn back sharply
  while len(v)>2:
    u=(v[-2][0]-v[-3][0],v[-2][1]-v[-3][1]);w=(v[-1][0]-v[-2][0],v[-1][1]-v[-2][1])
    if (u[0]*w[0]+u[1]*w[1])/((math.hypot(*u)*math.hypot(*w)) or 1)<0.5: v.pop()
    else: break
json.dump(out,open('banqiao/map/data/mrt.json','w'))
