import json, pyarrow.parquet as pq, shapely, re, collections
from shapely.geometry import shape, Point
W='/tmp/work/'
bq=shape(json.load(open(W+'bq.json'))); bqb=bq.buffer(0.0015)
out=[]; seen=set()
def nm(n):
    return (n or {}).get('primary') if n is not None else None
def add(cat,name,g,area=0,extra=None):
    if g.is_empty or not bqb.intersects(g): return
    c=g.representative_point() if g.geom_type in('Polygon','MultiPolygon') else (g if g.geom_type=='Point' else g.interpolate(.5,normalized=True))
    if not (bq.buffer(0.0008) if extra else bq.buffer(0.0002)).contains(c) : return
    if re.search(r'樹林|新莊|土城|中和|永和|林口|泰山|梨山|臺北市|台北市|三重|萬華',name or ''): return
    key=(cat,name,round(c.x,3),round(c.y,3))
    if key in seen: return
    seen.add(key)
    o={'c':cat,'n':name or '','x':round(c.x,6),'y':round(c.y,6)}
    if area: o['a']=round(area)
    if extra: o.update(extra)
    out.append(o)
M2=lambda g: g.area*(111320*0.906)*110574
# land use polygons
lu=pq.read_table(W+'lu.parquet').to_pandas()
polys=collections.defaultdict(list)
for _,r in lu.iterrows():
    g=shapely.from_wkb(r['geometry']); n=nm(r['names']); s,k=r['subtype'],r['class']
    cat=None
    if s=='park' and k in('park','village_green','dog_park'): cat='park'
    elif s=='education' and k in('school','university','college'): cat='school'
    elif s=='cemetery': cat='cemetery'
    elif s=='developed' and k=='industrial': cat='industry'
    elif s=='medical' and k=='hospital': cat='hospital'
    if not cat or not bqb.intersects(g): continue
    a=M2(g)
    if cat=='park' and (a<1500 and not n): continue
    if cat=='industry' and a<3000: continue
    if cat in('school','hospital') and not n: continue
    gi=g.intersection(bqb).simplify(0.00003)
    if gi.is_empty: continue
    polys[cat].append({'n':n or '','g':shapely.geometry.mapping(gi),'a':round(a)})
    if cat in('park','school','hospital','cemetery') and (n or a>4000):
        add(cat,n or ('公園綠地' if cat=='park' else ''),g,a,{'poly':1})
# infrastructure
inf=pq.read_table(W+'infra.parquet').to_pandas()
lines=[]
for _,r in inf.iterrows():
    g=shapely.from_wkb(r['geometry']); n=nm(r['names']); s,k=r['subtype'],r['class']
    if k=='substation': add('substation',n or '變電所',g)
    elif k=='power_tower': add('tower','高壓電塔',g)
    elif k=='power_line' and bqb.intersects(g):
        lines.append({'n':n or '高壓線','g':shapely.geometry.mapping(g.intersection(bqb).simplify(0.00002))})
    elif k in('waste_disposal',) or (k=='recycling' and n and '場' in n): add('waste',n or '垃圾/回收場',g)
    elif k=='subway_station' or k=='railway_station': pass
