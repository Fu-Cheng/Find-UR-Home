#!/usr/bin/env python3
"""新建案頁的資料：python3 -I tools/newcase.py [暫存資料夾] → new/data/<區>.json

來源都是內政部不動產交易實價查詢服務網的公開下載（plvr.land.moi.gov.tw）：
  預售備查建案（每月 1 日更新）＋預售屋成交 B ＋買賣成交 A（每月 1、11、21 日更新）。
只用標準函式庫。下載過的檔案會留在暫存資料夾重複使用，要重抓就刪掉。
"""
import collections as C, concurrent.futures as F, csv, datetime as D, hashlib, io, json, math, os, re, statistics as S, sys, time, urllib.request, zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TMP = sys.argv[1] if len(sys.argv) > 1 else '/tmp/newcase'
URL = 'https://plvr.land.moi.gov.tw/'
# 地區都寫在 new/areas.json，加一筆就會一起更新，頁面也會多一個按鈕
AREAS = {k: (v['file'], v['city'], v['town']) for k, v in json.load(open(f'{ROOT}/new/areas.json')).items()}
TODAY = D.date.today()
# 登錄的案名和備查的案名寫法不同時的對照；'?' 是政府檔案裡缺掉的字
ALIAS = {'樂晴II': '樂晴2', '金洋微上': '微上', '豐采520': '豐采', '豐邑豐采520': '豐采', '金鋐微墨': '金鋐微墨透天社區', '恰恰好': '恰恰好透天社區', '帝景六號': '帝景6號'}
# 完工後的門牌自動對不到備查建案時的對照（門牌開頭 → 案名）
DOOR = {'大漢街6': '帝景2號', '大漢街5': '帝景2號'}
SHOW = {'新濠一?': '新濠一滙', '漢皇城?': '漢皇城双', '宏築天?': '宏築天藴'}
FW = str.maketrans('０１２３４５６７８９（）－／', '0123456789()-/')
CN = dict(zip('一二三四五六七八九', range(1, 10)))

def get(path):
    fn = os.path.join(TMP, re.sub(r'\W', '_', path))
    if not os.path.exists(fn):
        for i in range(4):
            try:
                with urllib.request.urlopen(URL + path, timeout=180) as r: data = r.read()
                break
            except OSError as e:
                if i == 3: raise SystemExit(f'下載失敗：{path}：{e}')
                time.sleep(15 * 2 ** i)
        with open(fn + '.part', 'wb') as f: f.write(data)
        os.replace(fn + '.part', fn)
    return open(fn, 'rb').read()

def rows(b):
    # 檔案不用引號跳脫，備註裡有落單的引號，所以關掉引號處理
    return [r for r in list(csv.reader(io.StringIO(b.decode('utf-8-sig'), newline=''), quoting=csv.QUOTE_NONE))[2:] if len(r) > 5]

def day(s):
    m = re.match(r'^(\d{3})(\d\d)(\d\d)$', s or '')
    try: return D.date(int(m[1]) + 1911, int(m[2]), int(m[3])).isoformat() if m else None
    except ValueError: return None

def ago(months):
    y, m = divmod(TODAY.year * 12 + TODAY.month - 1 - months, 12); return f'{y}-{m + 1:02d}-{min(TODAY.day, 28):02d}'

def key(s): return re.sub(r'[\s?？。．.‧·、\-_＿()~!！,，]|案$', '', (s or '').translate(FW).replace('臺', '台')).upper()

def num(s):
    s = re.split('[，,、]', (s or '').replace('層', ''))[0]
    if s.isdigit(): return int(s)
    m = re.match(r'^([一二三四五六七八九]?)(十?)([一二三四五六七八九]?)$', s)
    return ((CN.get(m[1], 1) * 10 if m[2] else CN.get(m[1], 0)) + CN.get(m[3], 0) or None) if m else None

def flo(s):
    try: return float(s or 0)
    except ValueError: return 0.

