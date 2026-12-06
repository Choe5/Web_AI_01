// 繁中版：只監控「資料夾」清單裡加入的資料夾。
//
// 原版關掉「顯示所有對話」時，只看伺服器啟動資料夾（也就是 PixelOffice 自己），
// 打開又會看到這台電腦上所有的對話。學生的電腦可能有私人或公司的對話，
// 所以預設關掉「顯示所有對話」，改成：清單裡加入哪些資料夾，就看哪些。
// 小人頭上的資料夾名稱，用學生在清單裡取的名字（例如「小丘烘焙」）。
// 這裡不呼叫任何 AI 模型，只決定要讀哪些對話紀錄資料夾。
import { readConfig } from './configPersistence.js';
import { setDirectoryNameResolver, untrackProjectDir } from './fileWatcher.js';

export interface ZhWatchHost {
  /** 專案資料夾 → Claude Code 存對話紀錄的資料夾（~/.claude/projects/…）。 */
  sessionDirOf(projectPath: string): string | undefined;
  /** 開始監控一個對話紀錄資料夾。 */
  watch(sessionDir: string): void;
  /** 拿掉辦公室裡不在名單上的對話小人（顯示所有對話打開時不拿）。回傳拿掉幾個。 */
  prune?(): number;
}

export interface ZhWatchDir {
  name: string;
  path: string;
}

const watched = new Set<string>();
const names = new Map<string, string>(); // 正規化的紀錄資料夾 → 清單上的名字
let host: ZhWatchHost | null = null;

const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();

/** 對話紀錄資料夾在清單上的名字；不在清單上就回傳 undefined。 */
export function zhDirectoryName(sessionDir?: string): string | undefined {
  return sessionDir ? names.get(norm(sessionDir)) : undefined;
}

/** 啟動時呼叫一次；之後資料夾有增減就呼叫 zhWatchSync()。 */
export function zhWatchStart(h: ZhWatchHost): void {
  host = h;
  setDirectoryNameResolver(({ projectDir }) => zhDirectoryName(projectDir));
  zhWatchSync();
}

/** 讓監控名單和清單裡的資料夾一致。回傳目前監控幾個資料夾。 */
export function zhWatchSync(dirs?: ZhWatchDir[]): number {
  if (!host) return watched.size;
  const list = dirs ?? readConfig().directories.map((d) => ({ name: d.name, path: d.path }));
  const want = new Set<string>();
  names.clear();
  for (const d of list) {
    const s = host.sessionDirOf(d.path);
    if (!s) continue;
    want.add(s);
    if (d.name) names.set(norm(s), d.name);
  }
  for (const s of want) {
    if (watched.has(s)) continue;
    host.watch(s);
    watched.add(s);
    console.log(`[像素辦公室] 開始監控：${s}`);
  }
  for (const s of [...watched]) {
    if (want.has(s)) continue;
    untrackProjectDir(s);
    watched.delete(s);
    console.log(`[像素辦公室] 停止監控：${s}`);
  }
  // 已經坐在辦公室裡、但資料夾被移出名單的小人，也一起請走。
  zhWatchPrune();
  return watched.size;
}

/**
 * 拿掉不在名單上的對話小人。用在三個時機：
 * 從名單移除資料夾後、重新啟動還原舊紀錄後、關掉「顯示所有對話」時。
 */
export function zhWatchPrune(): number {
  return host?.prune?.() ?? 0;
}

/** 測試用：清掉狀態。 */
export function resetZhWatchForTest(): void {
  watched.clear();
  names.clear();
  host = null;
}
