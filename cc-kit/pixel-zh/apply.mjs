// 像素辦公室（Pixel Agents 繁中非官方版）改寫腳本。
// 用法：node apply.mjs <pixel-agents 原始碼資料夾>
// 對應官方 v1.6.0。每條規則都必須找到，否則列出來、不寫入任何檔案。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(process.argv[2] ?? '.');
const files = new Map(); // rel -> text
const problems = [];

function load(rel) {
  if (!files.has(rel)) {
    const p = path.join(ROOT, rel);
    if (!fs.existsSync(p)) {
      problems.push(`找不到檔案：${rel}`);
      files.set(rel, null);
    } else files.set(rel, fs.readFileSync(p, 'utf8'));
  }
  return files.get(rel);
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const words = (s) => s.trim().split(/\s+/).map(esc).join('\\s+');

function apply(rel, re, to, label, want) {
  const t = load(rel);
  if (t == null) return;
  const n = (t.match(re) || []).length;
  if (n === 0 || (typeof want === 'number' && n !== want)) {
    problems.push(`${rel}：${label} 找到 ${n} 次${typeof want === 'number' ? `（應為 ${want}）` : ''}`);
    return;
  }
  files.set(rel, t.replace(re, to));
}
/** 原樣替換，預設必須剛好一次。 */
function raw(rel, from, to, want = 1) {
  apply(rel, new RegExp(esc(from), 'g'), () => to, `原文「${from.slice(0, 40)}」`, want);
}
/** JSX 文字（可以跨行）。 */
function text(rel, en, zh, want) {
  apply(rel, new RegExp(`(>\\s*)${words(en)}(\\s*[<{])`, 'g'), (_m, a, b) => a + zh + b, `文字「${en.slice(0, 40)}」`, want);
}
/** 引號字串 'en' 或 "en"。 */
function lit(rel, en, zh, want) {
  apply(rel, new RegExp(`(['"])${esc(en)}\\1`, 'g'), (_m, q) => q + zh + q, `字串「${en.slice(0, 40)}」`, want);
}
/** 同一個檔案的多組字串。 */
function lits(rel, pairs) {
  for (const [en, zh] of pairs) lit(rel, en, zh);
}
function texts(rel, pairs) {
  for (const [en, zh] of pairs) text(rel, en, zh);
}

// ── 0. 新增檔案 ─────────────────────────────────────────────
const NEW_FILES = [
  ['roleTitles.ts', 'server/src/roleTitles.ts'],
  ['zhStatus.ts', 'webview-ui/src/zhStatus.ts'],
  ['roleTitles.test.ts', 'server/__tests__/roleTitles.test.ts'],
  ['zhWatch.ts', 'server/src/zhWatch.ts'],
  ['zhWatch.test.ts', 'server/__tests__/zhWatch.test.ts'],
  ['zhWatchFolders.tsx', 'webview-ui/src/components/zhWatchFolders.tsx'],
  ['zhSession.ts', 'server/src/zhSession.ts'],
  ['zhSession.test.ts', 'server/__tests__/zhSession.test.ts'],
  ['zhPrune.test.ts', 'server/__tests__/zhPrune.test.ts'],
];

// ── 1. 職稱：派工時顯示「職稱｜工作」 ───────────────────────
const CLAUDE = 'server/src/providers/hook/claude/claude.ts';
raw(CLAUDE, "import { isInheritedClaudeSessionEnv } from './sessionEnv.js';",
  "import { rememberAgentDir, roleTitle } from '../../../roleTitles.js';\nimport { isInheritedClaudeSessionEnv } from './sessionEnv.js';");
raw(CLAUDE,
  `      const desc = typeof inp.description === 'string' ? inp.description : '';
      return desc
        ? \`Subtask: \${desc.length > TASK_DESCRIPTION_DISPLAY_MAX_LENGTH ? desc.slice(0, TASK_DESCRIPTION_DISPLAY_MAX_LENGTH) + '\\u2026' : desc}\`
        : 'Running subtask';`,
  `      const desc = typeof inp.description === 'string' ? inp.description : '';
      const task =
        desc.length > TASK_DESCRIPTION_DISPLAY_MAX_LENGTH
          ? desc.slice(0, TASK_DESCRIPTION_DISPLAY_MAX_LENGTH) + '\\u2026'
          : desc;
      // 繁中版：員工代號 → 角色卡上的職稱，顯示成「職稱｜工作」。
      const who = roleTitle(inp.subagent_type);
      if (who && task) return \`Subtask: \${who}｜\${task}\`;
      if (task) return \`Subtask: \${task}\`;
      return who ? \`Subtask: \${who}\` : 'Running subtask';`);
raw(CLAUDE,
  `  const eventName = raw.hook_event_name;
  const sessionId = raw.session_id;
  if (typeof eventName !== 'string' || typeof sessionId !== 'string') return null;
`,
  `  const eventName = raw.hook_event_name;
  const sessionId = raw.session_id;
  if (typeof eventName !== 'string' || typeof sessionId !== 'string') return null;
  rememberAgentDir(raw.cwd);
`);
// 學生版不提供「略過權限」。
raw(CLAUDE, "  if (opts?.bypassPermissions) args.push('--dangerously-skip-permissions');\n",
  '  // 繁中版：不提供略過權限。\n');

const HOOKS = 'server/src/hookEventHandler.ts';
raw(HOOKS, "import { pathsMatch } from './pathKey.js';",
  "import { pathsMatch } from './pathKey.js';\nimport { roleTitle } from './roleTitles.js';");
raw(HOOKS, 'const status = `Subtask: ${agentType}`;', 'const status = `Subtask: ${roleTitle(agentType) || agentType}`;');

const TP = 'server/src/transcriptParser.ts';
raw(TP, "import type { AgentState }", "import { rememberAgentDir } from './roleTitles.js';\nimport type { AgentState }");
raw(TP, '    const record = JSON.parse(line);\n',
  '    const record = JSON.parse(line);\n    rememberAgentDir((record as { cwd?: unknown } | null)?.cwd);\n');

// 預設：一直顯示標籤。「顯示所有對話」維持原版的關閉：
// 只看資料夾抽屜裡加入的資料夾（zhWatch.ts），不看這台電腦的其他對話。
const CFG = 'server/src/configPersistence.ts';
raw(CFG, '  alwaysShowLabels: false,\n  ghostHeadlessAgents: false,\n  watchAllSessions: false,',
  '  alwaysShowLabels: true,\n  ghostHeadlessAgents: false,\n  watchAllSessions: false,');
const CMH = 'server/src/clientMessageHandler.ts';
raw(CMH, 'alwaysShowLabels: adapter?.getSetting(KEY_ALWAYS_SHOW_LABELS, false) ?? false,',
  'alwaysShowLabels: adapter?.getSetting(KEY_ALWAYS_SHOW_LABELS, true) ?? true,');

// 指定資料夾監控：啟動時、抽屜增刪資料夾時，同步監控名單。
raw('server/src/fileWatcher.ts',
  `  for (const tracked of trackedProjectDirs) {
    if (pathsMatch(tracked, dir)) return true;
  }
  return false;
}
`,
  `  for (const tracked of trackedProjectDirs) {
    if (pathsMatch(tracked, dir)) return true;
  }
  return false;
}

/** 繁中版：停止追蹤一個對話紀錄資料夾（從資料夾抽屜刪掉時）。 */
export function untrackProjectDir(dir: string): void {
  for (const tracked of [...trackedProjectDirs]) {
    if (tracked === dir || pathsMatch(tracked, dir)) trackedProjectDirs.delete(tracked);
  }
}

/** 繁中版：這個對話紀錄檔是不是在監控中的資料夾裡（含員工、隊友的子資料夾）。 */
export function isTrackedFile(file: string): boolean {
  const norm = (p: string) => p.replace(/\\\\/g, '/').replace(/\\/+$/, '').toLowerCase();
  const f = norm(file);
  for (const tracked of trackedProjectDirs) {
    if (f.startsWith(norm(tracked) + '/')) return true;
  }
  return false;
}
`);
// 不在名單裡的對話一律拿掉：資料夾被移除、重新啟動還原舊紀錄、關掉「顯示所有對話」時都會跑。
raw('server/src/agentRuntime.ts', `  isTrackedProjectDir,\n`, `  isTrackedFile,\n  isTrackedProjectDir,\n`);
raw('server/src/agentRuntime.ts',
  `  /** Stop an agent's watchers and timers, leaving it in the store. */`,
  `  /** 繁中版：拿掉紀錄檔不在監控名單裡的外部對話（「顯示所有對話」打開時不動）。回傳拿掉幾個。 */
  // 清理的項目和原版「對話結束」（onSessionEnd）相同：隊友、背景員工的紀錄監控、
  // hook 的對話對應都一起拿掉；不同的是不把紀錄檔標成「已關閉」，
  // 這樣資料夾加回名單後，對話有新動作還能再出現。
  zhPruneUntracked(): number {
    if (this.watchAllSessions.current) return 0;
    const drop: number[] = [];
    for (const agent of this.store.values()) {
      if (!agent.isExternal || !agent.jsonlFile) continue;
      // 隊友跟著隊長一起處理（隊長還在名單上，就留著）。
      if (agent.leadAgentId !== undefined && this.store.has(agent.leadAgentId)) continue;
      if (!isTrackedFile(agent.jsonlFile)) drop.push(agent.id);
    }
    for (const id of drop) {
      const agent = this.store.get(id);
      if (!agent) continue;
      console.log(\`[像素辦公室] 不在監控名單：拿掉 Agent \${id}\`);
      this.removeTeammates(id);
      this.subagentWatch.removeByLead(id);
      // 背景隊友和隊長共用同一個對話代號，拿掉它的對應會連隊長一起拿掉。
      if (!agent.spawnToolUseId) this.unregisterAgent(agent.sessionId);
      this.knownJsonlFiles.delete(agent.jsonlFile);
      this.removeAgent(id);
    }
    return drop.length;
  }

  /** Stop an agent's watchers and timers, leaving it in the store. */`);
// 掃描找到的對話也帶資料夾名稱（清單上取的名字，見 zhWatch.ts）；不在清單上的照原版不給名字。
raw('server/src/fileWatcher.ts',
  `    console.log(\`[Pixel Agents] Watcher: detected external session \${path.basename(file)}\`);
    adoptExternalSession(
      file,
      projectDir,
      nextAgentIdRef,
      agents,
      fileWatchers,
      pollingTimers,
      waitingTimers,
      permissionTimers,
      persistAgents,
    );`,
  `    console.log(\`[Pixel Agents] Watcher: detected external session \${path.basename(file)}\`);
    adoptExternalSession(
      file,
      projectDir,
      nextAgentIdRef,
      agents,
      fileWatchers,
      pollingTimers,
      waitingTimers,
      permissionTimers,
      persistAgents,
      directoryNameResolver?.({ projectDir }),
    );`);
raw('server/src/cli.ts', "import { isLoopbackHost, normalizeHostname } from './wsAuth.js';",
  "import { isLoopbackHost, normalizeHostname } from './wsAuth.js';\nimport { zhWatchStart } from './zhWatch.js';");
raw('server/src/cli.ts',
  `      runtime.startExternalScanning(projectDir);
      runtime.startStaleCheck();
    }
`,
  `      runtime.startExternalScanning(projectDir);
      runtime.startStaleCheck();
    }
    // 繁中版：資料夾抽屜裡的資料夾就是監控名單（不必打開「顯示所有對話」）。
    zhWatchStart({
      sessionDirOf: (p) => claudeProvider.getSessionDirs?.(p)?.[0],
      watch: (s) => {
        runtime.startProjectScan(s);
        runtime.startExternalScanning(s);
      },
      prune: () => runtime.zhPruneUntracked(),
    });
`);
raw(CMH, "import { applyUsageBridgeChoice, usageSnapshotMessages } from './usageLimits.js';",
  "import { applyUsageBridgeChoice, usageSnapshotMessages } from './usageLimits.js';\nimport { zhWatchPrune, zhWatchSync } from './zhWatch.js';");
raw(CMH, '      if (runtime) runtime.watchAllSessions.current = enabled;\n',
  '      if (runtime) runtime.watchAllSessions.current = enabled;\n      // 繁中版：關掉「顯示所有對話」，名單外的對話跟著拿掉。\n      if (!enabled) zhWatchPrune();\n');
raw(CMH, '  runtime?.restoreExternalAgents();\n',
  '  runtime?.restoreExternalAgents();\n  // 繁中版：重新啟動時，已經從名單移除的資料夾，舊紀錄不要還原回來。\n  zhWatchPrune();\n');
raw(CMH,
  `          collectDirectorySuggestions(claudeProvider, shownHostDirectoriesFor(ctx)),
      });
      break;
`,
  `          collectDirectorySuggestions(claudeProvider, shownHostDirectoriesFor(ctx)),
      });
      // 繁中版：抽屜的資料夾改了，監控名單跟著改。
      if (msg.type !== 'requestDirectorySuggestions') zhWatchSync();
      break;
`);

// 模型：只顯示對話紀錄裡實際寫的模型（主對話）。讀不到就不顯示，也不拿角色卡的 model 欄位冒充。
raw('server/src/types.ts',
  `  /** Directory name — the agent's origin label (only set for multi-root workspaces) */
  directoryName?: string;
  /** Timestamp of last JSONL data received (ms since epoch) */`,
  `  /** Directory name — the agent's origin label (only set for multi-root workspaces) */
  directoryName?: string;
  /** 繁中版：對話紀錄裡最新一筆主對話回覆寫的模型。 */
  zhModel?: string;
  /** Timestamp of last JSONL data received (ms since epoch) */`);
const CU = 'server/src/contextUsage.ts';
raw(CU,
  `  if (isSidechain && agent.sawMainChainUsage) return;
  applyContextTokens(`,
  `  if (isSidechain && agent.sawMainChainUsage) return;
  if (!isSidechain) noteZhModel(agent, record);
  applyContextTokens(`);
raw(CU,
  `    applyContextTokens(agentId, agent, agents, tokens, true, windowFor(record, provider));
    return;`,
  `    noteZhModel(agent, record);
    applyContextTokens(agentId, agent, agents, tokens, true, windowFor(record, provider));
    return;`);
raw(CU,
  `/** The provider's window for whichever model wrote this record. */`,
  `/** 繁中版：記下主對話實際用的模型（跳過 API 錯誤之類的假紀錄）。 */
function noteZhModel(agent: AgentState, record: unknown): void {
  const model = (record as TranscriptRecord | null)?.message?.model;
  if (typeof model === 'string' && model && model !== '<synthetic>') agent.zhModel = model;
}

/** The provider's window for whichever model wrote this record. */`);
raw(CU,
  `    contextTokens: tokens,
    maxContextTokens: maxTokens,
  });`,
  `    contextTokens: tokens,
    maxContextTokens: maxTokens,
    ...zhSessionFields(agent),
  });`);
raw(CU, "import type { AgentState } from './types.js';\n",
  "import type { AgentState } from './types.js';\nimport { zhSessionFields } from './zhSession.js';\n");
raw('server/src/agentActivityResend.ts',
  `        contextTokens: agent.contextTokens,
        maxContextTokens: agent.maxContextTokens,
      });`,
  `        contextTokens: agent.contextTokens,
        maxContextTokens: agent.maxContextTokens,
        ...zhSessionFields(agent),
      });`);
raw('server/src/agentActivityResend.ts', "import { hasPromotedBackgroundAgent } from './teamUtils.js';\n",
  "import { hasPromotedBackgroundAgent } from './teamUtils.js';\nimport { zhSessionFields } from './zhSession.js';\n");
raw('core/asyncapi.yaml',
  `        contextTokens:
          type: integer
        maxContextTokens:
          type: integer

    LayoutLoaded:`,
  `        contextTokens:
          type: integer
        maxContextTokens:
          type: integer
        model:
          type: string
          description: 繁中版：對話紀錄裡實際寫的模型；讀不到就不送。
        title:
          type: string
          description: 繁中版：對話名稱（Claude Code 寫在紀錄裡的標題）；讀不到就不送。
        sid:
          type: string
          description: 繁中版：短 Session ID（紀錄檔名前 4 碼）。

    LayoutLoaded:`);
raw('webview-ui/src/office/types.ts',
  `  /** Directory name — the agent's origin label (only set for multi-root workspaces) */
  directoryName?: string;
  /** Headless agent:`,
  `  /** Directory name — the agent's origin label (only set for multi-root workspaces) */
  directoryName?: string;
  /** 繁中版：伺服器從對話紀錄讀到的模型。 */
  zhModel?: string;
  /** 繁中版：對話名稱和短 Session ID。 */
  zhTitle?: string;
  zhSid?: string;
  /** Headless agent:`);
raw('webview-ui/src/hooks/useExtensionMessages.ts',
  `        os.setAgentContext(id, msg.contextTokens as number, msg.maxContextTokens as number);`,
  `        os.setAgentContext(id, msg.contextTokens as number, msg.maxContextTokens as number);
        const zhCh = os.characters.get(id);
        if (zhCh && typeof msg.model === 'string') zhCh.zhModel = msg.model;
        if (zhCh && typeof msg.title === 'string') zhCh.zhTitle = msg.title;
        if (zhCh && typeof msg.sid === 'string') zhCh.zhSid = msg.sid;`);

// ── 2. 啟動後自動打開瀏覽器 ─────────────────────────────────
const CLI = 'server/src/cli.ts';
raw(CLI,
  "    console.log(\n      `\\n  Pixel Agents server running at http://${displayHost}:${config.port}/?token=${config.token}\\n`,\n    );\n",
  `    const officeUrl = \`http://\${displayHost}:\${config.port}/?token=\${config.token}\`;
    console.log(\`\\n  像素辦公室已啟動：\${officeUrl}\\n  （這個網址等於鑰匙，不要分享給別人。關掉這個視窗就會停止。）\\n\`);
    // 繁中版：自動用預設瀏覽器打開；設 PIXEL_AGENTS_NO_BROWSER=1 可以關掉。
    if (!process.env.PIXEL_AGENTS_NO_BROWSER) {
      try {
        const { spawn } = await import('node:child_process');
        const opener =
          process.platform === 'win32'
            ? { cmd: 'rundll32', args: ['url.dll,FileProtocolHandler', officeUrl] }
            : process.platform === 'darwin'
              ? { cmd: 'open', args: [officeUrl] }
              : { cmd: 'xdg-open', args: [officeUrl] };
        spawn(opener.cmd, opener.args, { detached: true, stdio: 'ignore' })
          .on('error', () => undefined)
          .unref();
      } catch {
        // 打不開就算了，網址已經印在上面。
      }
    }
`);

// ── 3. 畫面：狀態翻譯、派工標籤分兩行、中文字型 ─────────────
const TO = 'webview-ui/src/office/components/ToolOverlay.tsx';
raw(TO, "import { Button } from '../../components/ui/Button.js';",
  "import { Button } from '../../components/ui/Button.js';\nimport { modelShort, splitRoleLabel, zhStatus } from '../../zhStatus.js';");
raw(TO, "            activityText = activeRow?.status ?? (sub?.label || 'Subtask');",
  `            // 繁中版：選取時第二行換成即時動作，第一行仍是職稱。
            const roleHead = splitRoleLabel(sub?.label ?? '').title;
            activityText = activeRow
              ? roleHead
                ? \`\${roleHead}｜\${zhStatus(activeRow.status)}\`
                : activeRow.status
              : sub?.label || 'Subtask';`);
raw(TO,
  `                  <span
                    className="overflow-hidden text-ellipsis block leading-none"
                    style={{
                      fontSize: isSub ? '20px' : '22px',
                      fontStyle: isSub ? 'italic' : undefined,
                    }}
                  >
                    {activityText}
                  </span>`,
  `                  {(() => {
                    const shown = splitRoleLabel(zhStatus(activityText));
                    return (
                      <>
                        {shown.title && (
                          <span
                            className="overflow-hidden text-ellipsis block leading-none text-accent-bright"
                            style={{ fontSize: '20px', fontWeight: 'bold' }}
                          >
                            {shown.title}
                          </span>
                        )}
                        <span
                          className="overflow-hidden text-ellipsis block leading-none"
                          style={{
                            fontSize: isSub ? '20px' : '22px',
                            fontStyle: isSub && !shown.title ? 'italic' : undefined,
                          }}
                        >
                          {shown.rest}
                        </span>
                      </>
                    );
                  })()}`);
lits(TO, [['Close agent', '關閉這位員工']]);
// 標籤第三行：主對話「資料夾 · 模型」；派出去的員工「屬於：主對話的資料夾」。
raw(TO,
  `                  {ch.directoryName && (
                    <span className="text-2xs leading-none overflow-hidden text-ellipsis block">
                      {ch.directoryName}
                    </span>
                  )}`,
  `                  {(() => {
                    const parentCh =
                      isSub && ch.parentAgentId !== null
                        ? officeState.characters.get(ch.parentAgentId)
                        : undefined;
                    // 主對話：「#短ID 對話名稱」；派出去的員工沿用所屬主對話的。
                    const sess = (c?: typeof ch) =>
                      c ? [c.zhSid ? \`#\${c.zhSid}\` : '', c.zhTitle ?? ''].filter(Boolean).join(' ') : '';
                    const lines = isSub
                      ? [
                          sess(parentCh) || parentCh?.directoryName
                            ? \`屬於：\${sess(parentCh) || parentCh?.directoryName}\`
                            : '',
                        ]
                      : [
                          [ch.directoryName, modelShort(ch.zhModel)].filter(Boolean).join(' · '),
                          sess(ch),
                        ];
                    return lines.filter(Boolean).map((line, i) => (
                      <span
                        key={i}
                        className="text-2xs leading-none overflow-hidden text-ellipsis block"
                        title={line}
                      >
                        {line}
                      </span>
                    ));
                  })()}`);

raw(TO, "title={`${Math.round(contextLeft(contextRatio) * 100)}% context left (${(ch.contextTokens / 1000).toFixed(0)}k of ${(ch.maxContextTokens / 1000).toFixed(0)}k tokens used)`}",
  "title={`工作空間還剩 ${Math.round(contextLeft(contextRatio) * 100)}%（已用 ${(ch.contextTokens / 1000).toFixed(0)}k／${(ch.maxContextTokens / 1000).toFixed(0)}k tokens）`}");

raw('webview-ui/src/components/DebugView.tsx', "{tool.permissionWait && !tool.done ? 'Needs approval' : tool.status}",
  "{tool.permissionWait && !tool.done ? '等你核准' : zhStatus(tool.status)}");
raw('webview-ui/src/components/DebugView.tsx', "import { useEffect, useState } from 'react';\n",
  "import { useEffect, useState } from 'react';\n\nimport { zhStatus } from '../zhStatus.js';\n");

raw('webview-ui/src/index.css', "--font-pixel: 'FS Pixel Sans', sans-serif;",
  "--font-pixel: 'FS Pixel Sans', 'Microsoft JhengHei', 'PingFang TC', 'Noto Sans TC', sans-serif;");

// ── 4. 設定：拿掉「略過權限」 ───────────────────────────────
const SM = 'webview-ui/src/components/SettingsModal.tsx';
raw(SM,
  `        <Checkbox
          label={
            <span className="flex items-center gap-4">
              Skip Permissions
              <PixelIcon name="warning" />
            </span>
          }
          checked={bypassPermissions}
          onChange={onToggleBypassPermissions}
        />
`, `        {/* 繁中版：不提供略過權限。 */}
        {void [bypassPermissions, onToggleBypassPermissions, PixelIcon]}
`);

// ── 5. 同意畫面、用量說明（伺服器送到畫面的文字） ───────────
const CC = 'server/src/providers/hook/claude/consentCopy.ts';
raw(CC,
  "  `To bring your agents to life in real time, Pixel Agents adds hooks for ` +\n  `${CLAUDE_HOOK_EVENTS.length} Claude Code events to ${SETTINGS_FILE}. ` +\n  `Note that your existing settings are kept, and a one-time backup is saved as settings.json${SETTINGS_BACKUP_SUFFIX}.`;",
  "  `為了即時看到 AI 員工在做什麼，像素辦公室會在 ${SETTINGS_FILE} 加上 ` +\n  `${CLAUDE_HOOK_EVENTS.length} 個 Claude Code 事件的「即時偵測」（hooks）。` +\n  `你原本的設定都會保留，第一次修改前會先備份成 settings.json${SETTINGS_BACKUP_SUFFIX}。`;");
raw(CC,
  "  'Claude Code will send those events - including tool names and tool inputs - to a Pixel Agents ' +\n  'server on this machine. Everything stays local - the server listens only on 127.0.0.1 - unless ' +\n  'you explicitly start it with --host to expose it on your network.';",
  "  'Claude Code 會把這些事件（包含用了什麼工具、工具的內容）送到這台電腦上的像素辦公室。' +\n  '資料只留在這台電腦：程式只接受本機（127.0.0.1）的連線，除非你自己用 --host 參數把它開放到網路上。';");
raw(CC, "  'You can remove the hooks at any time from Settings → Instant Detection (Hooks).';",
  "  '隨時可以在「設定 → 即時偵測（Hooks）」取消，或執行下載包裡的「移除即時偵測」。';");
raw(CC, "export const CONSENT_INSTALL_HEADLINE = 'One more thing: hooks!';",
  "export const CONSENT_INSTALL_HEADLINE = '最後一步：開啟即時偵測';");

const UB = 'server/src/providers/hook/claude/claudeUsageBridge.ts';
raw(UB,
  "  'To show your remaining weekly and 5-hour usage in the top-left corner, Pixel Agents ' +\n    'wraps your status line in ~/.claude/settings.json. It keeps working and looks the same ' +\n    '(with no status line, Claude Code hides some footer hints). A one-time backup is saved as ' +\n    `settings.json${SETTINGS_BACKUP_SUFFIX}.`,\n  \"Only your usage percentages and reset times, and each session's context percentage, are sent, \" +\n    'to the Pixel Agents server on this machine.',\n  'You can turn this off at any time from Settings → Usage Bars.',",
  "  '為了在左上角顯示每週和每 5 小時的剩餘額度，像素辦公室會修改 ~/.claude/settings.json 裡的狀態列設定。' +\n    '終端機版的狀態列看起來不變。第一次修改前會先備份成 ' +\n    `settings.json${SETTINGS_BACKUP_SUFFIX}。`,\n  '只會把額度百分比、重新計算的時間，和每個對話的工作空間用量，送到這台電腦上的像素辦公室。',\n  '隨時可以在「設定 → 額度條」關掉。',");

// ── 6. 介面文字 ─────────────────────────────────────────────
const W = (p) => `webview-ui/src/${p}`;

lits(W('App.tsx'), [
  ['Replace the current layout? Unsaved edits will be lost.', '要換掉目前的辦公室版面嗎？還沒儲存的修改會不見。'],
  ['Invalid layout file.', '這不是版面檔。'],
  ['Failed to read or parse layout file.', '讀不到這個版面檔。'],
  ['Instant Detection Active', '即時偵測已開啟'],
  ['Instant Detection is ON', '即時偵測已開啟'],
]);
texts(W('App.tsx'), [
  ['Your agents now respond in real-time.', '員工的動作會即時顯示。'],
  ['View more', '看說明'],
  ['View only', '只能看'],
  ['Your Pixel Agents office now reacts in real-time:', '像素辦公室現在會即時反應：'],
  ['Permission prompts appear instantly', '需要你核准時，馬上看得到'],
  ['Turn completions detected the moment they happen', '員工一做完就知道'],
  ['Sound notifications play immediately', '提示音立刻響'],
  ['This works through Claude Code Hooks, small event listeners that notify Pixel Agents whenever something happens in your Claude sessions.',
    '這是靠 Claude Code 的 hooks（即時偵測）：Claude 對話裡有動靜，就通知像素辦公室。'],
  ['Got it', '知道了'],
]);

lits(W('components/BottomToolbar.tsx'), [
  ['Terminal unavailable on this server.', '這個版本只看不開：請在 Claude 桌面版或終端機開對話。'],
  ['New agent', '新的 AI 員工'],
  ['Launch agent', '開一位 AI 員工'],
  ['Roster', '角色'],
  ['Hide roster', '收起角色'],
  ['Launch an agent as one of your characters, or edit them', '挑選或編輯辦公室裡的角色外型'],
  ['Edit office layout', '編輯辦公室版面'],
  ['Settings', '設定'],
]);
texts(W('components/BottomToolbar.tsx'), [['Layout', '版面'], ['Settings', '設定']]);
// 只看不開時，另外放一顆「資料夾」按鈕：加入、改名、移除要看的資料夾（zhWatchFolders.tsx）。
raw(W('components/BottomToolbar.tsx'), "import { LaunchDrawer } from './LaunchDrawer.js';",
  `import { LaunchDrawer } from './LaunchDrawer.js';
import { ZhWatchFolders } from './zhWatchFolders.js';`);
raw(W('components/BottomToolbar.tsx'), `        <Button
          variant={isEditMode ? 'active' : 'default'}`,
  `        {showUnavailable && (
          <ZhWatchFolders
            directories={directories}
            onAddDirectory={onAddDirectory}
            onEditDirectory={onEditDirectory}
            className={\`\${ROW_HEIGHT} press-juice\`}
          />
        )}
        <Button
          variant={isEditMode ? 'active' : 'default'}`);
// 刪除只是從清單拿掉，不會刪電腦裡的資料夾：字面寫清楚。

lits(W('components/SettingsModal.tsx'), [
  ['Settings', '設定'],
  ['Absolute asset directory path', '素材資料夾的完整路徑'],
  ['Sound Notifications', '提示音'],
  ['Music Player', '音樂播放器'],
  ["The office radio's player, bottom of the office", '辦公室下方的收音機'],
  ['Watch All Sessions', '顯示這台電腦的所有對話'],
  ['Instant Detection (Hooks)', '即時偵測（Hooks）'],
  ['Usage Bars', '額度條'],
  ['Always Show Labels', '一直顯示標籤'],
  ['Display Headless as Ghosts', '背景對話顯示成幽靈'],
  ['Show Areas', '顯示區域'],
  ['Show Start Directory', '顯示啟動資料夾'],
  ['Show Workspace Folders', '顯示工作區資料夾'],
  ['Debug View', '除錯畫面'],
  ['Show usage bars?', '要顯示額度條嗎？'],
]);
texts(W('components/SettingsModal.tsx'), [
  ['Open Sessions Folder', '打開對話資料夾'],
  ['Export Layout', '匯出版面'],
  ['Import Layout', '匯入版面'],
  ['Add', '加入'],
  ['Add Asset Directory', '加入素材資料夾'],
  ['Cancel', '取消'],
  ['Connect', '開啟'],
]);
raw(W('components/SettingsModal.tsx'), "title={`Your ${usageBridge.providerName} plan's weekly and 5-hour usage, top-left`}",
  "title={`${usageBridge.providerName} 方案每週和每 5 小時的額度，顯示在左上角`}");

const IB = W('components/IntroBubble.tsx');
lits(IB, [
  ['Welcome to Pixel Agents!', '歡迎來到像素辦公室！'],
  ['Powered by Claude Code', '搭配 Claude Code 使用'],
  ['Track your usage', '看看剩多少額度'],
  ["Hooks couldn't be installed", '即時偵測沒有裝好'],
  ["You're all set!", '準備好了！'],
  ['Close', '關閉'],
  ['Connecting...', '連線中…'],
  ['Show Usage', '顯示額度'],
  ['Installing...', '安裝中…'],
  ['Install Hooks', '開啟即時偵測'],
]);
texts(IB, [
  ["In this office, your AI agents become tiny pixel characters: they type at their desks while they work, wander off when they're done, and speak up when they need you.",
    '在這間辦公室裡，你的 AI 員工會變成像素小人：工作時坐在桌前打字，做完就起來走走，需要你的時候會冒出泡泡。派出去的員工，頭上會寫職稱和正在做的事。'],
  ['The office watches your Claude Code sessions and brings them to life in here. New to Claude Code? Download it first:',
    '辦公室會看著你指定資料夾裡的 Claude Code 對話（桌面版 App 或終端機都可以），不會看其他資料夾。還沒安裝 Claude Code？請看課程第 2 課；用終端機的人也可以用這行指令安裝：'],
  ['For more info, visit', '官方網站：'],
  ['Your usage now shows in the top-left corner.', '額度已經顯示在左上角。'],
  ['Something went wrong writing to your Claude Code settings, so the office will watch your sessions the slower way instead. No worries, everything still works and you can retry activating them any time from Settings.',
    '寫入 Claude Code 設定時出了問題，辦公室會改用比較慢的方式偵測。一樣能用；之後可以到「設定」再開一次。'],
  ['Enjoy your new office! Questions, ideas, or pixel art to show off? Come hang out in our Discord.',
    '最後一步：按「＋ 資料夾」加入你的公司資料夾（例如小丘烘焙）。辦公室只顯示加入的資料夾裡的對話。之後在那個資料夾開對話、交代特助派工，就能看到員工上班。這是非官方繁中版，原作者的社群在 Discord（英文）。'],
  ['Join our Discord!', '原作者的 Discord'],
  ['Back', '上一步'],
  ['Skip', '略過'],
  ["Don't Ask Again", '不要再問'],
  ['Not Now', '先不要'],
  ["Let's Go", '開始'],
  ['Continue', '下一步'],
]);
raw(IB, 'aria-label={`Step ${stepIndex + 1} of ${steps.length}`}', 'aria-label={`第 ${stepIndex + 1} 步，共 ${steps.length} 步`}');

texts(W('components/MigrationNotice.tsx'), [
  ['We owe you an apology!', '跟你說聲抱歉！'],
  ["We've just migrated to fully open-source assets, all built from scratch with love. Unfortunately, this means your previous layout had to be reset.",
    '辦公室素材換成全新的開源版本，所以原本的版面被重設了。'],
  ["We're really sorry about that.", '真的很抱歉。'],
  ['The good news? This was a one-time thing, and it paves the way for some genuinely exciting updates ahead.', '這只會發生這一次。'],
  ['Stay tuned, and thanks for using Pixel Agents!', '謝謝你使用像素辦公室！'],
  ['Got it', '知道了'],
]);

lits(W('components/ConnectionIndicator.tsx'), [
  ['Connecting…', '連線中…'], ['Reconnecting…', '重新連線中…'], ['Disconnected', '已中斷：請重新啟動像素辦公室'],
]);
lits(W('components/ZoomControls.tsx'), [
  ['Hide conversations', '收起對話列表'], ['Show conversations', '顯示對話列表'],
  ['Zoom in (Ctrl+Scroll)', '放大（Ctrl＋滾輪）'], ['Zoom out (Ctrl+Scroll)', '縮小（Ctrl＋滾輪）'],
]);
texts(W('components/VersionIndicator.tsx'), [["See what's new", '更新內容'], ["See what's new!", '更新內容！']]);
lits(W('components/VersionIndicator.tsx'), [["See what's new", '更新內容']]);
raw(W('components/VersionIndicator.tsx'), 'Updated to v{currentMajorMinor}!', '已更新到 v{currentMajorMinor}！');
raw(W('components/ChangelogModal.tsx'), "What's New in v{entry.version}", 'v{entry.version} 更新內容（英文原文）');
texts(W('components/ChangelogModal.tsx'), [['Contributors', '貢獻者'], ['View on GitHub', '在 GitHub 看'], ['Join our Discord!', '原作者的 Discord']]);
lits(W('components/AgentCard.tsx'), [['Close agent', '關閉這位員工']]);
raw(W('components/AgentCard.tsx'), 'title={`Agent ${agentId}`}', 'title={`AI 員工 ${agentId}`}');
raw(W('components/AgentCard.tsx'), 'title={`${Math.round(contextLeft(contextUsed) * 100)}% context left`}',
  'title={`工作空間還剩 ${Math.round(contextLeft(contextUsed) * 100)}%`}');
lits(W('components/DebugView.tsx'), [['Close agent', '關閉這位員工'], ['JSONL connected', '對話紀錄已連上'], ['JSONL not found', '找不到對話紀錄']]);
texts(W('components/DebugView.tsx'), [['Waiting for input', '等你回覆'], ['Debug View', '除錯畫面']]);
lits(W('components/EditActionBar.tsx'), [
  ['Undo (Ctrl+Z)', '復原（Ctrl＋Z）'], ['Redo (Ctrl+Y)', '重做（Ctrl＋Y）'], ['Save layout', '儲存版面'], ['Reset to last saved layout', '回到上次儲存的版面'],
]);
texts(W('components/EditActionBar.tsx'), [
  ['Undo', '復原'], ['Redo', '重做'], ['Save', '儲存'], ['Reset', '重設'], ['Reset?', '確定重設？'], ['Yes', '是'], ['No', '否'],
]);
lits(W('components/ui/Modal.tsx'), [['Close', '關閉']]);
lits(W('components/ui/ColorPicker.tsx'), [
  ['Hue', '色相'], ['Saturation', '飽和度'], ['Brightness', '亮度'], ['Contrast', '對比'],
  ['Toggle colorize mode', '切換上色模式'], ['Copy color from another item — click one in the office', '從辦公室裡的東西複製顏色：點一下那個東西'],
  ['Reset to default', '回到預設'],
]);
texts(W('components/ui/ColorPicker.tsx'), [['Colorize', '上色'], ['Copy', '複製'], ['Reset', '重設']]);
lits(W('components/TerminalHideRibbon.tsx'), [['Hide terminal', '收起終端機']]);
lits(W('components/TerminalDrawer.tsx'), [['Drag to resize', '拖曳調整大小']]);
lits(W('components/LaunchDrawer.tsx'), [['Edit directory', '編輯資料夾']]);
texts(W('components/LaunchDrawer.tsx'), [['+ Directory', '＋ 資料夾']]);
raw(W('components/LaunchDrawer.tsx'), 'aria-label={`Edit ${pencil.directory.name}`}', 'aria-label={`編輯 ${pencil.directory.name}`}');
lits(W('components/DirectoryModal.tsx'), [
  ['Edit Directory', '編輯資料夾'], ['Add Directory', '加入資料夾'], ['Project name', '專案名稱'],
]);
texts(W('components/DirectoryModal.tsx'), [
  ['Name', '名稱'], ['Path', '路徑'], ['Recent working directories', '最近用過的資料夾'], ['Areas', '區域'], ['Delete', '從清單移除'], ['Cancel', '取消'], ['Save', '儲存'],
]);
lits(W('components/DirectoryCharactersField.tsx'), [
  ['Priority', '依序'], ['Random', '隨機'], ['Remove', '移除'], ['Add a default character', '加入預設角色'],
  ['None: agents launched here wear a random character no one is wearing.', '沒有設定：這裡開的員工會隨機穿上沒人穿的角色。'],
]);
texts(W('components/DirectoryCharactersField.tsx'), [['Characters', '角色']]);
lits(W('components/DirectoryCharacterStrip.tsx'), [['Show all', '全部顯示']]);
raw(W('components/DirectoryCharacterStrip.tsx'), 'aria-label={`Launch as ${label} in ${directory.name}`}', 'aria-label={`用 ${label} 的外型在 ${directory.name} 開員工`}');
raw(W('components/DirectoryCharacterStrip.tsx'), 'title={`Launch as ${label}`}', 'title={`用 ${label} 的外型開員工`}');
lits(W('components/CharacterPicker.tsx'), [['Add a new character', '新增角色'], ['Edit character', '編輯角色']]);
texts(W('components/CharacterPicker.tsx'), [['New', '新增']]);
raw(W('components/CharacterPicker.tsx'), 'aria-label={`Launch as ${label}`}', 'aria-label={`用 ${label} 的外型開員工`}');
raw(W('components/CharacterPicker.tsx'), 'aria-label={`Edit ${label}`}', 'aria-label={`編輯 ${label}`}');
texts(W('components/LoadingScene.tsx'), [['Loading the office', '辦公室載入中']]);
lits(W('components/MobileAgentBar.tsx'), [['Launch agent', '開一位 AI 員工'], ['Terminal unavailable', '這個版本只看不開'], ['Roster', '角色'], ['Hide roster', '收起角色']]);
// 手機版（窄視窗）只看不開時：＋ 改成打開「要看的資料夾」清單，點資料夾是改名或移除。
{
  const M = W('components/MobileAgentBar.tsx');
  raw(M, 'onClick={canLaunch ? menus.openDrawer : undefined}', 'onClick={menus.openDrawer}');
  raw(M, 'disabled={!canLaunch}', 'aria-label={canLaunch ? undefined : "選要看的資料夾"}');
  raw(M, "(launchUnavailableReason ?? '這個版本只看不開')", "('選要看的資料夾：' + (launchUnavailableReason ?? '這個版本只看不開'))");
  raw(M, 'cursor-default opacity-(--btn-disabled-opacity)', 'cursor-pointer');
  raw(M, 'directories={directories}', 'directories={canLaunch ? directories : directories.filter((d) => d.source === "user")}');
  raw(M, 'pick={menus.pendingPick}',
    'pick={canLaunch ? menus.pendingPick : { palette: 0, heading: <span style={{ display: "block", maxWidth: "16em", whiteSpace: "normal" }}>辦公室只顯示這些資料夾裡的對話。點資料夾可以改名或移除。</span> }}');
  raw(M, 'onLaunchDirectory(directory, palette);', 'if (canLaunch) onLaunchDirectory(directory, palette);\n              else onEditDirectory(directory);');
}
texts(W('components/MobileTerminalPage.tsx'), [['No agent terminals yet', '還沒有終端機'], ['Tap + in the bar below to launch one', '這個版本只看不開']]);

lits(W('conversations/ConversationList.tsx'), [['Loading…', '載入中…'], ['No Directories yet.', '還沒有資料夾。']]);
texts(W('conversations/ConversationList.tsx'), [
  ['See all', '全部'], ['Recent', '最近'], ['No conversations', '沒有對話'], ['By Directory', '依資料夾'], ['Search conversations', '搜尋對話'],
]);
raw(W('conversations/ConversationList.tsx'), 'title={agentId !== undefined ? `Go to "${title}"` : `Resume "${title}"`}',
  'title={agentId !== undefined ? `前往「${title}」` : `接續「${title}」`}');
lits(W('conversations/ConversationSearch.tsx'), [
  ['Conversations', '對話'], ['Search conversations', '搜尋對話'], ['Search every Directory', '搜尋所有資料夾'],
  ['No conversation matches.', '找不到符合的對話。'], ['No conversations yet.', '還沒有對話。'],
]);
texts(W('conversations/ConversationSearch.tsx'), [['Loading more…', '載入更多…']]);
lits(W('conversations/ConversationSidebar.tsx'), [['Recent conversations', '最近的對話']]);
texts(W('conversations/ConversationSidebar.tsx'), [['Settings', '設定']]);

lits(W('mobile/MobileMenu.tsx'), [['Menu', '選單'], ['Conversations', '對話'], ['Close menu', '關閉選單']]);
texts(W('mobile/MobileMenu.tsx'), [['Settings', '設定']]);
lits(W('mobile/MobileShell.tsx'), [['Show terminal', '顯示終端機'], ['Show office', '顯示辦公室']]);

lits(W('music/MusicPlayer.tsx'), [
  ['Pause music', '暫停音樂'], ['Play music', '播放音樂'], ['Next tune', '下一首'], ['Music settings', '音樂設定'],
  ['Mood and song code', '曲風和歌曲代碼'], ['Show music player', '顯示音樂播放器'],
]);
texts(W('music/MusicPlayer.tsx'), [['Swipe up for music', '往上滑打開音樂']]);
lits(W('music/RadioSettingsPanel.tsx'), [['Copied', '已複製'], ['Copy', '複製'], ['Paste a song code', '貼上歌曲代碼'], ['Song code to play', '要播放的歌曲代碼']]);
texts(W('music/RadioSettingsPanel.tsx'), [
  ['Mood', '曲風'], ['Song code', '歌曲代碼'], ['Play', '播放'],
  ['Not a song code. They look like TOWN-5-8F3A21C0.', '這不是歌曲代碼，格式像 TOWN-5-8F3A21C0。'],
  ['Bring it back from Settings.', '之後可以從「設定」叫回來。'], ['Hide player', '收起播放器'],
]);
lits(W('music/VolumeControl.tsx'), [['Music volume', '音量'], ['Mute music', '靜音'], ['Unmute music', '取消靜音'], ['Mute', '靜音'], ['Unmute', '取消靜音']]);

lits(W('office/editor/EditorToolbar.tsx'), [
  ['Place furniture', '擺家具'], ['Paint floor tiles', '鋪地板'], ['Paint walls (click to toggle)', '畫牆壁（點一下切換）'], ['Place pets', '放寵物'],
  ["Define folder-bound areas — agents spawn in their folder's area", '畫區域並對應資料夾：員工會坐在自己資料夾的區域'],
  ['Erase tiles to void', '擦掉格子'], ['Copy floor pattern + color from existing tile', '複製地板的花色'], ['Adjust floor color', '調整地板顏色'],
  ['Adjust wall color', '調整牆壁顏色'], ['Paint carpets', '鋪地毯'], ['Adjust color for new furniture', '調整新家具的顏色'],
  ['Copy carpet variant + colors from existing tile (P)', '複製地毯的樣式和顏色（P）'], ['Copy furniture type from placed item', '複製已擺好的家具'],
  ['Area name…', '區域名稱…'], ['Add a new Area', '新增區域'], ['Area color', '區域顏色'], ['Remove area', '移除區域'],
  ['Unmap folder', '取消對應資料夾'], ['All folders already mapped', '所有資料夾都已對應'], ['Map a folder…', '對應一個資料夾…'],
]);
texts(W('office/editor/EditorToolbar.tsx'), [
  ['Furniture', '家具'], ['Floor', '地板'], ['Walls', '牆壁'], ['Pets', '寵物'], ['Areas', '區域'], ['Erase', '擦除'], ['Copy', '複製'], ['Color', '顏色'],
  ["Paint areas on the map, then assign workspace folders. Agents will sit in their folder's area.", '在地圖上畫出區域，再對應資料夾。員工會坐在自己資料夾的區域。'],
  ['No areas yet — add one above', '還沒有區域：在上面新增'], ['Carpet', '地毯'], ['Main', '主色'], ['Accent', '強調色'], ['Contrast', '對比'],
  ['Add Area', '新增區域'], ['No folders mapped', '還沒有對應資料夾'], ['Add folder…', '加入資料夾…'],
]);
raw(W('office/editor/EditorToolbar.tsx'), 'title={`${area.label} — double-click to rename`}', 'title={`${area.label}：按兩下改名`}');

lits(W('characters/ui/CharactersView.tsx'), [['History', '紀錄'], ['Close characters', '關閉角色編輯'], ['Unsaved changes', '還沒儲存']]);
texts(W('characters/ui/CharactersView.tsx'), [
  ['Loading characters…', '角色載入中…'], ["Your changes to the characters aren't saved. Save them before closing?", '角色的修改還沒儲存，要先存起來再關閉嗎？'],
  ['Keep editing', '繼續編輯'], ['Discard', '不要了'], ['Save', '儲存'],
]);
lits(W('characters/ui/SaveButton.tsx'), [['No unsaved changes', '沒有要儲存的修改'], ['Save', '儲存'], ['Saved', '已儲存']]);
lits(W('characters/ui/Roster.tsx'), [
  ['New random', '隨機新角色'], ['Add a new character with random clothes, hair and colours', '新增一個衣服、髮型、顏色都隨機的角色'],
  ['Re-roll the character you are editing', '重新隨機產生這個角色'], ['Save PNG', '存成 PNG'],
  ['Save the character you are editing as a single sprite sheet', '把這個角色存成一張圖'], ['Save config', '存成設定檔'],
  ['Load config', '載入設定檔'], ['Add characters from saved .json config files', '從 .json 設定檔加入角色'],
  ['Undo (⌘Z)', '復原（⌘Z）'], ['Redo (⇧⌘Z)', '重做（⇧⌘Z）'], ['Roster', '角色'], ['Name', '名稱'],
  ["Save every character's sheet and config in one .zip", '把全部角色存成一個 .zip'],
  ['Character actions', '角色動作'], ['Remove', '移除'], ['Tap to confirm', '再點一次確認'], ['Add a new character', '新增角色'],
  ["Edit this character's sheet frame by frame", '一格一格編輯這個角色'],
  ['Done', '完成'], ['Edit', '編輯'], ['More actions', '更多動作'],
]);
texts(W('characters/ui/Roster.tsx'), [
  ['Undo', '復原'], ['Redo', '重做'], ['Roster', '角色'], ['+ New character', '＋ 新角色'], ['Save roster .zip', '全部存成 .zip'],
  ['Name', '名稱'], ['New', '新增'], ['More', '更多'],
]);
lits(W('characters/ui/Stage.tsx'), [
  ['Animated preview', '動畫預覽'], ['Sprite sheet that will be exported. Click a frame to edit it.', '會匯出的角色圖。點一格就能編輯。'],
  ['Click a frame to edit it pixel by pixel', '點一格就能逐點編輯'], ['Tap a frame to edit it pixel by pixel', '點一格就能逐點編輯'],
  ['Click a frame to edit it', '點一格就能編輯'], ['Preview', '預覽'], ['Animation', '動作'], ['Facing', '方向'], ['Close characters', '關閉角色編輯'],
]);
lits(W('characters/ui/Wardrobe.tsx'), [['Underwear', '內衣'], ['None', '無'], ['Underwear colour', '內衣顏色'], ['Wardrobe', '衣櫃']]);
texts(W('characters/ui/Wardrobe.tsx'), [['Shape', '樣式']]);
lits(W('characters/ui/ColorPanel.tsx'), [
  ['Colorize sets an absolute hue and saturation instead of shifting the original colours', '上色會直接指定色相和飽和度，不是在原本的顏色上調整'],
  ['Colorize', '上色'], ['As drawn', '原本的顏色'], ['Custom colour', '自訂顏色'], ['Colour on', '顏色'],
]);
texts(W('characters/ui/ColorPanel.tsx'), [['Contrast', '對比']]);
lits(W('characters/ui/ItemTools.tsx'), [['New item name', '新配件名稱'], ['Item name', '配件名稱'], ['Tap again', '再點一次'], ['Click again to delete it everywhere', '再點一次，所有角色的這個配件都會刪掉']]);
texts(W('characters/ui/ItemTools.tsx'), [['Item', '配件'], ['Export PNG', '匯出 PNG'], ['Import PNG', '匯入 PNG'], ['Save as new item', '存成新配件']]);
lits(W('characters/ui/PixelEditor.tsx'), [
  ['Pencil', '畫筆'], ['Paint pixels of this piece.', '在這個部位上畫點。'], ['Remove this piece’s pixels so whatever is underneath shows.', '擦掉這個部位的點，露出下面的東西。'],
  ['Put pixels back to the generated piece.', '把點恢復成原本的樣子。'], ['Pick colour', '取色'], ['Click one of this piece’s pixels to paint with its colour.', '點這個部位的一個點，用它的顏色來畫。'],
  ['Back to the sheet', '回到角色圖'], ['Piece to edit', '要編輯的部位'], ['Frame being edited', '正在編輯的格子'], ['Tool', '工具'],
  ['This piece’s colours', '這個部位的顏色'], ['Fade other pieces', '淡化其他部位'], ['Show this piece in front', '把這個部位放到最前面'],
  ['Clear frame', '清空這格'], ['Clear this frame', '清空這一格'], ['Tap again', '再點一次'], ['Click again to confirm', '再點一次確認'],
  ['Clear piece', '清空部位'], ['Clear all edits to this piece', '清掉這個部位的所有修改'],
]);
texts(W('characters/ui/PixelEditor.tsx'), [
  ['Frame', '格子'], ['Sheet', '角色圖'], ['Done', '完成'], ['Custom', '自訂'], ['Undo', '復原'], ['Redo', '重做'],
  ['These are the piece’s own colours. Everything you paint follows the piece’s colour sliders, so recolouring later still works.', '這些是這個部位自己的顏色。畫上去的點會跟著部位的顏色滑桿變化，之後換顏色也沒問題。'],
  ['Edits apply to this character only and to this one frame. Walking, typing and reading frames are separate, and the left-facing frames reuse the right-facing ones mirrored.', '修改只影響這個角色的這一格。走路、打字、看書是不同的格子；朝左的格子是朝右的鏡像。'],
]);

lits(W('constants.ts'), [['Arrow keys', '方向鍵'], ['Paste into the terminal:', '貼到終端機：']]);
lits(W('usage/UsageBars.tsx'), [['Weekly', '每週'], ['5-hour', '5 小時']]);
lits(W('usage/usageBarView.ts'), [['Updated just now', '剛剛更新']]);
raw(W('usage/usageBarView.ts'), '`Updates once a ${providerName} session replies`', '`${providerName} 對話回覆後就會更新`');
raw(W('usage/usageBarView.ts'), '`Updated ${formatDuration(age)} ago`', '`${formatDuration(age)}前更新`');
raw('webview-ui/index.html', '<html lang="en">', '<html lang="zh-Hant-TW">', 'any');

// 角色編輯器的部位名稱、家具分類（只用在畫面上，不是程式判斷用的代號）。
for (const [en, zh] of [
  ['Body', '身體'], ['Skin', '膚色'], ['Eyes', '眼睛'], ['Lashes', '睫毛'], ['Hair', '頭髮'], ['Colour', '顏色'],
  ['Top', '上衣'], ['Jacket', '外套'], ['Pants', '褲子'], ['Shoes', '鞋子'], ['Outfit', '連身服'], ['Tie', '領帶'],
  ['Hat', '帽子'], ['Accessories', '配件'], ['Under bottom', '內層下身'], ['Under top', '內層上衣'], ['Iris', '瞳孔'],
  ['Lanyard', '識別證掛繩'], ['Necklace', '項鍊'], ['Wristband', '手環'], ['Earrings', '耳環'], ['Beard', '鬍子'],
  ['Glasses', '眼鏡'], ['Shades on hair', '頭上墨鏡'], ['Sunglasses on hair', '頭上的太陽眼鏡'],
  ['Plain', '一般'], ['Lidded', '半閉'], ['Stern', '嚴肅'], ['Closed', '閉眼'],
  ['Eyes without the lash flick', '眼尾沒有睫毛'], ['A lash flick at the outer corner of each eye', '眼尾有一撇睫毛'],
  ['Heavy lids half over the eyes', '眼皮垂下蓋住一半'], ['Brows drawn low over the eyes', '眉毛壓低'],
  ['Eyes shut, a lid line in the lashes colour', '閉上眼睛，用睫毛顏色畫一條眼皮線'],
]) {
  apply(W('characters/slots.ts'), new RegExp(`((?:label|title): )'${esc(en)}'`, 'g'), (_m, k) => `${k}'${zh}'`, `部位「${en}」`, 'any');
}
lits(W('office/layout/furnitureCatalog.ts'), [
  ['Desks', '桌子'], ['Chairs', '椅子'], ['Storage', '收納'], ['Tech', '電器'], ['Decor', '裝飾'], ['Wall', '牆面'], ['Misc', '其他'],
]);
lit(W('characters/ui/PixelEditor.tsx'), 'Eraser', '橡皮擦', 2);
lit(W('characters/ui/PixelEditor.tsx'), 'Restore', '還原', 2);
lit(W('characters/ui/PixelEditor.tsx'), 'Pick', '取色');
lits(W('characters/ui/Roster.tsx'), [
  ['Duplicate', '複製一份'], ['Randomize', '重新隨機'],
  ["Save this character's settings (parts, colours, pixel edits) as a .json file you can load back later",
    '把這個角色的設定（部位、顏色、畫過的點）存成 .json，之後可以再載入'],
]);
text(W('App.tsx'), 'Rotate (R)', '旋轉（R）');

// ── 6b. 把 fastify 一起打包進 cli.js，學生不用另外裝套件 ─────
raw('esbuild.js', `    outfile: 'dist/cli.js',
    external: [
      'fastify',
      '@fastify/websocket',
      '@fastify/static',
      '@fastify/cors',
`, `    outfile: 'dist/cli.js',
    external: [
      // 繁中版：fastify 一起打包，下載包不附 node_modules。
`);

// ── 7. 測試跟著改 ───────────────────────────────────────────
const CT = 'server/__tests__/consentCopy.test.ts';
const CT_MAP = [
  ["'your existing settings are kept'", "'你原本的設定都會保留'"],
  ["'tool names and tool inputs'", "'用了什麼工具、工具的內容'"],
  ["'Settings → Instant Detection (Hooks)'", "'設定 → 即時偵測（Hooks）'"],
  ["'adds hooks'", "'即時偵測」（hooks）'"],
  ['} Claude Code events`', '} 個 Claude Code 事件`'],
];
for (const [a, b] of CT_MAP) raw(CT, a, b, 'any');
// 拿掉略過權限：對應的測試一起改。
raw('server/__tests__/standaloneAgentLauncher.test.ts',
  "    expect(harness.spawnArgs[0].args).toContain('--dangerously-skip-permissions');",
  "    expect(harness.spawnArgs[0].args).not.toContain('--dangerously-skip-permissions');");
raw('server/__tests__/clientMessageHandler.test.ts',
  "    expect(spawnArgs[1]).toContain('--dangerously-skip-permissions');",
  "    expect(spawnArgs[1]).not.toContain('--dangerously-skip-permissions');");
// 工作空間用量的訊息多帶了實際模型。
raw('server/__tests__/contextUsage.test.ts',
  `        contextTokens: 50_002,
        maxContextTokens: DEFAULT_MAX_CONTEXT_TOKENS,
      },`,
  `        contextTokens: 50_002,
        maxContextTokens: DEFAULT_MAX_CONTEXT_TOKENS,
        model: 'claude-opus-5',
      },`);
const UT = 'webview-ui/test/usageBarView.test.ts';
raw(UT, "      'Updates once a Claude Code session replies',", "      'Claude Code 對話回覆後就會更新',");
raw(UT, ".toBe('Updated just now');", ".toBe('剛剛更新');");
raw(UT, ".toBe('Updated 12m ago');", ".toBe('12m前更新');");

// ── 寫入 ───────────────────────────────────────────────────
if (problems.length) {
  console.error(`有 ${problems.length} 條規則對不上，沒有寫入任何檔案：`);
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
for (const [rel, t] of files) if (t != null) fs.writeFileSync(path.join(ROOT, rel), t);
for (const [src, dst] of NEW_FILES) fs.copyFileSync(path.join(HERE, src), path.join(ROOT, dst));
console.log(`完成：改了 ${files.size} 個檔案，新增 ${NEW_FILES.length} 個檔案。`);
