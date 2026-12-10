# -*- coding: utf-8 -*-
"""停止正在唸的語音（老闆一送出新訊息，Claude Code 的 UserPromptSubmit hook 就會呼叫這支程式）。語音朗讀包通用版。

只關掉記錄在 speaking.pid 裡、而且確實是 Python 的那個程式，不會誤關別的程式。
不印任何東西（這個 hook 印出的文字會被加進對話裡）。
"""
import os, sys, signal, subprocess, tempfile

TMP = os.path.join(tempfile.gettempdir(), "ai_company_voice")
PID_FILE = os.path.join(TMP, "speaking.pid")
WHO_FILE = os.path.join(TMP, "speaking.who")


def is_python(pid):
    try:
        if sys.platform == "win32":
            out = subprocess.run(["tasklist", "/FI", f"PID eq {pid}", "/FO", "CSV", "/NH"],
                                 capture_output=True, text=True, creationflags=0x08000000).stdout
        else:
            out = subprocess.run(["ps", "-p", str(pid), "-o", "comm="], capture_output=True, text=True).stdout
        return "python" in out.lower()
    except Exception:
        return False


def stop():
    try:
        with open(PID_FILE) as f:
            pid = int(f.read().strip())
    except Exception:
        pid = None
    if pid and pid != os.getpid() and is_python(pid):
        try:
            os.kill(pid, signal.SIGTERM)
        except Exception:
            pass
    for p in (PID_FILE, WHO_FILE):
        try:
            os.remove(p)
        except Exception:
            pass


if __name__ == "__main__":
    try:
        sys.stdin.read()
    except Exception:
        pass
    stop()
    sys.exit(0)
