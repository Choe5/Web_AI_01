import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import type { AgentState } from '../src/types.js';
import { resetZhSessionForTest, zhSessionFields, zhShortSid } from '../src/zhSession.js';

const dirs: string[] = [];
function transcript(name: string, lines: object[]): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'zh-session-'));
  dirs.push(dir);
  const file = path.join(dir, name);
  fs.writeFileSync(file, lines.map((l) => JSON.stringify(l)).join('\n') + '\n');
  return file;
}
const agentOf = (id: number, jsonlFile: string, zhModel?: string) =>
  ({ id, jsonlFile, zhModel }) as unknown as AgentState;

afterEach(() => {
  resetZhSessionForTest();
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

describe('繁中版：主對話名稱和短 ID', () => {
  it('短 ID 取紀錄檔名前 4 碼', () => {
    expect(zhShortSid('/x/3F9A1b2c-0000-4000-8000-000000000000.jsonl')).toBe('3f9a');
    expect(zhShortSid('C:\\x\\ab.jsonl')).toBeUndefined();
    expect(zhShortSid('/test/session.jsonl')).toBeUndefined();
    expect(zhShortSid(undefined)).toBeUndefined();
  });

  it('名稱用紀錄裡的標題：自己改的名字優先，其次自動標題，最後是最後一句話', () => {
    const f = transcript('aaaa1111-0000-4000-8000-000000000000.jsonl', [
      { type: 'last-prompt', lastPrompt: '請整理營收' },
      { type: 'ai-title', aiTitle: '整理第四週營收' },
      { type: 'custom-title', customTitle: '會計：週報' },
    ]);
    expect(zhSessionFields(agentOf(1, f, 'claude-sonnet-5'))).toEqual({
      model: 'claude-sonnet-5',
      sid: 'aaaa',
      title: '會計：週報',
    });
    const g = transcript('bbbb2222-0000-4000-8000-000000000000.jsonl', [
      { type: 'last-prompt', lastPrompt: '請整理營收' },
    ]);
    expect(zhSessionFields(agentOf(2, g))).toEqual({ sid: 'bbbb', title: '請整理營收' });
  });

  it('讀不到標題就不送；15 秒內不重讀', () => {
    const f = transcript('cccc3333-0000-4000-8000-000000000000.jsonl', [{ type: 'user' }]);
    const a = agentOf(3, f);
    expect(zhSessionFields(a, 1000)).toEqual({ sid: 'cccc' });
    fs.appendFileSync(f, JSON.stringify({ type: 'custom-title', customTitle: '新名字' }) + '\n');
    expect(zhSessionFields(a, 2000).title).toBeUndefined();
    expect(zhSessionFields(a, 20_000).title).toBe('新名字');
  });
});
