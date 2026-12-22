import pyarrow.parquet as pq,shapely,json
from shapely.geometry import shape
bq=shape(json.load(open('/tmp/work/bq.json'))).buffer(0.003)
d=pq.read_table('/tmp/work/bld.parquet').to_pandas()
K={'residential':0,'house':0,'apartments':0,'detached':0,'commercial':1,'retail':1,'office':1,'hotel':1,'school':2,'university':2,'college':2,'kindergarten':2,'religious':3,'temple':3,'church':3,'civic':4,'public':4,'government':4,'hospital':4,'transportation':4,'train_station':4}
out=[]
for _,r in d.iterrows():
    g=shapely.from_wkb(r['geometry'])
    if not g.intersects(bq):continue
    g=g.simplify(0.000006)
    k=K.get(r['class'] or '',K.get(r['subtype'] or '',0))
    h=r['height'] if r['height']==r['height'] and r['height'] else (r['num_floors']*3.2 if r['num_floors']==r['num_floors'] and r['num_floors'] else 9)
    fl=max(1,min(40,round(h/3.2)))
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon' or p.area<2e-9: continue
        cs=list(p.exterior.coords)[:-1]
        q=[];px=None
        for x,y in cs:
            a=round((x-121.4)*1e6);b=round((y-24.9)*1e6)
            if px is None: q+= [a,b]
            else: q+=[a-px[0],b-px[1]]
            px=(a,b)
        out.append([k,fl]+q)
json.dump(out,open('/tmp/walk/bld.json','w'),separators=(',',':'))
print(len(out))
