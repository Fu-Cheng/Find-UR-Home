// 給線上房仲用的查房價工具（MCP，stdio）。只讀這個 repo 裡的公開成交資料，不能讀寫別的檔案，也不連網路。
'use strict';
const fs = require('fs'), path = require('path'), rl = require('readline');
const { makeEngine } = require('../avm/engine.js');
const ROOT = path.resolve(__dirname, '..');
const AREAS = { banqiao: '板橋區', zhubei: '竹北市', wanhua: '萬華區', daan: '大安區', shilin: '士林區', zhongzheng: '中正區', zhongshan: '中山區' };
const KIND = ['電梯大樓', '華廈', '公寓', '透天厝'], cache = {};
const read = (a, f) => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, a, 'data', f + '.json'), 'utf8')) } catch (e) { if (e.code === 'ENOENT') return null; throw e } };
function engine(a) {
  if (!Object.hasOwn(AREAS, a)) throw Error('area 只能是 ' + Object.keys(AREAS).join('、'));
  if (cache[a]) return cache[a];
  const E = makeEngine({ cfg: read(a, 'cfg'), deals: read(a, 'deals'), trees: read(a, 'trees'), addr: read(a, 'addr') }), h = read(a, 'hist'), c = read(a, 'comm'), n = read(a, 'name');
  if (h) E.setHist(h); if (c) E.setComm(c); if (n) E.setNames(n); return cache[a] = E;
}
const num = (v, k, lo, hi, need) => { if (v == null) { if (need) throw Error('缺少 ' + k); return null } if (typeof v !== 'number' || !(v >= lo && v <= hi)) throw Error(`${k} 要在 ${lo} 到 ${hi} 之間`); return v };
const str = (v, k, need) => { if (v == null || v === '') { if (need) throw Error('缺少 ' + k); return null } if (typeof v !== 'string' || v.length > 80) throw Error(k + ' 格式不對'); return v };
function place(E, address) {
  let l = E.locate(address); if (!l) throw Error('看不懂這個地址');
  if (l.missing) throw Error(`找不到「${l.street}」${l.hint.length ? '，相近的有 ' + l.hint.join('、') : ''}`);
  return l.no == null ? { ...E.mid(l.street), rough: true, noDoor: true } : { ...l, rough: !l.exact };
}
const TOOLS = {
  estimate: {
    description: '用估價模型算合理總價（萬）。想知道換樓層、坪數、屋齡或車位會差多少時用。坪數是含車位的權狀坪數。',
    props: { area: ['string', '區的代號'], address: ['string', '路名加門牌，例如 板城路828號。物件資料裡有門牌就一定要帶上，只給路名會估得很不準'], kind: ['integer', '0 電梯大樓、1 華廈、2 公寓、3 透天厝'], ping: ['number', '權狀總坪數，含車位'], age: ['number', '屋齡（年）'], floor: ['integer', '所在樓層，透天不用'], floors: ['integer', '總樓層'], rooms: ['integer', '幾房'], parking: ['integer', '車位數'], parking_ping: ['number', '車位共幾坪'], parking_price: ['number', '車位總價（萬），不知道就不填'], land_ping: ['number', '透天的土地坪數'] },
    need: ['area', 'address', 'kind', 'ping', 'age', 'floors'],
    run(a) {
      const E = engine(a.area), L = place(E, str(a.address, 'address', 1)), kc = num(a.kind, 'kind', 0, 3, 1), ping = num(a.ping, 'ping', 6, 260, 1), age = num(a.age, 'age', 0, 70, 1), tf = num(a.floors, 'floors', 1, 60, 1), flat = kc !== 3, fl = num(a.floor, 'floor', 1, tf, flat), npk = num(a.parking, 'parking', 0, 6) || 0;
      const pa = flat && npk ? num(a.parking_ping, 'parking_ping', 0, 80) ?? 9.5 * npk : 0, pp = flat && npk ? num(a.parking_price, 'parking_price', 0, 3000) ?? E.parking(L.x, L.y, age, 0) * npk : 0, pg = ping - pa;
      if (pg < 6) throw Error('扣掉車位後不到 6 坪');
      const door = L.street + L.no, H = L.rough || !flat ? [] : E.history(door, { kc, fl, area: ping, npk, pa }), one = H.length === 1 ? H[0] : null; // 和估價頁一樣：確定是同一戶時，前次成交占一半權重
      const r = E.estimate({ x: L.x, y: L.y, kc, pg, fl: flat ? fl : null, tf, age, rm: num(a.rooms, 'rooms', 0, 12), npk, pre: false, lnd: num(a.land_ping, 'land_ping', 1, 200, !flat), ppe: pp, prior: one ? E.recent(door, one.deals[0], { kc, fl }) : null });
      return { 合理總價萬: Math.round(r.mid), 範圍萬: [Math.round(r.lo), Math.round(r.hi)], 單價萬每坪_不含車位: +r.um.toFixed(1), 含車位價萬: Math.round(pp), 位置是概略的: !!L.rough, ...(L.noDoor ? { 注意: '沒有門牌，只用路段中間的位置估，可能差好幾百萬，不能拿來議價。知道門牌就補上再查一次。' } : L.far ? { 注意: `找不到這個門牌，用 ${L.near} 號的位置估，距離較遠，只是粗估，不能拿來議價。請確認門牌。` } : {}), 相似成交很少: !!r.thin };
    }
  },
  search_deals: {
    description: '查近 30 個月的實價登錄成交。可以用地址附近的距離，或用路名查，再用型態、樓層、坪數篩選。總價含車位，坪數和單價不含車位。',
    props: { area: ['string', '區的代號'], near: ['string', '以這個地址為中心'], within_m: ['integer', '半徑公尺，預設 400，最多 1500'], road: ['string', '只看這條路（例如 板城路）'], kind: ['integer', '0 電梯大樓、1 華廈、2 公寓、3 透天厝'], min_ping: ['number', '不含車位最少幾坪'], max_ping: ['number', '不含車位最多幾坪'], min_floor: ['integer', '最低樓層'], max_floor: ['integer', '最高樓層'], since: ['string', '從哪一天起，YYYY-MM-DD'], limit: ['integer', '最多幾筆，預設 15，最多 30'] },
    need: ['area'],
    run(a) {
      const E = engine(a.area), road = str(a.road, 'road'), near = str(a.near, 'near'); if (!road && !near) throw Error('near 和 road 至少給一個');
      const L = near ? place(E, near) : null, R = (num(a.within_m, 'within_m', 10, 1500) ?? 400) / 1000, kc = num(a.kind, 'kind', 0, 3), p0 = num(a.min_ping, 'min_ping', 0, 500) ?? 0, p1 = num(a.max_ping, 'max_ping', 0, 500) ?? 999, f0 = num(a.min_floor, 'min_floor', 0, 60), f1 = num(a.max_floor, 'max_floor', 0, 60), since = str(a.since, 'since') || '', n = num(a.limit, 'limit', 1, 30) ?? 15;
      const hit = E.D.filter(r => !r.B && (!road || r.a.includes(road)) && (kc == null || r.kc === kc) && r.pg >= p0 && r.pg <= p1 && (f0 == null || r.fl >= f0) && (f1 == null || (r.fl != null && r.fl <= f1)) && r.d >= since).map(r => ({ r, km: L ? Math.hypot((r.x - L.x) * E.cfg.kx, (r.y - L.y) * E.cfg.ky) : null })).filter(o => !L || o.km <= R).sort((x, y) => x.r.d < y.r.d ? 1 : -1);
      const u = hit.map(o => o.r.u).filter(Boolean).sort((x, y) => x - y);
      return { 共幾筆: hit.length, 單價中位數萬每坪: u.length ? +u[u.length >> 1].toFixed(1) : null, 最新的: hit.slice(0, n).map(({ r, km }) => ({ 地址: r.a, 日期: r.d, 總價萬: r.t, 坪數_不含車位: r.pg, 車位: r.npk, 樓層: `${r.fl ?? '?'}/${r.tf ?? '?'}`, 型態: KIND[r.kc], 成交時屋齡: r.age, 單價萬每坪: r.u, ...(r.pre ? { 預售簽約: true } : {}), ...(km == null ? {} : { 直線公尺: Math.round(km * 100) * 10 }) })) };
    }
  }
};
const list = Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, annotations: { readOnlyHint: true }, inputSchema: { type: 'object', properties: Object.fromEntries(Object.entries(t.props).map(([k, [type, description]]) => [k, { type, description, ...(k === 'area' ? { enum: Object.keys(AREAS) } : {}) }])), required: t.need, additionalProperties: false } }));
function call(name, a) { if (!Object.hasOwn(TOOLS, name)) throw Error('沒有這個工具'); return TOOLS[name].run(a || {}) }
function handle(m) {
  if (m.method === 'initialize') return { protocolVersion: m.params?.protocolVersion || '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'house', version: '1' } };
  if (m.method === 'ping') return {};
  if (m.method === 'tools/list') return { tools: list };
  if (m.method === 'tools/call') { try { return { content: [{ type: 'text', text: JSON.stringify(call(m.params.name, m.params.arguments)) }] } } catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] } } }
  const e = Error('Method not found'); e.code = -32601; throw e;
}
module.exports = { call, AREAS };
if (require.main === module) rl.createInterface({ input: process.stdin }).on('line', s => {
  let m; try { m = JSON.parse(s) } catch { return } if (m.id == null) return;
  let out; try { out = { result: handle(m) } } catch (e) { out = { error: { code: e.code || -32603, message: e.message } } }
  process.stdout.write(JSON.stringify({ jsonrpc: '2.0', id: m.id, ...out }) + '\n');
});
