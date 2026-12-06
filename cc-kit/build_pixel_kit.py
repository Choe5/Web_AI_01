"""建置「像素辦公室-繁中版.zip」（Pixel Agents 非官方繁體中文版）。

用法：python cc-kit/build_pixel_kit.py [原始碼工作資料夾]
  預設工作資料夾：~/Documents/pixel-agents-zh（不存在就從 GitHub clone v1.6.0）。
  需要 git、Node.js 20 以上、npm。加 --test 會先跑原始碼的測試。

流程：還原工作資料夾 → node pixel-zh/apply.mjs → npm ci → 建置 → 組 zip。
"""
import json
import os
import pathlib
import shutil
import subprocess
import sys
import zipfile

HERE = pathlib.Path(__file__).resolve().parent
ZH = HERE / 'pixel-zh'
OUT = HERE / '像素辦公室-繁中版.zip'
REPO = 'https://github.com/pixel-agents-hq/pixel-agents.git'
TAG = 'v1.6.0'
TOP = 'PixelOffice'  # 英文資料夾名：Node 22.3～22.13 在 Windows 中文路徑會當掉
NEW_FILES = ['server/src/roleTitles.ts', 'webview-ui/src/zhStatus.ts', 'server/__tests__/roleTitles.test.ts',
             'server/src/zhWatch.ts', 'server/__tests__/zhWatch.test.ts',
             'webview-ui/src/components/zhWatchFolders.tsx',
             'server/src/zhSession.ts', 'server/__tests__/zhSession.test.ts',
             'server/__tests__/zhPrune.test.ts']


def run(cmd, cwd, env=None):
    print('>', ' '.join(cmd))
    subprocess.run(cmd, cwd=cwd, check=True, shell=(os.name == 'nt'), env=env)


def prepare(src: pathlib.Path):
    if not src.exists():
        run(['git', 'clone', '--depth', '1', '--branch', TAG, REPO, str(src)], cwd=HERE)
    run(['git', 'checkout', '--', '.'], cwd=src)
    for rel in NEW_FILES:
        (src / rel).unlink(missing_ok=True)
    run(['node', str(ZH / 'apply.mjs'), '.'], cwd=src)
    if not (src / 'node_modules').exists():
        run(['npm', 'ci', '--no-audit', '--no-fund'], cwd=src)
    # 套件鎖定檔可能不含這台電腦的 rolldown 原生模組，缺了就補裝（不寫進鎖定檔）。
    ver = json.loads((src / 'node_modules/rolldown/package.json').read_text(encoding='utf-8'))['version']
    plat = {'win32': 'win32-x64-msvc', 'darwin': 'darwin-arm64', 'linux': 'linux-x64-gnu'}[sys.platform]
    if not (src / f'node_modules/@rolldown/binding-{plat}').exists():
        run(['npm', 'i', '--no-save', '--no-audit', '--no-fund', f'@rolldown/binding-{plat}@{ver}'], cwd=src)
    run(['npm', 'run', 'asyncapi:generate'], cwd=src)
    run(['node', 'esbuild.js', '--production'], cwd=src)
    run(['npm', 'run', 'build:webview'], cwd=src)
    if '--test' in sys.argv:
        run(['npx', 'vitest', 'run'], cwd=src / 'webview-ui')
        env = dict(os.environ, NODE_OPTIONS='--experimental-require-module')
        run(['npx', 'vitest', 'run', '__tests__/roleTitles.test.ts', '__tests__/zhWatch.test.ts', '__tests__/zhSession.test.ts', '__tests__/zhPrune.test.ts',
             '__tests__/agentRuntime.test.ts',
             '__tests__/claude.test.ts', '__tests__/consentCopy.test.ts', '__tests__/hookEventHandler.test.ts',
             '__tests__/contextUsage.test.ts', '__tests__/agentActivityResend.test.ts',
             '__tests__/fileStateAdapter.test.ts'], cwd=src / 'server', env=env)


def dep_tree(src: pathlib.Path, roots):
    """正式依賴（含間接依賴）的套件資料夾。"""
    seen, stack, out = set(), list(roots), []
    while stack:
        name = stack.pop()
        if name in seen:
            continue
        seen.add(name)
        d = src / 'node_modules' / name
        pj = d / 'package.json'
        if not pj.exists():
            continue
        meta = json.loads(pj.read_text(encoding='utf-8'))
        out.append((name, meta.get('version', ''), meta.get('license', ''), d))
        stack.extend((meta.get('dependencies') or {}).keys())
    return sorted(out)


def third_party(src: pathlib.Path) -> str:
    roots = list(json.loads((src / 'package.json').read_text(encoding='utf-8'))['dependencies'])
    roots += list(json.loads((src / 'webview-ui/package.json').read_text(encoding='utf-8'))['dependencies'])
    parts = ['像素辦公室打包進來的第三方套件和授權', '=' * 40, '']
    for name, ver, lic, d in dep_tree(src, roots):
        parts.append(f'■ {name} {ver}（{lic}）')
        lf = next((p for p in sorted(d.iterdir()) if p.name.lower().startswith(('license', 'licence', 'copying'))), None)
        parts.append(lf.read_text(encoding='utf-8', errors='replace').strip() if lf else '（套件沒有附授權檔）')
        parts.append('')
    return '\n'.join(parts)


