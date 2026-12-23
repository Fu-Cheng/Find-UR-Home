// 凹凹每次上網搜尋前都會先跑這一段（Claude Code 的 PreToolUse hook）：強制排除條款不允許自動讀取的房仲網站。
// 不靠提示詞，Claude 忘了設也擋得住。
'use strict';
const BLOCKED = ['591.com.tw', 'sinyi.com.tw', 'yungching.com.tw'];
const banned = h => BLOCKED.some(d => h === d || h.endsWith('.' + d));
module.exports = { BLOCKED, banned };
if (require.main === module) {
  let s = ''; process.stdin.on('data', d => s += d).on('end', () => {
    const out = o => console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', ...o } }));
    try {
      const { query } = JSON.parse(s).tool_input; if (typeof query !== 'string') throw 0;
      if (BLOCKED.some(d => query.toLowerCase().includes(d))) return out({ permissionDecision: 'deny', permissionDecisionReason: '不能搜尋 591、信義和永慶的網頁，換個查法。' });
      out({ permissionDecision: 'allow', updatedInput: { query, blocked_domains: BLOCKED } });
    } catch { out({ permissionDecision: 'deny', permissionDecisionReason: '搜尋格式不對' }) }
  });
}