def download():
    os.makedirs(TMP, exist_ok=True)
    page = urllib.request.urlopen(urllib.request.Request(URL + 'DownloadHistory_ajax_list', data=b'', method='POST'), timeout=60).read().decode('utf-8')
    issues = sorted(set(re.findall(r"downloadLast\('(\d{8})'\)", page)))
    seasons = [s for s in sorted(set(re.findall(r"m\.set\('(\d{3}S\d)'", page))) if s >= '109S1']
    if not issues or len(seasons) < 20: raise SystemExit('下載頁的格式變了，請檢查 DownloadHistory_ajax_list')
    # 還沒出版的季別會拿到空檔或網頁，讀取時略過
    jobs = [f'DownloadSeason?season={s}&fileName={L}_lvr_land_{k}.csv' for s in seasons for L, *_ in AREAS.values() for k in 'AB' if k == 'B' or s >= '112S1']
    zips = [f'DownloadHistory?type=history&fileName={i}' for i in issues] + ['Download?type=zip&fileName=lvr_landcsv.zip']
    with F.ThreadPoolExecutor(6) as p:
        season = dict(zip(jobs, p.map(get, jobs))); packs = [zipfile.ZipFile(io.BytesIO(b)) for b in p.map(get, zips)]
    # 少了任何一季，已簽約戶數就會變少，只容許最新一季還沒出版，和登錄還很少的早期沒有檔案
    lost = [j for j, b in season.items() if '鄉鎮市區'.encode() not in b[:40] and '110S3' <= j[22:27] < seasons[-1]]
    if lost: raise SystemExit(f'有 {len(lost)} 個季檔不是正常資料：{lost[:3]}')
    case = zipfile.ZipFile(io.BytesIO(get('Download?type=zip&PayType=saleremark&fileName=lvr_buildcasecsv.zip')))
    def deals(L, k, town):
        out = {}
        src = [b for j, b in season.items() if f'fileName={L}_lvr_land_{k}.' in j and '鄉鎮市區'.encode() in b[:40]]
        for z in packs:
            n = f'{L.lower()}_lvr_land_{k.lower()}.csv'
            if n in z.namelist(): src.append(z.read(n))
        for b in src:
            for r in rows(b):
                if r[0] == town and len(r) > 27: out[r[27]] = r      # 新的檔案蓋掉舊的，解約狀態以最新為準
        return list(out.values())
    return case, deals

def parse(r):
    """一筆成交 → 日期、總價（萬）、扣車位坪數、扣車位單價"""
    t, ba, pa, pp = flo(r[21]) / 1e4, flo(r[15]) / 3.30579, flo(r[24]) / 3.30579, flo(r[25]) / 1e4
    car = int((re.search(r'車位(\d+)', r[8]) or [0, 0])[1])
    ok = ba - pa > 5 and (not car or (pa and pp))
    return dict(d=day(r[7]), t=t, ba=ba, pg=ba - pa, pp=pp, car=car, room=int(flo(r[16])), fl=num(r[9]), tf=num(r[10]), u=(t - pp) / (ba - pa) if ok else None,
                n=int((re.search(r'建物(\d+)', r[8]) or [0, 1])[1]), kind=r[11].split('(')[0], odd=bool(re.search('親友|員工|特殊關係|地主', r[26])))

def spread(v): v = sorted(v); return [v[int(.1 * (len(v) - 1))], v[round(.9 * (len(v) - 1))]]

def summary(L):
    """住宅的價格摘要：近一年有 3 筆就只看近一年，不然看全部"""
    H = [x for x in L if x['kind'] in ('住宅大樓', '華廈', '公寓', '套房', '透天厝') and not x['odd'] and x['n'] == 1 and x['d']]
    H.sort(key=lambda x: x['d'], reverse=True)
    R = [x for x in H if x['d'] >= ago(12)]; R = R if len(R) >= 3 else H
    U = [x['u'] for x in R if x['u']]; o = {}
    if U: o.update(u=round(S.median(U), 1), ur=[round(v, 1) for v in spread(U)])
    if R: o.update(t=[round(v) for v in spread([x['t'] for x in R])], a=[round(v, 1) for v in spread([x['ba'] for x in R])], since=min(x['d'] for x in R)[:7], to=max(x['d'] for x in R)[:7], n=len(R))
    P = [x['pp'] for x in R if x['car'] == 1 and x['pp'] > 0]
    if P: o['p'] = round(S.median(P))
    rm = C.Counter(x['room'] for x in H if x['room']); o['rooms'] = sorted(k for k, v in rm.items() if v >= max(2, .04 * len(H)))
    o['last'] = [[x['d'], x['fl'], x['room'], round(x['ba'], 1), round(x['t']), round(x['u'], 1) if x['u'] else None, x['car']] for x in H[:6]]
    return o

def clean(s, city, town): return re.sub(rf"^({city.replace('臺', '台')})?({town})?", '', s.replace('臺', '台').translate(FW)).strip()

def han(n): t, o = divmod(int(n), 10); d = '零一二三四五六七八九'; return ('' if t < 2 else d[t]) + ('十' if t else '') + (d[o] if o or not t else '')