# places
pl=pq.read_table(W+'places.parquet',columns=['names','basic_category','taxonomy','confidence','geometry']).to_pandas()
def pcat(b,t,n):
    if b in('elementary_school','middle_school','high_school','college_university','education') : return 'school' if re.search(r'(國小|國中|高中|高級中學|大學|國民小學|國民中學|中學|商職|工商|科技大學)$',n.split(' ')[0]) and not re.search(r'(補|班|隊|：|，|旁|議會|記者|社|佛學|美語|安親|（|巍巍)',n) else None
    if t=='library' or b=='library': return 'library' if re.search(r'圖書館|分館',n) and not re.search(r'國小|國中|大學|記憶庫|樂讀',n) else None
    if b=='hospital': return 'hospital' if re.search(r'(醫院|院區)$',n) and not re.search(r'動物|捷運|店',n) else None
    if t=='funeral_service' or b=='cemetery': return None if re.search(r'佛具|香舖|香鋪|香舗|佛具',n) else 'funeral'
    if b=='gas_station' or b=='fueling_station': return 'gas'
    if t in('night_market',): return 'market' if re.search(r'(市場|夜市|夜巿)$',n) else None
    if b=='market' or t in('farmers_market',): return 'market' if re.search(r'(市場|夜市|夜巿)$',n) else None
    if b in('superstore','warehouse_club_store','department_store','shopping_mall') or t in('grocery_store',):
        return 'shop' if re.search(r'^(全聯|家樂福|好市多|Costco|大潤發|愛買 |頂好|美廉社|大買家|板農活力超市|板橋大遠百$|大遠百|板橋遠東|FE21|Taiwan環球|新光三越)',n) and not re.search(r'@|專櫃|客服|mini',n) else None
    if b in('police_station',): return 'police' if re.search(r'派出所|分局|警察',n) else None
    if b=='fire_station': return 'fire' if '消防' in n else None
    if b in('sport_or_fitness_facility','gym','stadium_arena','swimming_pool') : return 'sport' if re.search(r'(運動中心|體育館|游泳池|體育場)$',n) and '：' not in n else None
    if b in('dance_club','adult_entertainment_venue') or t in('karaoke_venue',): return None if re.search(r'情趣|舞蹈|小吃',n) else 'night'
    if b in('religious_organization','buddhist_place_of_worship','place_of_worship') or t in('religious_organization',):
        return 'temple' if re.search(r'(宮|廟|壇|殿|堂|寺|祠|府)$',n) and not re.search(r'教會|基督|天主',n) else None
    if b in('train_station','public_transit_facility_or_service') and re.search(r'高鐵|臺鐵|台鐵|車站',n) and False: return 'train'
    if b=='recycling_center' or t=='recycling_center': return 'waste'
    if b=='parking' : return None
    if b=='senior_living_facility' or t=='retirement_home': return None
    return None
for _,r in pl.iterrows():
    n=nm(r['names']) or ''
    if not n: continue
    t=(r['taxonomy'] or {}).get('primary') if r['taxonomy'] is not None else None
    c=pcat(r['basic_category'],t,n)
    if not c: continue
    if (r['confidence'] or 0)<0.5 and c not in('temple','gas','funeral'): continue
    add(c,n,shapely.from_wkb(r['geometry']))
# dedupe same name nearby within category (e.g. polygon + point)
fin=[];byn=collections.defaultdict(list)
for o in out:
    nn=o['n'].split(' ')[0];nn=re.sub(r'^(新北市立|新北市板橋區|新北市|板橋區|縣立|市立|國立|天主教)','',nn);nn=nn.replace('國民小學','國小').replace('國民中學','國中').replace('高級中學','高中').replace('臺灣','台灣')
    if o['c'] in('shop','sport','hospital','police','library'): nn=nn[:4]
    k=(o['c'],nn)
    dup=False
    for p in byn[k]:
        if o['n'] and abs(p['x']-o['x'])<(0.012 if o['c']=='school' else 0.004) and abs(p['y']-o['y'])<0.004: dup=True;break
    if dup: continue
    byn[k].append(o); fin.append(o)
# MRT/train stations hardcoded
print(collections.Counter(o['c'] for o in fin))
json.dump({'pts':fin,'polys':polys,'lines':lines},open('/tmp/fac/fac.json','w'),ensure_ascii=False,separators=(',',':'))
for c in ['library','hospital','funeral','gas','substation','waste','market','shop','sport','train','night','police','cemetery']:
    print(c,[o['n'] for o in fin if o['c']==c][:40])
print('school',[o['n'] for o in fin if o['c']=='school'])
