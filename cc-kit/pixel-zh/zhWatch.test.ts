import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/fileWatcher.js', () => ({
  untrackProjectDir: vi.fn(),
  setDirectoryNameResolver: vi.fn(),
}));

import { setDirectoryNameResolver, untrackProjectDir } from '../src/fileWatcher.js';
import {
  resetZhWatchForTest,
  zhDirectoryName,
  zhWatchPrune,
  zhWatchStart,
  zhWatchSync,
} from '../src/zhWatch.js';

function fakeHost() {
  const watched: string[] = [];
  return {
    watched,
    host: {
      sessionDirOf: (p: string) => (p ? `C:\\sessions\\${p}` : undefined),
      watch: (s: string) => {
        watched.push(s);
      },
    },
  };
}
const dir = (name: string, path = name) => ({ name, path });

afterEach(() => {
  resetZhWatchForTest();
  vi.mocked(untrackProjectDir).mockClear();
  vi.mocked(setDirectoryNameResolver).mockClear();
});

describe('繁中版：只監控清單裡的資料夾', () => {
  it('加入的資料夾才監控，同一個不重複', () => {
    const f = fakeHost();
    zhWatchStart(f.host);
    expect(zhWatchSync([dir('小丘烘焙'), dir('小丘烘焙')])).toBe(1);
    expect(f.watched).toEqual(['C:\\sessions\\小丘烘焙']);
    expect(zhWatchSync([dir('小丘烘焙'), dir('霧山茶屋')])).toBe(2);
    expect(f.watched).toEqual(['C:\\sessions\\小丘烘焙', 'C:\\sessions\\霧山茶屋']);
  });

  it('從清單移除就停止監控', () => {
    const f = fakeHost();
    zhWatchStart(f.host);
    zhWatchSync([dir('A'), dir('B')]);
    expect(zhWatchSync([dir('A')])).toBe(1);
    expect(untrackProjectDir).toHaveBeenCalledWith('C:\\sessions\\B');
    expect(untrackProjectDir).toHaveBeenCalledTimes(1);
  });

  it('還沒啟動時什麼都不做', () => {
    expect(zhWatchSync([dir('A')])).toBe(0);
    expect(untrackProjectDir).not.toHaveBeenCalled();
  });

  it('算不出紀錄資料夾的路徑就略過', () => {
    const f = fakeHost();
    zhWatchStart(f.host);
    expect(zhWatchSync([dir('空的', '')])).toBe(0);
    expect(f.watched).toEqual([]);
  });

  it('小人頭上用清單上取的名字；不在清單上的不給名字', () => {
    const f = fakeHost();
    zhWatchStart(f.host);
    zhWatchSync([dir('小丘烘焙', 'bakery')]);
    expect(zhDirectoryName('c:/sessions/BAKERY/')).toBe('小丘烘焙');
    expect(zhDirectoryName('C:\\sessions\\other')).toBeUndefined();
    const resolver = vi.mocked(setDirectoryNameResolver).mock.calls[0][0];
    expect(resolver({ projectDir: 'C:\\sessions\\bakery' })).toBe('小丘烘焙');
    zhWatchSync([]);
    expect(zhDirectoryName('C:\\sessions\\bakery')).toBeUndefined();
  });

  it('名單一變動就請走名單外的小人；沒給 prune 也不會出錯', () => {
    const f = fakeHost();
    const prune = vi.fn(() => 2);
    zhWatchStart({ ...f.host, prune });
    expect(prune).toHaveBeenCalledTimes(1);
    zhWatchSync([dir('A')]);
    expect(prune).toHaveBeenCalledTimes(2);
    expect(zhWatchPrune()).toBe(2);
    resetZhWatchForTest();
    expect(zhWatchPrune()).toBe(0);
    zhWatchStart(f.host);
    expect(zhWatchPrune()).toBe(0);
  });
});
