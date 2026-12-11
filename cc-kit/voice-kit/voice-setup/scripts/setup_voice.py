# -*- coding: utf-8 -*-
"""語音朗讀包的安裝小幫手（/voice-setup 會叫 Claude 用它；你也可以自己在終端機執行）。

用法（在公司資料夾裡執行，或加 --dir 公司資料夾）：
  python setup_voice.py check              看現況：Python、語音套件、角色卡、聲音設定
  python setup_voice.py install            把 speak.py、stop_speaking.py 放進 .claude/hooks，設定自動朗讀
  python setup_voice.py apply 設定檔.json   把老闆確認過的名字、聲音寫進角色卡和 voices.json
  python setup_voice.py test [--all] [--dry] [--no-play]   唸一句測試
  python setup_voice.py off | on           暫停／恢復朗讀
  python setup_voice.py uninstall          拿掉自動朗讀的設定（檔案留著）

改任何檔案之前，都會先備份到 .claude/hooks/備份/日期時間/。
"""
import sys, os, json, re, shutil, subprocess, time, argparse, filecmp


def _read(path, mode="r", **kw):
    """讀完就關檔。"""
    with open(path, mode, **kw) as f:
        return f.read()


SCRIPTS = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPTS)
import speak  # noqa: E402  讀角色卡的方法和 speak.py 共用，兩邊才不會認不同的人

HOOK_FILES = ["speak.py", "stop_speaking.py"]
VOICE_RE = re.compile(r"^[a-z]{2}-[A-Za-z]{2,}(?:-[a-z]+)?-[A-Za-z]+Neural$")
RATE_RE = re.compile(r"^[+-]\d{1,3}%$")
PITCH_RE = re.compile(r"^[+-]\d{1,3}Hz$")
NICK_LINE = r"^nickname:[^\r\n]*"  # 不能用 .*，它會吃掉 Windows 換行的 \r
NAME_LINE = r"^name:[^\r\n]*"
OFF_NOTE = "這個檔案存在時，這間公司的語音朗讀暫停。刪掉它（或執行 setup_voice.py on）就恢復。\n"
VOICES_NOTE = "語音朗讀包的聲音設定。assistant 是特助；staff 用角色卡代號對應員工。要換聲音請在 Claude Code 打 /voice-setup。"


def out(*a):
    print(*a, flush=True)


def paths(project):
    claude = os.path.join(project, ".claude")
    hooks = os.path.join(claude, "hooks")
    return {
        "claude": claude,
        "hooks": hooks,
        "agents": os.path.join(claude, "agents"),
        "settings": os.path.join(claude, "settings.local.json"),
        "voices": os.path.join(hooks, "voices.json"),
        "off": os.path.join(hooks, "voice-off"),
    }


class Backup:
    """同一次執行的備份都放在同一個「備份/日期時間」資料夾。"""

    def __init__(self, project):
        self.project = project
        self.dir = None

    def save(self, path):
        if not os.path.exists(path):
            return
        if self.dir is None:
            self.dir = os.path.join(paths(self.project)["hooks"], "備份", time.strftime("%Y%m%d-%H%M%S"))
        base = os.path.join(self.project, ".claude")
        inside = os.path.abspath(path).startswith(os.path.abspath(base) + os.sep)
        rel = os.path.relpath(path, base) if inside else os.path.basename(path)
        dest = os.path.join(self.dir, rel)
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        shutil.copy2(path, dest)


def python_cmd():
    return "python" if sys.platform == "win32" else "python3"


def hook_commands():
    py = python_cmd()
    return {
        "UserPromptSubmit": {"type": "command",
                             "command": py + ' "$CLAUDE_PROJECT_DIR/.claude/hooks/stop_speaking.py"', "timeout": 10},
        "Stop": {"type": "command", "command": py + ' "$CLAUDE_PROJECT_DIR/.claude/hooks/speak.py"',
                 "timeout": 600, "async": True},
    }


MARK = {"UserPromptSubmit": "hooks/stop_speaking.py", "Stop": "hooks/speak.py"}