class Geo:
    """用 <區>/data/addr.json 的門牌把「某路 12 號旁」「甲路與乙街口」換成座標"""
    def __init__(self, fn):
        self.st = {}
        for r in (json.load(open(fn)) if os.path.exists(fn) else []):
            self.st[r[0].replace('臺', '台')] = [(r[i], 120.9 + r[i + 1] / 1e5, 24.7 + r[i + 2] / 1e5) for i in range(1, len(r) - 2, 3)]
        self.names = sorted((k for k, v in self.st.items() if v), key=len, reverse=True)
    @staticmethod
    def dist(a, b): return math.hypot((a[0] - b[0]) * 100900, (a[1] - b[1]) * 110800)
    def parts(self, s):
        """字串裡的（路名, 後面的號或巷, 是不是門牌）"""
        s = re.sub(r'(\d{1,2})(?=段|[路街])', lambda m: han(m[1]), re.sub(r'\s', '', s.translate(FW))); out = []
        while s:
            k = next((k for k in self.names if k in s), None)
            if not k: break
            i = s.index(k); m = re.match(r'(\d+)(?:[之-]\d+)?(號|巷|弄|、)', s[i + len(k):])
            out.append((k, int(m[1]) if m else None, bool(m) and m[2] in '號、')); s = s[:i] + '|' + s[i + len(k):]
        return out
    def at(self, k, n, tol):
        v = min(self.st[k], key=lambda p: (abs(p[0] - n), (p[0] - n) % 2)); return v[1:] if abs(v[0] - n) <= tol else None
    def cross(self, a, b, far=80):
        d, p, q = min((self.dist(p[1:], q[1:]), p, q) for p in self.st[a] for q in self.st[b]); return ((p[1] + q[1]) / 2, (p[2] + q[2]) / 2) if d <= far else None
    def find(self, door, filed, dealt):
        """→ (經度, 緯度, 是否大概位置)；只知道很長的一條路時回傳 None，標了反而誤導"""
        F, B = self.parts(filed), self.parts(dealt)
        near = lambda p: not F or min(self.dist(p, q[1:]) for q in self.st[F[0][0]]) < 300      # 和備查的路名差太遠就不採用
        base = lambda k: re.sub(r'\d+巷.*', '', k)
        for P in (self.parts(door), F, B):
            for k, n, no in P:
                if n and no and (p := self.at(k, n, 20)) and near(p): return *p, 0
            R = [k for k, *_ in P]
            for i, a in enumerate(R):
                for b in R[i + 1:]:
                    if base(a) != base(b) and (p := self.cross(a, b)) and near(p): return *p, 0
        for P in (F, B):
            for k, n, no in P:
                if n and not no and (p := self.at(k, n, 12)) and near(p): return *p, 1            # 「某路 287 巷」：巷口大約在 287 號
        for a, *_ in F:
            for b, *_ in B:
                if base(a) != base(b) and (p := self.cross(a, b)): return *p, 1
        for P in (F, B):
            for k, *_ in P:
                V = self.st[k]; x, y = (S.median(v[i] for v in V) for i in (1, 2)); p = min(V, key=lambda v: self.dist(v[1:], (x, y)))[1:]
                if S.quantiles([self.dist(v[1:], p) for v in V] * 2, n=10)[-1] <= 450 and near(p): return *p, 1
        return None

def title(s): s = s.strip(); return SHOW.get(s, s.replace('?', '□'))

def company(s): return re.sub(r'\s*(法定)?代表人.*|\s*[(（]?負責人.*|[(（]\s*$|\s*等\d+人$', '', s.replace('代表人:', '代表人')).strip(' ，,(（').replace('?', '□')

def period(s):
    """銷售期間 → 誰在賣、最早開賣日"""
    own, _, ag = s.partition('代銷:'); own = own.replace('自售:', '')
    who = [n for n, v in (('建商自售', own), ('代銷', ag)) if v.strip(' ;') and not v.startswith('無')]
    return who, min((d for d in map(day, re.findall(r'\b1[01]\d{5}\b', s)) if d), default=None)

def whole(R):
    """備查檔有幾列在欄位中間換行，變成兩列，這裡接回一列"""
    out = []
    for r in R:
        if out and len(out[-1]) < 14: a = out[-1]; out[-1] = a[:-1] + [a[-1] + r[0]] + r[1:]
        else: out.append(r)
    return [r + [''] * (15 - len(r)) for r in out]