CMD_START = r'''@echo off
chcp 65001 >nul
title 像素辦公室
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 找不到 Node.js。請先到 https://nodejs.org 下載 LTS 版安裝，裝好後再雙擊一次。
  pause
  exit /b 1
)
node "app\check.cjs"
if errorlevel 1 (
  pause
  exit /b 1
)
echo 像素辦公室啟動中……瀏覽器會自動打開。這個視窗不要關，關掉辦公室就停止。
node "app\dist\cli.cjs" --no-terminal
pause
'''

CMD_REMOVE = r'''@echo off
chcp 65001 >nul
title 移除即時偵測
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo 找不到 Node.js，無法執行。
  pause
  exit /b 1
)
echo 正在把像素辦公室加在 Claude Code 設定裡的 hooks 和狀態列拿掉……
node "app\remove.cjs"
pause
'''

SH_START = '''#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "找不到 Node.js。請先到 https://nodejs.org 下載 LTS 版安裝，裝好後再雙擊一次。"
  read -r -p "按 Enter 關閉" _
  exit 1
fi
node "app/check.cjs" || { read -r -p "按 Enter 關閉" _; exit 1; }
echo "像素辦公室啟動中……瀏覽器會自動打開。這個視窗不要關，關掉辦公室就停止。"
node "app/dist/cli.cjs" --no-terminal
'''

SH_REMOVE = '''#!/bin/bash
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "找不到 Node.js，無法執行。"
  read -r -p "按 Enter 關閉" _
  exit 1
fi
echo "正在把像素辦公室加在 Claude Code 設定裡的 hooks 和狀態列拿掉……"
node "app/remove.cjs"
read -r -p "按 Enter 關閉" _
'''


FIXED_TIME = (2026, 12, 6, 0, 0, 0)


def add(zf, name, data: bytes, mode=0o644):
    zi = zipfile.ZipInfo(f'{TOP}/{name}', date_time=FIXED_TIME)
    zi.create_system = 3
    zi.external_attr = (0o100000 | mode) << 16
    zi.compress_type = zipfile.ZIP_DEFLATED
    zf.writestr(zi, data)


def build_zip(src: pathlib.Path):
    dist = src / 'dist'
    files = []  # (zip 內路徑, 內容, 權限)
    files.append(('讀我.txt', (ZH / '讀我.txt').read_bytes(), 0o644))
    files.append(('開啟像素辦公室.cmd', CMD_START.replace('\n', '\r\n').encode('utf-8'), 0o644))
    files.append(('移除即時偵測.cmd', CMD_REMOVE.replace('\n', '\r\n').encode('utf-8'), 0o644))
    files.append(('開啟像素辦公室.command', SH_START.encode('utf-8'), 0o755))
    files.append(('移除即時偵測.command', SH_REMOVE.encode('utf-8'), 0o755))
    files.append(('app/check.cjs', (ZH / 'check.cjs').read_bytes(), 0o644))
    files.append(('app/remove.cjs', (ZH / 'remove.cjs').read_bytes(), 0o644))
    files.append(('app/dist/cli.cjs', (dist / 'cli.js').read_bytes(), 0o644))
    files.append(('app/dist/uninstall.cjs', (dist / 'uninstall.js').read_bytes(), 0o644))
    for sub in ['hooks', 'webview', 'assets']:
        for p in sorted((dist / sub).rglob('*')):
            if p.is_file() and not p.name.endswith('.map'):
                files.append((f'app/dist/{p.relative_to(dist).as_posix()}', p.read_bytes(), 0o644))
    files.append(('授權/LICENSE-Pixel-Agents.txt', (src / 'LICENSE').read_bytes(), 0o644))
    files.append(('授權/修改說明.txt', (ZH / '修改說明.txt').read_bytes(), 0o644))
    files.append(('授權/人物圖素材.txt', (
        '人物圖以 JIK-A-4「Metro City Free Topdown Character Pack」為基礎繪製。\n'
        'https://jik-a-4.itch.io/metrocity-free-topdown-character-pack\n'
        '授權：CC0 1.0（作者表示不需要標示出處，這裡仍然註明）。\n').encode('utf-8'), 0o644))
    files.append(('授權/第三方套件.txt', third_party(src).encode('utf-8'), 0o644))
    tmp = OUT.with_suffix('.tmp')
    with zipfile.ZipFile(tmp, 'w') as zf:
        for name, data, mode in files:
            add(zf, name, data, mode)
    tmp.replace(OUT)
    size = OUT.stat().st_size / 1024 / 1024
    print(f'完成：{OUT.name}，{len(files)} 個檔案，{size:.1f} MB')


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    src = pathlib.Path(args[0]) if args else pathlib.Path.home() / 'Documents' / 'pixel-agents-zh'
    if '--zip-only' not in sys.argv:
        prepare(src)
    build_zip(src)