def read_settings(path):
    if not os.path.exists(path):
        return {}
    try:
        data = json.loads(_read(path, encoding="utf-8-sig"))
    except Exception as e:
        raise SystemExit(f"讀不懂 {path}（不是正確的 JSON：{e}）。請先修好這個檔案，我不會覆蓋它。")
    if not isinstance(data, dict):
        raise SystemExit(f"{path} 的內容不是設定物件，我不會覆蓋它。")
    return data


def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        f.write("\n")


def has_hook(settings, event):
    for group in (settings.get("hooks") or {}).get(event) or []:
        for h in (group or {}).get("hooks") or []:
            if MARK[event] in str(h.get("command", "")).replace("\\", "/"):
                return True
    return False


# ---------- check ----------

def edge_installed():
    try:
        import edge_tts  # noqa: F401
        return True
    except Exception:
        return False


def cmd_check(project, args):
    p = paths(project)
    out(f"公司資料夾：{project}")
    out(f"Python：{sys.version.split()[0]}" + ("" if sys.version_info >= (3, 8) else "（太舊，需要 3.8 以上）"))
    out("微軟語音套件 edge-tts：" + ("已安裝" if edge_installed() else "還沒安裝（python -m pip install edge-tts）"))
    hook_state = []
    for f in HOOK_FILES:
        dst = os.path.join(p["hooks"], f)
        if not os.path.exists(dst):
            hook_state.append(f"{f} 還沒放")
        elif filecmp.cmp(dst, os.path.join(SCRIPTS, f), shallow=False):
            hook_state.append(f"{f} 是這個包的版本")
        else:
            old = _read(dst, encoding="utf-8", errors="replace")
            note = "（舊版，名字寫在程式裡）" if "STAFF = {" in old else ""
            hook_state.append(f"{f} 是別的版本{note}，安裝時會先備份再換掉")
    out("朗讀程式：" + "；".join(hook_state))
    try:
        s = read_settings(p["settings"])
        out("自動朗讀設定：" + ("已設定" if has_hook(s, "Stop") and has_hook(s, "UserPromptSubmit") else "還沒設定"))
    except SystemExit as e:
        out(f"自動朗讀設定：{e}")
    out("朗讀開關：" + ("暫停中（有 voice-off 檔案）" if os.path.exists(p["off"]) else "開"))
    voices = speak.load_voices(p["voices"])
    out("聲音設定 voices.json：" + ("有" if voices else "還沒有"))
    a = speak.voice_of(voices.get("assistant"), speak.DEFAULT_ASSISTANT)
    out(f"特助的聲音：{a['voice']} 語速 {a['rate']} 音高 {a['pitch']}")
    cards = speak.read_cards(project)
    if not cards:
        out("角色卡：.claude/agents/ 裡沒有角色卡。")
        return
    staff = voices.get("staff") if isinstance(voices.get("staff"), dict) else {}
    out(f"角色卡：{len(cards)} 張")
    out("| 代號 | 職稱 | 暱稱 | 全名 | 聲音 | 語速 | 音高 |")
    out("|---|---|---|---|---|---|---|")
    seen = {}
    for c in cards:
        v = staff.get(c["code"])
        if v:
            vv = speak.voice_of(v, a)
            key = (vv["voice"], vv["pitch"], vv["rate"])
            seen.setdefault(key, []).append(c["code"])
            vtxt = f"{vv['voice']} | {vv['rate']} | {vv['pitch']}"
        else:
            vtxt = "（未設定，會用特助的聲音） | | "
        out(f"| {c['code']} | {c['title']} | {c['nickname'] or '—'} | {c['fullname'] or '—'} | {vtxt} |")
    for d in [v for v in seen.values() if len(v) > 1]:
        out("注意：這幾位的聲音、語速、音高完全一樣，聽不出是誰：" + "、".join(d))
    for a_, b_ in close_voices(staff, a):
        out(f"提醒：{a_} 和 {b_} 用同一個聲音，音高差不到 5Hz，可能聽不太出來。")
    nicks = {}
    for c in cards:
        if c["nickname"]:
            nicks.setdefault(c["nickname"], []).append(c["code"])
    for n, codes in nicks.items():
        if len(codes) > 1:
            out(f"注意：暱稱「{n}」重複了：" + "、".join(codes))


