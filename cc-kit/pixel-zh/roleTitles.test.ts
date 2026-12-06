import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { formatToolStatus } from '../src/providers/hook/claude/claude.js';
import {
  rememberAgentDir,
  resetRoleTitlesForTest,
  roleTitle,
  titleFromRoleCard,
} from '../src/roleTitles.js';

function makeProject(cards: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pa-role-'));
  fs.mkdirSync(path.join(dir, '.claude', 'agents'), { recursive: true });
  for (const [name, body] of Object.entries(cards)) {
    fs.writeFileSync(path.join(dir, '.claude', 'agents', `${name}.md`), body, 'utf-8');
  }
  return dir;
}

const card = (desc: string) => `---\nname: x\ndescription: ${desc}\ntools: Read\n---\n\n你是…\n`;

afterEach(() => resetRoleTitlesForTest());

describe('繁中版：職稱', () => {
  it('取 description 第一個「。」之前的文字', () => {
    expect(titleFromRoleCard(card('財務與成本分析師。定價、毛利、損益兩平。'))).toBe('財務與成本分析師');
    expect(titleFromRoleCard(card('"會計助理。整理營收。"'))).toBe('會計助理');
  });

  it('description 沒有「。」：短的整段當職稱，長的不用', () => {
    expect(titleFromRoleCard(card('SEO 專員'))).toBe('SEO 專員');
    expect(titleFromRoleCard(card('A reviewer that checks every draft against the rules'))).toBeNull();
    expect(titleFromRoleCard('沒有設定區')).toBeNull();
  });

  it('從對話資料夾的角色卡找到職稱，派工標籤是「職稱｜工作」', () => {
    const dir = makeProject({ 'finance-analyst': card('財務與成本分析師。定價。') });
    rememberAgentDir(dir);
    expect(roleTitle('finance-analyst')).toBe('財務與成本分析師');
    expect(
      formatToolStatus('Agent', { description: '試算毛利率', subagent_type: 'finance-analyst' }),
    ).toBe('Subtask: 財務與成本分析師｜試算毛利率');
  });

  it('在子資料夾開對話，也找得到上層的角色卡', () => {
    const dir = makeProject({ accountant: card('會計助理。整理營收。') });
    const sub = path.join(dir, '草稿');
    fs.mkdirSync(sub);
    rememberAgentDir(sub);
    expect(roleTitle('accountant')).toBe('會計助理');
  });

  it('找不到角色卡：內建員工用中文名稱，其他退回代號', () => {
    rememberAgentDir(makeProject({}));
    expect(roleTitle('Explore')).toBe('資料搜尋員');
    expect(roleTitle('no-such-agent')).toBe('no-such-agent');
    expect(roleTitle('')).toBe('');
    expect(formatToolStatus('Agent', { description: 'Code review' })).toBe('Subtask: Code review');
  });

  it('角色卡改了，職稱跟著更新', () => {
    const dir = makeProject({ 'ad-buyer': card('廣告投放。') });
    rememberAgentDir(dir);
    expect(roleTitle('ad-buyer')).toBe('廣告投放');
    const file = path.join(dir, '.claude', 'agents', 'ad-buyer.md');
    fs.writeFileSync(file, card('廣告企劃。'), 'utf-8');
    const later = new Date(Date.now() + 5000);
    fs.utimesSync(file, later, later);
    expect(roleTitle('ad-buyer')).toBe('廣告企劃');
  });
});
