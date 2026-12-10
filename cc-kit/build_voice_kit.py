# -*- coding: utf-8 -*-
"""打包「語音朗讀包.zip」：先跑測試，再把 cc-kit/voice-kit/ 的 讀我.txt 和 voice-setup/ 包成一個 zip。

用法：python cc-kit/build_voice_kit.py
zip 裡的頂層資料夾是「語音朗讀包/」，裡面是 讀我.txt 和 voice-setup/（一個 Claude Code skill）。
"""
import os, sys, subprocess, zipfile, py_compile

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, "voice-kit")
OUT = os.path.join(HERE, "語音朗讀包.zip")
TOP = "語音朗讀包"
FIXED_TIME = (2026, 12, 10, 0, 0, 0)


def main():
    for f in ("speak.py", "stop_speaking.py", "setup_voice.py"):
        py_compile.compile(os.path.join(SRC, "voice-setup", "scripts", f), doraise=True)
    env = dict(os.environ, PYTHONIOENCODING="utf-8")
    r = subprocess.run([sys.executable, "-X", "utf8", "-W", "ignore", "-m", "unittest", "test_voice.py"],
                       cwd=SRC, env=env)
    if r.returncode != 0:
        sys.exit("測試沒過，不打包。")
    files = [os.path.join(SRC, "讀我.txt")]
    for root, dirs, names in os.walk(os.path.join(SRC, "voice-setup")):
        dirs[:] = sorted(d for d in dirs if d != "__pycache__")
        files += [os.path.join(root, n) for n in sorted(names) if not n.endswith(".pyc")]
    with zipfile.ZipFile(OUT, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            arc = TOP + "/" + os.path.relpath(f, SRC).replace(os.sep, "/")
            info = zipfile.ZipInfo(arc, FIXED_TIME)
            info.compress_type = zipfile.ZIP_DEFLATED
            info.flag_bits |= 0x800  # 檔名用 UTF-8，Windows 解壓縮中文才不會變亂碼
            z.writestr(info, open(f, "rb").read())
    print(f"完成：{os.path.basename(OUT)}，{len(files)} 個檔案，{os.path.getsize(OUT) // 1024} KB")


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