def build(area, case, deals):
    L, city, town = AREAS[area]
    A = [r for r in deals(L, 'A', town) if r[1].startswith('房地')]
    B = [r for r in deals(L, 'B', town) if r[1].startswith(('房地', '建物'))]
    G = C.defaultdict(list)
    for r in B:
        k = key(r[28]); G[key(ALIAS.get(k, k))].append(r)
    out, used = [], set()
    def sold(k):
        ok, gone = {}, 0
        for r in sorted(G.get(k, []), key=lambda r: r[7]):
            if '解約' in ','.join(r[30:]): gone += 1; continue
            ok[(r[29], r[9]) if r[29].strip() else r[27]] = r         # 同一戶重複登錄只算最新一筆
        return [parse(r) for r in ok.values()], gone
    for r in whole(rows(case.read(f'{L.lower()}_lvr_buildcase.csv'))):
        if r[0] != town or not re.search('住|集合', r[6] + r[5]): continue
        if re.search('廠房|工業用', r[6]) or ('工廠' in r[6] and '住宅' not in r[6]): continue
        k = key(r[1]); used.add(k); X, gone = sold(k); who, start = period(r[9]); ds = [x['d'] for x in X if x['d']]
        hh = int(re.sub(r'\D', '', r[4]) or 0); n = sum(x['n'] for x in X)
        o = dict(name=title(r[1]), at=clean(r[2], city, town), by=company(r[3]), hh=hh, sold=min(n, hh) if hh else n, gone=gone, who=who,
                 open=day(r[8]) or max(filter(None, (start, day(r[11]))), default=None), filed=day(r[8]), done=day(r[13]), permit=day(r[11]), l=max(ds, default=None), f=min(ds, default=None), n6=sum(x['n'] for x in X if x['d'] and x['d'] >= ago(7)))
        tf = [x['tf'] for x in X if x['tf']]
        if tf: o['tf'] = max(tf)
        kinds = C.Counter(x['kind'] for x in X); o['house'] = int(kinds['透天厝'] > len(X) / 2)
        o.update(summary(X)); out.append(o)
    # 2021 年 7 月以前開賣、沒有備查資料，但今年還有預售簽約的
    for k in G:
        if k in used: continue
        X, gone = sold(k); ds = [x['d'] for x in X if x['d']]
        if not ds or max(ds) < ago(12) or sum(x['kind'] in ('住宅大樓', '華廈', '透天厝') for x in X) < len(X) / 2: continue
        r = max(G[k], key=lambda r: r[7])
        o = dict(name=title(r[28]), at=clean(r[2], city, town), by='', hh=0, sold=sum(x['n'] for x in X), gone=gone, who=[], open=min(ds), filed=None, done=None, permit=None, l=max(ds), f=min(ds), n6=sum(x['n'] for x in X if x['d'] and x['d'] >= ago(7)), house=0)
        o.update(summary(X)); out.append(o)
    # 新成屋：完工後才第一次出現成交的戶（這一戶沒有更早的紀錄），同社區近一年有 3 戶以上才算還在賣
    data = f'{ROOT}/{area}/data/'
    load = lambda f, empty: json.load(open(data + f)) if os.path.exists(data + f) else empty      # 還沒有估價頁的區就沒有這兩個檔
    comm = {d: i for i, g in enumerate(load('comm.json', [])) for d in g}
    names = {d: n for n, g in load('name.json', {}).items() for d in g}
    unit = C.defaultdict(list)
    for r in A:
        done, d, addr = day(r[14]), day(r[7]), clean(r[2], city, town).replace(' ', '')
        m = re.match(r'(.+?(?:路|街|大道)(?:[一二三四五六七八九十]+段)?.*?)(\d+(?:[之-]\d+)?)號', addr)
        if m and done and d and r[11].split('(')[0] in ('住宅大樓', '華廈'): unit[addr].append((d, done, m[1] + m[2].replace('-', '之'), m[1], parse(r)))
    N = C.defaultdict(list)
    for v in unit.values():
        d, done, door, road, x = min(v, key=lambda y: y[0])
        if done >= ago(24) and d >= done and not x['odd']: N[comm.get(door, (done, re.sub(r'\d+.*', '', road)))].append((d, done, door, x))
    for g in sorted(N.values(), key=len, reverse=True):
        near = [y for y in g if y[0] >= ago(12)]
        nm = C.Counter(names[y[2]] for y in g if y[2] in names).most_common(1)
        q = summary([y[3] for y in g]); after = dict(after=len(near), done=min(y[1] for y in g))
        o = next((o for o in out if nm and key(o['name']) == key(nm[0][0])), None)
        if not o and not nm:
            hit = [o for o in out if DOOR.get(re.match(r'\D*\d?', g[0][2])[0]) == o['name']]
            if not hit:      # 同一條路或巷，而且完工後 150 天內辦第一次登記
                lim = (D.date.fromisoformat(after['done']) + D.timedelta(150)).isoformat()
                way = lambda s: set(re.findall(r'[一-龥]{1,3}?[一二三四五六七八九十]*(?:路|街|巷)(?:[一二三四五六七八九十]段)?', re.sub(r'[與及、和]', ' ', s)))
                hit = [o for o in out if o['done'] and after['done'] <= o['done'] <= lim and way(o['at']) & way(g[0][2])]
            if len(hit) == 1: o = hit[0]
        if o:
            o.setdefault('door', C.Counter(y[2] for y in g).most_common(1)[0][0] + '號')
            if len(near) >= 3 and not o.get('after'): o.update(q)
            o.update(after=o.get('after', 0) + len(near), done=o['done'] or after['done'], l=max(o['l'] or '', max(y[0] for y in g)))
        elif len(near) >= 3:
            at = C.Counter(y[2] for y in g).most_common(1)[0][0]
            out.append(dict(name=nm[0][0] if nm else '', at=at + '號', by='', hh=0, sold=0, gone=0, who=[], open=after['done'], filed=None, permit=None, f=None, n6=0, house=0, l=max(y[0] for y in g), tf=max((y[3]['tf'] or 0) for y in g), **after, **q))
    geo = Geo(data + 'addr.json'); doors = {n: g for n, g in load('name.json', {}).items()}; bykey = {key(n): g for n, g in doors.items()}
    seen = C.Counter()
    for o in out:
        k = key(o['name']) if o['name'] else o['at']; seen[k] += 1
        o['id'] = hashlib.sha1(f"{area}|{k}|{seen[k] if seen[k] > 1 else ''}".encode()).hexdigest()[:8]
        dealt = C.Counter(clean(r[2], city, town) for r in G.get(key(o['name']), []) if o['name']).most_common(1)
        door = o.pop('door', '') or (bykey.get(key(o['name'])) or [''])[0] + '號'
        p = geo.find(door, o['at'], dealt[0][0] if dealt else '')
        if p: o.update(x=round(p[0], 5), y=round(p[1], 5), rough=p[2])
    for o in out:
        left = o['hh'] - o['sold']; full = o['hh'] and left <= max(1, .03 * o['hh'])
        if o['done']: s = 'done' if o.get('after', 0) >= 3 or (o['done'] >= ago(12) and not full) else ''
        elif full: s = ''
        elif o['open'] and o['open'] >= ago(12): s = 'new'
        elif o['n6']: s = 'pre'
        else: s = 'slow' if o['hh'] else ''
        o['s'] = s
    return [o for o in out if o['s']], A, B