def close_voices(staff, assistant):
    """同一個聲音、音高差不到 5Hz 的員工兩兩列出（完全一樣的另外提醒）。"""
    items = []
    for code, v in sorted(staff.items()):
        vv = speak.voice_of(v, assistant)
        try:
            items.append((code, vv["voice"], int(vv["pitch"][:-2]), vv["rate"]))
        except ValueError:
            continue
    pairs = []
    for i in range(len(items)):
        for j in range(i + 1, len(items)):
            x, y = items[i], items[j]
            if x[1] == y[1] and abs(x[2] - y[2]) < 5 and not (x[2] == y[2] and x[3] == y[3]):
                pairs.append((x[0], y[0]))
    return pairs


# ---------- install ----------

def cmd_install(project, args):
    p = paths(project)
    if not os.path.isdir(p["claude"]):
        raise SystemExit(f"{project} 裡沒有 .claude 資料夾。請在公司資料夾裡執行。")
    settings = read_settings(p["settings"])  # 先確認讀得懂，才開始動檔案
    bk = Backup(project)
    os.makedirs(p["hooks"], exist_ok=True)
    for f in HOOK_FILES:
        src, dst = os.path.join(SCRIPTS, f), os.path.join(p["hooks"], f)
        if os.path.exists(dst) and filecmp.cmp(src, dst, shallow=False):
            out(f"{f}：已經是這個版本")
            continue
        bk.save(dst)
        shutil.copy2(src, dst)
        out(f"{f}：已放進 .claude/hooks/")
    if not os.path.exists(p["voices"]):
        write_json(p["voices"], {"_說明": VOICES_NOTE, "assistant": dict(speak.DEFAULT_ASSISTANT), "staff": {},
                                 "max_chars": speak.MAX_CHARS})
        out("voices.json：已建立（特助先用台灣女聲，員工還沒設定）")
    changed = False
    hooks = settings.setdefault("hooks", {})
    for event, h in hook_commands().items():
        if has_hook(settings, event):
            out(f"自動朗讀設定 {event}：已經有了")
            continue
        hooks.setdefault(event, []).append({"hooks": [h]})
        changed = True
        out(f"自動朗讀設定 {event}：已加上")
    if changed:
        bk.save(p["settings"])
        write_json(p["settings"], settings)
    if bk.dir:
        out(f"原本的檔案備份在：{bk.dir}")
    out("完成。請開一個新對話（或重開 Claude Code），自動朗讀才會生效。")


# ---------- apply ----------

def sentence(fullname, nickname):
    if fullname and nickname:
        return f"你的名字叫{fullname}，大家叫你「{nickname}」。"
    if fullname:
        return f"你的名字叫{fullname}。"
    return f"大家叫你「{nickname}」。"


def set_card_names(path, nickname, fullname):
    """在角色卡設定區寫 nickname:，在內文開頭寫「你的名字叫○○○，大家叫你「○○」。」。回傳有沒有改。"""
    raw = _read(path, "rb").decode("utf-8")
    bom = "﻿" if raw.startswith("﻿") else ""
    text = raw[len(bom):]
    nl = "\r\n" if "\r\n" in text else "\n"
    m = re.match(r"---\r?\n([\s\S]*?)\r?\n---[ \t]*(\r?\n|$)", text)
    if not m:
        raise SystemExit(f"{path} 沒有設定區（--- 包起來的那段），我不改它。")
    fm, body = m.group(1), text[m.end():]
    if nickname:
        if re.search(NICK_LINE, fm, re.M):
            fm = re.sub(NICK_LINE, "nickname: " + nickname, fm, count=1, flags=re.M)
        else:
            nm = re.search(NAME_LINE, fm, re.M)
            if nm:
                fm = fm[: nm.end()] + nl + "nickname: " + nickname + fm[nm.end():]
            else:
                fm = fm + nl + "nickname: " + nickname
    if fullname or nickname:
        line = sentence(fullname, nickname)
        lines = body.split(nl)
        idx = next((i for i, l in enumerate(lines) if "你的名字叫" in l or re.search(r"大家(?:都)?叫你[「『]", l)), None)
        if idx is not None:
            lines[idx] = line
            body = nl.join(lines)
        else:
            body = line + nl + nl + body.lstrip("\r\n")
    new = bom + "---" + nl + fm + nl + "---" + nl + body
    if new == raw:
        return False
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write(new)
    return True


