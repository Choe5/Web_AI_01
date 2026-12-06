// 非官方繁中版新增：只看不開模式（--no-terminal）的「資料夾」按鈕。
// 原版把「＋ 資料夾」放在開員工的抽屜裡，只看不開時那顆按鈕停用，學生就加不了資料夾。
// 這裡另外放一顆按鈕，打開同一個抽屜：列出要看的資料夾，點一下可以改名或移除。
// 辦公室只顯示這些資料夾裡的對話（伺服器端見 zhWatch.ts）。
import { useEffect, useRef, useState } from 'react';

import type { Directory } from '../hooks/useExtensionMessages.js';
import { LaunchDrawer } from './LaunchDrawer.js';
import { Button } from './ui/Button.js';

interface ZhWatchFoldersProps {
  directories: Directory[];
  onAddDirectory: () => void;
  onEditDirectory: (directory: Directory) => void;
  className?: string;
}

export function ZhWatchFolders({
  directories,
  onAddDirectory,
  onEditDirectory,
  className = '',
}: ZhWatchFoldersProps) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const userDirs = directories.filter((d) => d.source === 'user');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    const onDown = (e: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
    };
  }, [open]);

  const heading =
    userDirs.length > 0
      ? '辦公室只顯示這些資料夾裡的對話。點資料夾可以改名或移除。'
      : '還沒加資料夾：按「＋ 資料夾」加入你的公司資料夾。';

  return (
    <div ref={boxRef} className="relative">
      <Button
        variant={open ? 'active' : 'default'}
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title="選要看的資料夾：辦公室只顯示這些資料夾裡的對話"
        className={className}
        icon="plus"
      >
        {userDirs.length > 0 ? `資料夾（${userDirs.length}）` : '資料夾'}
      </Button>
      <LaunchDrawer
        isOpen={open}
        directories={userDirs}
        pick={{
          palette: 0,
          // 說明文字折行，抽屜才不會比窄視窗還寬。
          heading: <span style={{ display: 'block', maxWidth: '16em', whiteSpace: 'normal' }}>{heading}</span>,
        }}
        onSelect={(d) => {
          setOpen(false);
          onEditDirectory(d);
        }}
        onAddDirectory={() => {
          setOpen(false);
          onAddDirectory();
        }}
        onEditDirectory={(d) => {
          setOpen(false);
          onEditDirectory(d);
        }}
      />
    </div>
  );
}