def check(old, new):
    """和上一版比，回傳不對勁的地方"""
    if not new['list'] or not new['deals']: return ['沒有資料']
    if not old: return []
    e = [f'{n}從 {old[k]} 倒退到 {new[k]}' for k, n in (('filed', '備查日期'), ('deals', '簽約日期')) if new[k] < old[k]]
    if len(new['list']) < .7 * len(old['list']): e.append(f"建案從 {len(old['list'])} 掉到 {len(new['list'])}")
    was = {(o['name'], o['at']): o['sold'] for o in old['list']}
    both = [(was[k], o['sold']) for o in new['list'] if (k := (o['name'], o['at'])) in was]
    if sum(b for _, b in both) < .95 * sum(a for a, _ in both): e.append('同一批建案的已簽約戶數變少')
    if len(both) < .6 * len(old['list']): e.append('和上一版重複的建案太少')
    return e

if __name__ == '__main__':
    case, deals = download()
    made = max(i.date_time for i in case.infolist())
    todo, bad = {}, []
    for a in AREAS:
        out, A, B = build(a, case, deals)
        new = dict(filed=f'{made[0]}-{made[1]:02d}-{made[2]:02d}', deals=max((d for d in (day(r[7]) for r in B) if d), default=''), list=out)
        fn = f'{ROOT}/new/data/{a}.json'; old = json.load(open(fn)) if os.path.exists(fn) else None
        bad += [f'{a}：{e}' for e in check(old, new)]; todo[fn] = new
        print(a, new['filed'], new['deals'], dict(C.Counter(o['s'] for o in out)))
    # 任何一區不對就全部不寫，頁面繼續用舊資料
    if bad: raise SystemExit('資料不對，保留舊的。' + '；'.join(bad))
    for fn, new in todo.items():
        with open(fn, 'w') as f: json.dump(new, f, ensure_ascii=False, separators=(',', ':'))
