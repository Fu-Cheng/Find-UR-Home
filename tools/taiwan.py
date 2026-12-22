# 首頁地圖：把 taiwan-atlas（內政部鄉鎮市區界線）轉成 home/counties.json 和 home/towns/<縣市代碼>.json
# 用法：npm pack taiwan-atlas@2021.9.20 解開後，python3 tools/taiwan.py package/towns-10t.json home
# 座標單位約 10 m；離島（連江、金門、澎湖）搬到台灣旁邊並縮放，烏坵另外移近金門。
import json, sys
from shapely.geometry import Polygon, MultiPolygon
from shapely.ops import polylabel
src, out = sys.argv[1:3]
d = json.load(open(src)); s, t = d['transform']['scale'], d['transform']['translate']
arcs = []
for a in d['arcs']:
    x = y = 0; r = []
    for p in a:
        x += p[0]; y += p[1]; r.append((x*s[0]+t[0], y*s[1]+t[1]))
    arcs.append(r)
C = .915
INSET = {'連江縣': (119.91, 26.38, 1.2, 500, 1100), '金門縣': (118.15, 24.6, 1.5, 500, 9200), '澎湖縣': (119.31, 23.78, .9, 900, 26000)}
def proj(p, county, town=None):
    lon, lat = p
    if town == '烏坵鄉': lon -= .9; lat -= .42
    if county in INSET:
        a, b, k, x, y = INSET[county]
        return round((lon-a)*C*1e4*k+x), round((b-lat)*1e4*k+y)
    return round((lon-119.6)*C*1e4), round((25.4-lat)*1e4)
def ring(idx, county, town):
    r = []
    for i in idx:
        q = arcs[i] if i >= 0 else arcs[~i][::-1]
        r += q[1:] if r else q
    o = []
    for p in r:
        p = proj(p, county, town)
        if not o or o[-1] != p: o.append(p)
    return o
def polys(g, county, town=None):
    P = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
    P = [[ring(r, county, town) for r in p] for p in P]
    return [[r for r in p if len(r) > 3] for p in P if len(p[0]) > 3]
def path(P):
    s = ''
    for p in P:
        for r in p:
            x, y = r[0]; s += f'M{x} {y}l'; q = []
            for a, b in r[1:-1]:
                q.append(f'{a-x} {b-y}'); x, y = a, b
            s += ' '.join(q).replace(' -', '-') + 'z'
    return s
def info(P):
    G = [Polygon(p[0], p[1:]).buffer(0) for p in P]
    G = [h for g in G for h in (g.geoms if isinstance(g, MultiPolygon) else [g])]
    c = polylabel(max(G, key=lambda g: g.area), 20)
    b = MultiPolygon(G).bounds
    return {'c': [round(c.x), round(c.y)], 'b': [round(v) for v in b]}
geo = d['objects']; towns = {}
for g in geo['towns']['geometries']:
    p = g['properties']; P = polys(g, p['COUNTYNAME'], p['TOWNNAME'])
    towns.setdefault(p['COUNTYNAME'], []).append({'n': p['TOWNNAME'], 'k': p['TOWNCODE'], **info(P), 'd': path(P)})
L = []
for g in geo['counties']['geometries']:
    n = g['properties']['COUNTYNAME']; T = sorted(towns[n], key=lambda x: x['k'])
    if n == '金門縣':  # 烏坵移近了，縣界直接用各鄉鎮拼
        P = [p for h in geo['towns']['geometries'] if h['properties']['COUNTYNAME'] == n for p in polys(h, n, h['properties']['TOWNNAME'])]
    else: P = polys(g, n)
    k = g['properties']['COUNTYCODE']
    L.append({'n': n, 'k': k, 't': len(T), **info(P), 'd': path(P)})
    json.dump(T, open(f'{out}/towns/{k}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
L.sort(key=lambda x: x['k'])
json.dump(L, open(out+'/counties.json', 'w'), ensure_ascii=False, separators=(',', ':'))
for c in L: print(c['n'], c['k'], c['t'], c['c'], c['b'])
