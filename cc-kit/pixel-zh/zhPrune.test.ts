import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { AgentRuntime } from '../src/agentRuntime.js';
import { createAgentState } from '../src/agentState.js';
import { AgentStateStore } from '../src/agentStateStore.js';
import { claudeProvider } from '../src/providers/hook/claude/claude.js';

// 繁中版：資料夾移出名單時，請走名單外的對話，清理項目要和原版「對話結束」一樣完整。
let runtime: AgentRuntime | undefined;
const dirs: string[] = [];
afterEach(() => {
  runtime?.dispose();
  runtime = undefined;
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});

function tmpDir(): string {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'zh-prune-'));
  dirs.push(d);
  return d;
}
function file(dir: string, name: string): string {
  const f = path.join(dir, name);
  fs.writeFileSync(f, '');
  return f;
}
type Routed = { hookEventHandler: { sessionRouter: { hasSession(id: string): boolean } } };
const routed = (r: AgentRuntime, sid: string) =>
  (r as unknown as Routed).hookEventHandler.sessionRouter.hasSession(sid);

describe('繁中版：請走名單外的對話', () => {
  it('隊長、隊友、背景員工的監控、hook 對應一起清掉；名單上的留著', () => {
    const store = new AgentStateStore();
    runtime = new AgentRuntime(store, claudeProvider);
    const kept = tmpDir();
    const gone = tmpDir();
    runtime.startProjectScan(kept); // kept 在名單上

    const lead = createAgentState({
      id: 1,
      sessionId: 'lead-sess',
      isExternal: true,
      projectDir: gone,
      jsonlFile: file(gone, 'lead.jsonl'),
    });
    store.set(1, lead);
    runtime.registerAgent('lead-sess', 1);
    store.set(
      2,
      createAgentState({
        id: 2,
        sessionId: 'mate-sess',
        isExternal: true,
        projectDir: gone,
        jsonlFile: file(gone, 'mate.jsonl'),
        leadAgentId: 1,
      }),
    );
    runtime.registerAgent('mate-sess', 2);
    store.set(
      3,
      createAgentState({
        id: 3,
        sessionId: 'lead-sess',
        isExternal: true,
        projectDir: gone,
        jsonlFile: file(gone, 'spawn.jsonl'),
        leadAgentId: 1,
        spawnToolUseId: 'toolu_spawn',
      }),
    );
    runtime.subagentWatch.watch(lead, 1, {
      jsonlPath: file(gone, 'sub.jsonl'),
      toolUseId: 'toolu_sub',
    });
    store.set(
      4,
      createAgentState({
        id: 4,
        sessionId: 'kept-sess',
        isExternal: true,
        projectDir: kept,
        jsonlFile: file(kept, 'kept.jsonl'),
      }),
    );
    runtime.registerAgent('kept-sess', 4);
    expect(runtime.subagentWatch.store.size).toBe(1);

    // 「顯示所有對話」打開時不動。
    runtime.watchAllSessions.current = true;
    expect(runtime.zhPruneUntracked()).toBe(0);
    expect(store.size).toBe(4);

    runtime.watchAllSessions.current = false;
    expect(runtime.zhPruneUntracked()).toBe(1);
    expect([...store].map(([id]) => id)).toEqual([4]);
    expect(runtime.subagentWatch.store.size).toBe(0);
    expect(routed(runtime, 'lead-sess')).toBe(false);
    expect(routed(runtime, 'mate-sess')).toBe(false);
    expect(routed(runtime, 'kept-sess')).toBe(true);
    expect(runtime.knownJsonlFiles.has(lead.jsonlFile)).toBe(false);

    // 之後那個對話的 hook 事件不會再建出小人。
    runtime.handleHookEvent('claude', {
      hook_event_name: 'PreToolUse',
      session_id: 'lead-sess',
      tool_name: 'Read',
      tool_input: { file_path: 'x' },
      cwd: gone,
    });
    expect([...store].map(([id]) => id)).toEqual([4]);
  });
});
