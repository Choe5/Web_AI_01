// 繁中版：讓同一個資料夾裡的好幾個主對話分得出來。
//
// 標籤多兩樣東西，都從現有的對話紀錄讀，不呼叫任何 AI 模型：
// - 對話名稱：Claude Code 自己寫在紀錄裡的標題（桌面版的對話名稱、/rename 取的名字、
//   或它自動取的標題；都沒有就用最後一句交代的話）。讀法和原版「對話列表」相同。
// - 短 ID：對話紀錄檔名（Session ID）的前 4 碼，例如 #3f9a。名稱一樣時靠它分辨。
// 派出去的員工不另外讀，畫面上直接沿用他所屬主對話的名稱和短 ID。
import * as path from 'path';

import { conversationTitle } from './providers/hook/claude/conversationTitle.js';
import type { AgentState } from './types.js';

/** 標題最多每 15 秒重讀一次（只讀紀錄檔頭尾各一小段）。 */
const TITLE_REFRESH_MS = 15_000;
/** 短 ID 的長度。 */
export const ZH_SID_LENGTH = 4;

const cache = new Map<number, { at: number; file: string; title?: string }>();

/** 對話紀錄檔名的前幾碼；不是 Claude Code 的紀錄檔就回傳 undefined。 */
export function zhShortSid(file: string | undefined): string | undefined {
  if (!file) return undefined;
  // Claude Code 的紀錄檔名是 Session ID（例如 3f9a1b2c-….jsonl）；其他檔名不給短 ID。
  const m = /^([0-9a-f]{8})-[0-9a-f]{4}-/i.exec(path.basename(file));
  return m ? m[1].slice(0, ZH_SID_LENGTH).toLowerCase() : undefined;
}

/** 送到畫面的欄位：模型、對話名稱、短 ID。讀不到的就不送。 */
export function zhSessionFields(
  agent: AgentState,
  now = Date.now(),
): { model?: string; title?: string; sid?: string } {
  const out: { model?: string; title?: string; sid?: string } = {};
  if (agent.zhModel) out.model = agent.zhModel;
  const file = agent.jsonlFile;
  const sid = zhShortSid(file);
  if (sid) out.sid = sid;
  if (file) {
    const c = cache.get(agent.id);
    if (!c || c.file !== file || now - c.at > TITLE_REFRESH_MS) {
      const title = conversationTitle(file);
      // 這次讀不到（例如檔案正在寫），先沿用上次讀到的。
      cache.set(agent.id, { at: now, file, title: title ?? (c?.file === file ? c.title : undefined) });
    }
    const t = cache.get(agent.id)?.title;
    if (t) out.title = t;
  }
  return out;
}

/** 測試用：清掉暫存。 */
export function resetZhSessionForTest(): void {
  cache.clear();
}
