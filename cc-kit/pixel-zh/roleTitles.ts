/**
 * 繁中版新增：從角色卡找出 AI 員工的職稱。
 *
 * 派工時 Claude Code 會帶上員工代號（subagent_type，例如 finance-analyst）。
 * 這裡依序找：派工的那個主對話的資料夾（和它的上層）裡的 .claude/agents/<代號>.md，
 * 再找使用者自己的 ~/.claude/agents/<代號>.md。
 * 「派工的主對話資料夾」取自正在處理的那一筆對話紀錄或 hook 事件的 cwd；
 * 不看其他公司的資料夾，所以兩間公司有同名員工時，不會拿錯角色卡。
 * 那一筆沒有 cwd 時，只找使用者層級的角色卡。
 * 角色卡 description 第一個「。」之前的文字就是職稱，例如「財務與成本分析師。…」。
 * 找不到時：內建員工用中文名稱，其他的退回顯示代號。
 */

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

const MAX_PARENTS = 12;
const MAX_TITLE = 14;

/** 正在處理的那一筆紀錄或事件所屬對話的資料夾。 */
let currentDir: string | undefined;
const cache = new Map<string, { mtimeMs: number; title: string | null }>();

const BUILT_IN: Record<string, string> = {
  'general-purpose': '通用助手',
  Explore: '資料搜尋員',
  Plan: '規劃員',
  'statusline-setup': '設定助手',
  'claude-code-guide': 'Claude Code 說明員',
};

/**
 * 處理每一筆對話紀錄、每一個 hook 事件之前呼叫：記下它所屬對話的資料夾（cwd）。
 * 之後同一筆裡要顯示的職稱，只從這個資料夾往上找。沒有 cwd 就清空，不沿用上一筆的。
 */
export function rememberAgentDir(cwd: unknown): void {
  currentDir = typeof cwd === 'string' && cwd !== '' ? cwd : undefined;
}

/** 從角色卡內容取出職稱；沒有 description 就回傳 null。 */
export function titleFromRoleCard(text: string): string | null {
  const fm = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text.replace(/^﻿/, ''));
  if (!fm) return null;
  const line = fm[1].split(/\r?\n/).find((l) => /^description\s*:/.test(l));
  if (!line) return null;
  let desc = line.replace(/^description\s*:\s*/, '').trim();
  desc = desc.replace(/^(['"])(.*)\1$/, '$2').trim();
  if (!desc || desc === '>' || desc === '|') return null;
  const cut = desc.indexOf('。');
  const title = (cut >= 0 ? desc.slice(0, cut) : desc).trim();
  if (!title) return null;
  if (cut < 0 && title.length > MAX_TITLE) return null;
  return title.length > MAX_TITLE ? title.slice(0, MAX_TITLE) + '…' : title;
}

function readTitle(file: string): string | null | undefined {
  let st: fs.Stats;
  try {
    st = fs.statSync(file);
  } catch {
    return undefined;
  }
  const hit = cache.get(file);
  if (hit && hit.mtimeMs === st.mtimeMs) return hit.title;
  let title: string | null = null;
  try {
    title = titleFromRoleCard(fs.readFileSync(file, 'utf-8'));
  } catch {
    title = null;
  }
  cache.set(file, { mtimeMs: st.mtimeMs, title });
  return title;
}

function candidateDirs(): string[] {
  const out: string[] = [];
  if (currentDir) {
    let d = currentDir;
    for (let n = 0; n <= MAX_PARENTS; n++) {
      if (!out.includes(d)) out.push(d);
      const up = path.dirname(d);
      if (up === d) break;
      d = up;
    }
  }
  const home = os.homedir();
  if (!out.includes(home)) out.push(home);
  return out;
}

/** 員工代號 → 職稱。代號空白時回傳空字串。 */
export function roleTitle(agentType: unknown): string {
  if (typeof agentType !== 'string' || agentType === '') return '';
  if (/^[\w.-]+$/.test(agentType)) {
    for (const dir of candidateDirs()) {
      const t = readTitle(path.join(dir, '.claude', 'agents', `${agentType}.md`));
      if (t) return t;
    }
  }
  return BUILT_IN[agentType] ?? agentType;
}

/** 測試用：清掉記住的資料夾和快取。 */
export function resetRoleTitlesForTest(): void {
  currentDir = undefined;
  cache.clear();
}
