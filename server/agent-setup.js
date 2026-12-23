// 設定線上房仲開給哪個帳號：node server/agent-setup.js [手機號碼]（關掉：node server/agent-setup.js off）
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const DATA = process.env.FUH_DATA || path.join(os.homedir(), 'Find-UR-Home-data'), F = path.join(DATA, 'agent.json'), a = process.argv[2];
if (a === 'off') { fs.rmSync(F, { force: true }); console.log('線上房仲已關掉。'); process.exit() }
const users = JSON.parse(fs.readFileSync(path.join(DATA, 'users.json'), 'utf8')).users, when = u => new Date(u.created).toLocaleString('zh-TW', { timeZone: 'Asia/Taipei' });
let u = null;
if (a) { const d = a.replace(/\D/g, '').replace(/^(886|0)/, ''); if (/^9\d{8}$/.test(d)) u = users.find(x => x.phone.slice(-9) === d) }
else if (users.length === 1) u = users[0]; // 只有一個帳號時不用打號碼
if (!u) { console.error(users.length ? `請指定手機號碼。現在有 ${users.length} 個帳號：\n` + users.map(x => `  尾數 ${x.phone.slice(-3)}，${when(x)} 註冊`).join('\n') : '還沒有帳號，請先在網頁上註冊。'); process.exit(1) }
let c = {}; try { c = JSON.parse(fs.readFileSync(F, 'utf8')) } catch { }
fs.writeFileSync(F, JSON.stringify({ ...c, user: u.id }, null, 1), { mode: 0o600 });
console.log(`線上房仲只開給尾數 ${u.phone.slice(-3)} 的帳號，註冊時間 ${when(u)}。如果這不是你註冊的時間，請執行 node server/agent-setup.js off。`);