def check_voice(where, v):
    errs = []
    if not isinstance(v, dict):
        return [f"{where}：要寫成 {{\"voice\": ..., \"rate\": ..., \"pitch\": ...}}"]
    if not VOICE_RE.match(str(v.get("voice", ""))):
        errs.append(f"{where}：聲音名稱「{v.get('voice')}」看起來不對（例如 zh-TW-HsiaoChenNeural）")
    if "rate" in v and not RATE_RE.match(str(v["rate"])):
        errs.append(f"{where}：語速要寫成 +0%、-5% 這樣")
    if "pitch" in v and not PITCH_RE.match(str(v["pitch"])):
        errs.append(f"{where}：音高要寫成 +0Hz、-8Hz 這樣")
    return errs


def clean_name(s, most):
    s = str(s or "").strip()
    if re.search(r"[\r\n「」『』\"':：|]", s) or len(s) > most:
        raise SystemExit(f"名字「{s}」不能有引號、冒號、| 或換行，而且最多 {most} 個字。")
    return s


def cmd_apply(project, args):
    p = paths(project)
    try:
        plan = json.loads(_read(args.file, encoding="utf-8-sig"))
    except Exception as e:
        raise SystemExit(f"讀不懂設定檔 {args.file}：{e}")
    cards = {c["code"]: c for c in speak.read_cards(project)}
    files = {}
    for f in os.listdir(p["agents"]) if os.path.isdir(p["agents"]) else []:
        c = speak.read_card(os.path.join(p["agents"], f)) if f.lower().endswith(".md") else None
        if c:
            files[c["code"]] = os.path.join(p["agents"], f)
    errs = []
    if "assistant" in plan:
        errs += check_voice("特助", plan["assistant"])
    staff = plan.get("staff") or {}
    for code, s in staff.items():
        if code not in cards:
            errs.append(f"{code}：.claude/agents/ 裡沒有這張角色卡")
            continue
        if any(k in s for k in ("voice", "rate", "pitch")):
            errs += check_voice(code, s)
    if errs:
        raise SystemExit("設定檔有問題，什麼都沒改：\n- " + "\n- ".join(errs))
    bk = Backup(project)
    changed = []
    for code, s in staff.items():
        nick = clean_name(s.get("nickname"), 8)
        full = clean_name(s.get("fullname"), 6)
        if not (nick or full):
            continue
        path = files[code]
        bk.save(path)
        if set_card_names(path, nick, full):
            changed.append(code)
    voices = speak.load_voices(p["voices"]) or {"_說明": VOICES_NOTE, "max_chars": speak.MAX_CHARS}
    voices.setdefault("_說明", VOICES_NOTE)
    if "assistant" in plan:
        voices["assistant"] = {k: plan["assistant"][k] for k in ("voice", "rate", "pitch") if k in plan["assistant"]}
    vs = voices.get("staff") if isinstance(voices.get("staff"), dict) else {}
    for code, s in staff.items():
        v = {k: s[k] for k in ("voice", "rate", "pitch") if k in s}
        if v:
            vs[code] = v
    voices["staff"] = vs
    bk.save(p["voices"])
    write_json(p["voices"], voices)
    out("角色卡寫上名字：" + ("、".join(changed) if changed else "沒有要改的"))
    out(f"聲音設定：已寫入 .claude/hooks/voices.json（特助 + {len(vs)} 位員工）")
    # 放在公司資料夾裡的設定草稿，套用完就收進備份，不留在資料夾裡
    plan_path = os.path.abspath(args.file)
    if os.path.dirname(plan_path) == project:
        bk.save(plan_path)
        os.remove(plan_path)
        out(f"設定草稿 {os.path.basename(plan_path)} 已收進備份資料夾。")
    if bk.dir:
        out(f"改之前的檔案備份在：{bk.dir}")


# ---------- test / on / off / uninstall ----------

def cmd_test(project, args):
    p = paths(project)
    target = os.path.join(p["hooks"], "speak.py")
    if not os.path.exists(target):
        raise SystemExit("還沒安裝：請先執行 install。")
    if os.path.exists(p["off"]):
        out("注意：朗讀現在是暫停的（有 voice-off 檔案），測試不會出聲。執行 on 可以恢復。")
    text = args.text or "老闆好，我是特助，語音朗讀已經裝好了。"
    cards = speak.read_cards(project)
    people = cards if args.all else cards[:1]
    for c in people:
        call = c["nickname"] or c["fullname"] or c["title"] or c["code"]
        text += f"\n\n**{call}**\n> 老闆好，我是{call}。"
    env = dict(os.environ, CLAUDE_PROJECT_DIR=project, PYTHONIOENCODING="utf-8")
    if args.dry:
        env["VOICE_DRY_RUN"] = "1"
    if args.no_play:
        env["VOICE_NO_PLAY"] = "1"
    payload = json.dumps({"last_assistant_message": text, "cwd": project}, ensure_ascii=False)
    r = subprocess.run([sys.executable, target], input=payload.encode("utf-8"), env=env, capture_output=True)
    if r.stdout:
        out(r.stdout.decode("utf-8", "replace").rstrip())
    out("測試結束。" + ("" if args.dry else "有聽到聲音就是裝好了；沒聽到請看 " + speak.LOG_FILE))


def cmd_off(project, args):
    p = paths(project)
    os.makedirs(p["hooks"], exist_ok=True)
    with open(p["off"], "w", encoding="utf-8") as f:
        f.write(OFF_NOTE)
    out("已暫停這間公司的語音朗讀。")


def cmd_on(project, args):
    p = paths(project)
    if os.path.exists(p["off"]):
        os.remove(p["off"])
    out("已恢復這間公司的語音朗讀。")


def cmd_uninstall(project, args):
    p = paths(project)
    settings = read_settings(p["settings"])
    hooks = settings.get("hooks") or {}
    removed = 0
    for event, mark in MARK.items():
        groups = hooks.get(event) or []
        kept = []
        for g in groups:
            hs = [h for h in (g or {}).get("hooks") or [] if mark not in str(h.get("command", "")).replace("\\", "/")]
            removed += len((g or {}).get("hooks") or []) - len(hs)
            if hs:
                kept.append(dict(g, hooks=hs))
        if kept:
            hooks[event] = kept
        elif event in hooks:
            del hooks[event]
    if removed:
        bk = Backup(project)
        bk.save(p["settings"])
        if not hooks:
            settings.pop("hooks", None)
        write_json(p["settings"], settings)
        out(f"已拿掉 {removed} 個自動朗讀設定（原本的設定備份在 {bk.dir}）。")
    else:
        out("沒有找到自動朗讀設定，什麼都沒改。")
    out("朗讀程式和 voices.json 還留在 .claude/hooks/；角色卡上的名字也留著。不要了可以自己刪掉。")


def main(argv=None):
    ap = argparse.ArgumentParser(description="語音朗讀包的安裝小幫手")
    ap.add_argument("--dir", default=os.getcwd(), help="公司資料夾（預設是現在的資料夾）")
    sub = ap.add_subparsers(dest="cmd", required=True)
    sub.add_parser("check")
    sub.add_parser("install")
    a = sub.add_parser("apply")
    a.add_argument("file")
    t = sub.add_parser("test")
    t.add_argument("--all", action="store_true", help="每位員工都說一句")
    t.add_argument("--dry", action="store_true", help="只列出誰唸哪一段，不出聲")
    t.add_argument("--no-play", action="store_true", help="產生聲音但不播放")
    t.add_argument("--text", default="")
    sub.add_parser("on")
    sub.add_parser("off")
    sub.add_parser("uninstall")
    args = ap.parse_args(argv)
    project = os.path.abspath(args.dir)
    {"check": cmd_check, "install": cmd_install, "apply": cmd_apply, "test": cmd_test, "on": cmd_on,
     "off": cmd_off, "uninstall": cmd_uninstall}[args.cmd](project, args)


if __name__ == "__main__":
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8")
    main()
