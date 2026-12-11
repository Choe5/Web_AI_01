# -*- coding: utf-8 -*-
"""把特助最後一段回覆唸出來（Claude Code 的 Stop hook 會呼叫這支程式）。語音朗讀包通用版。

這支程式裡不寫任何名字，每次執行時才去讀：
- 誰是誰：.claude/agents/*.md 角色卡（代號 name、暱稱 nickname、職稱、內文「你的名字叫○○○」）
- 用什麼聲音：同一個資料夾的 voices.json（用角色卡代號對應）

聲音：微軟 edge-tts（要上網，要唸的文字會送到微軟）；失敗時改用電腦內建語音。
暫時關掉：在這個資料夾放一個叫 voice-off 的檔案（像素辦公室的「朗讀」開關也是做這件事）。
給像素辦公室看：唸的時候寫 speaking.pid（有沒有在唸）和 speaking.who（現在是誰在說話）。
"""
import sys, os, json, re, asyncio, tempfile, subprocess, time, threading, queue


def _read(path, mode="r", **kw):
    """讀完就關檔。"""
    with open(path, mode, **kw) as f:
        return f.read()


HERE = os.path.dirname(os.path.abspath(__file__))
TMP = os.path.join(tempfile.gettempdir(), "ai_company_voice")
PID_FILE = os.path.join(TMP, "speaking.pid")
WHO_FILE = os.path.join(TMP, "speaking.who")  # 員工寫「全名|暱稱|代號」，特助寫空白；唸完刪掉
LOG_FILE = os.path.join(TMP, "speak.log")
VOICES_FILE = os.path.join(HERE, "voices.json")
DEFAULT_ASSISTANT = {"voice": "zh-TW-HsiaoChenNeural", "rate": "+0%", "pitch": "+0Hz"}
MAX_CHARS = 1200


def err(e):
    """紀錄只寫錯誤的種類（例如 TimeoutError），不寫錯誤內容，免得把要唸的文字留在電腦裡。"""
    return type(e).__name__


def log(msg):
    """寫進 speak.log：只記時間、聲音代號和錯誤種類，從不記要唸的文字。"""
    try:
        os.makedirs(TMP, exist_ok=True)
        with open(LOG_FILE, "a", encoding="utf-8") as f:
            f.write(time.strftime("%Y-%m-%d %H:%M:%S ") + str(msg) + "\n")
    except Exception:
        pass


# ---------- 讀角色卡和聲音設定 ----------

NAME_PATTERNS = [
    r"大家(?:都)?叫(?:你|他|她)[「『\"]([^」』\"\r\n]{1,8})[」』\"]",
    r"暱稱[：:]\s*[「『\"]?([^」』\"，。,\s]{1,8})",
    r"名字(?:叫|是)[「『\"]?([^」』\"，。,、\s]{2,6})",
]


def split_card(text):
    """角色卡 → (設定區文字, 內文)；沒有設定區就回傳 (None, 全文)。"""
    t = text.lstrip("﻿")
    m = re.match(r"---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)", t)
    if not m:
        return None, t
    return m.group(1), t[m.end():]


def fm_field(fm, key):
    m = re.search(r"^" + re.escape(key) + r":[ \t]*(.*)$", fm or "", re.M)
    return m.group(1).strip().strip("\"'") if m else ""


def read_card(path):
    """一張角色卡 → {code, nickname, fullname, title, names}；不是角色卡回傳 None。"""
    try:
        text = _read(path, encoding="utf-8")
    except Exception:
        return None
    fm, body = split_card(text)
    if fm is None:
        return None
    code = fm_field(fm, "name") or os.path.splitext(os.path.basename(path))[0]
    nickname = fm_field(fm, "nickname")
    desc = fm_field(fm, "description")
    title = re.split(r"[。.]", desc, 1)[0].strip() if desc else ""
    found = []
    for p in NAME_PATTERNS:
        for x in re.findall(p, body):
            x = x.strip()
            if x and x not in found:
                found.append(x)
    m = re.search(r"名字(?:叫|是)[「『\"]?([^」』\"，。,、\s]{2,6})", body)
    fullname = m.group(1).strip() if m else ""
    names = []
    for n in [fullname, nickname] + found + [title, code]:
        if n and len(n) >= 2 and n not in names:
            names.append(n)
    return {"code": code, "nickname": nickname, "fullname": fullname, "title": title, "names": names}


def read_cards(project):
    d = os.path.join(project, ".claude", "agents")
    try:
        files = sorted(f for f in os.listdir(d) if f.lower().endswith(".md"))
    except Exception:
        return []
    cards = [read_card(os.path.join(d, f)) for f in files]
    return [c for c in cards if c]


def load_voices(path=VOICES_FILE):
    try:
        data = json.loads(_read(path, encoding="utf-8-sig"))
        return data if isinstance(data, dict) else {}
    except Exception:
        return {}


def voice_of(settings, fallback):
    v = dict(fallback)
    if isinstance(settings, dict):
        for k in ("voice", "rate", "pitch"):
            if isinstance(settings.get(k), str) and settings[k].strip():
                v[k] = settings[k].strip()
    return v


class Speaker:
    """一個說話的人：特助（code 是空字串）或某位員工。"""

    def __init__(self, code, names, voice, who):
        self.code, self.names, self.voice, self.who = code, names, voice, who


def build_speakers(project, voices):
    assistant = Speaker("", [], voice_of(voices.get("assistant"), DEFAULT_ASSISTANT), "")
    staff_voices = voices.get("staff") if isinstance(voices.get("staff"), dict) else {}
    staff = []
    for c in read_cards(project):
        # 沒設定聲音的員工用特助的聲音唸，但辦公室一樣知道是誰在說話
        v = voice_of(staff_voices.get(c["code"]), assistant.voice)
        who = "|".join(n for n in [c["fullname"], c["nickname"], c["code"]] if n)
        staff.append(Speaker(c["code"], c["names"], v, who))
    return assistant, staff


# ---------- 取出最後一段回覆，切成「誰說、說什麼」 ----------

def last_reply(data):
    text = data.get("last_assistant_message")
    if isinstance(text, str) and text.strip():
        return text
    path = data.get("transcript_path")
    if not path or not os.path.exists(path):
        return ""
    found = ""
    with open(path, encoding="utf-8") as f:
        for line in f:
            try:
                entry = json.loads(line)
            except Exception:
                continue
            if entry.get("type") != "assistant":
                continue
            content = (entry.get("message") or {}).get("content") or []
            if isinstance(content, str):
                parts = [content]
            else:
                parts = [c.get("text", "") for c in content if isinstance(c, dict) and c.get("type") == "text"]
            joined = "\n".join(p for p in parts if p.strip())
            if joined.strip():
                found = joined
    return found


def clean(line):
    line = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", line)  # [文字](連結) → 文字
    line = re.sub(r"https?://\S+", "網址", line)
    line = re.sub(r"[*_`#>]+", "", line)
    line = re.sub(r"^\s*([-•]|\d+\.)\s+", "", line)
    return line.strip()


def segments(text, assistant, staff, max_chars=MAX_CHARS):
    """切成 [(Speaker, 文字)]：一般段落是特助說的；引用區塊（> 開頭）是最近被提到的那位員工說的。"""
    text = re.sub(r"```.*?```", "\n（程式碼請看畫面）\n", text or "", flags=re.S)
    segs, speaker, table_said = [], None, False
    for raw in text.splitlines():
        s = raw.strip()
        if not s or re.fullmatch(r"[-=_*]{3,}", s):
            continue
        if s.startswith("|"):
            if not table_said:
                segs.append((assistant, "表格內容請看畫面。"))
                table_said = True
            continue
        is_quote = s.startswith(">")
        line = clean(s)
        if not line:
            continue
        # 只有名字的標題行（例如「**阿尋**」「老周（經營策略顧問）：」）：不唸，只記下接著是誰說話
        if not is_quote:
            label = re.sub(r"[（(][^）)]*[）)]", "", line).rstrip("：:").strip()
            tag = next((p for p in staff if label in p.names), None)
            if tag:
                speaker = tag
                continue
        if is_quote and speaker:
            who = speaker
        else:
            who = assistant
            best = -1
            for p in staff:
                for n in p.names:
                    i = line.rfind(n)
                    if i > best:
                        best, speaker = i, p
        if segs and segs[-1][0] is who:
            segs[-1] = (who, segs[-1][1] + "\n" + line)
        else:
            segs.append((who, line))
    out, total = [], 0
    for p, t in segs:
        if total + len(t) > max_chars:
            out.append((p, t[: max(0, max_chars - total)]))
            out.append((assistant, "後面還有，請看畫面。"))
            break
        out.append((p, t))
        total += len(t)
    return [(p, t) for p, t in out if t.strip()]


# ---------- 產生聲音、播放 ----------

async def _edge(voice, text, path):
    import edge_tts
    await edge_tts.Communicate(text, voice["voice"], rate=voice["rate"], pitch=voice["pitch"]).save(path)


def make_edge(voice, text, path):
    for attempt in range(3):  # 微軟偶爾會斷線，最多試 3 次
        try:
            asyncio.run(_edge(voice, text, path))
            return
        except Exception:
            if attempt == 2:
                raise
            time.sleep(0.8)


MALE_VOICES = ("YunJhe", "Yunjian", "Yunxi", "Yunxia", "Yunyang", "WanLung")


def backup_voice(voice):
    """微軟某個聲音連不上時（例如 zh-TW-YunJheNeural 偶爾會），改用同性別的另一個微軟聲音，音高照舊。"""
    name = voice.get("voice", "")
    male = any(m in name for m in MALE_VOICES)
    backup = "zh-CN-YunyangNeural" if male else "zh-CN-XiaoxiaoNeural"
    if name == backup:
        backup = "zh-CN-YunjianNeural" if male else "zh-TW-HsiaoChenNeural"
    return dict(voice, voice=backup)


def play_file(path):
    if os.environ.get("VOICE_NO_PLAY"):  # 測試用：只產生音檔，不播
        return
    if sys.platform == "win32":
        import ctypes
        mci = ctypes.windll.winmm.mciSendStringW
        mci(f'open "{path}" type mpegvideo alias aivoice', None, 0, None)
        mci("play aivoice wait", None, 0, None)
        mci("close aivoice", None, 0, None)
    elif sys.platform == "darwin":
        subprocess.run(["afplay", path])
    else:
        for cmd in (["mpg123", "-q", path], ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet", path]):
            try:
                subprocess.run(cmd)
                return
            except FileNotFoundError:
                continue


def speak_system(text):
    """電腦內建語音（不上網，聲音比較機械）。"""
    if os.environ.get("VOICE_NO_PLAY"):
        return
    try:
        if sys.platform == "win32":
            ps = ("Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer; "
                  "$s.Speak([Console]::In.ReadToEnd())")
            subprocess.run(["powershell", "-NoProfile", "-Command", ps], input=text.encode("utf-8"),
                           creationflags=0x08000000)
        elif sys.platform == "darwin":
            subprocess.run(["say", text])
        else:
            subprocess.run(["spd-say", "-w", text])
    except Exception as e:
        log(f"內建語音也失敗：{err(e)}")


def write_who(who):
    try:
        with open(WHO_FILE, "w", encoding="utf-8") as f:
            f.write(who)
    except Exception:
        pass


def produce(segs, q):
    """背景執行緒：依序產生音檔放進佇列；主執行緒同時在播放。"""
    n = 0
    for person, text in segs:
        q.put(("who", person.who))  # 播到這一段時，記下是誰在說話
        n += 1
        path = os.path.join(TMP, f"seg_{os.getpid()}_{n}.mp3")
        try:
            try:
                make_edge(person.voice, text, path)
            except Exception as e:
                backup = backup_voice(person.voice)
                if not backup:
                    raise
                log(f"{person.voice['voice']} 連不上，改用備用聲音 {backup['voice']}：{err(e)}")
                make_edge(backup, text, path)
            q.put(path)
        except Exception as e:
            log(f"{person.voice['voice']} 微軟語音失敗，改用電腦內建語音：{err(e)}")
            try:
                os.remove(path)  # 斷線時可能留下做到一半的音檔
            except Exception:
                pass
            q.put(("system", text))
    q.put(None)


def stop_previous():
    """上一段還在唸，就先停掉（和 stop_speaking.py 用同一套檢查，只關確實是 Python 的程式）。"""
    try:
        sys.path.insert(0, HERE)
        import stop_speaking
        stop_speaking.stop()
    except Exception as e:
        log(f"停止上一段失敗：{err(e)}")


def project_dir(data):
    return os.environ.get("CLAUDE_PROJECT_DIR") or data.get("cwd") or os.path.dirname(os.path.dirname(HERE))


def main():
    if os.path.exists(os.path.join(HERE, "voice-off")):
        return
    os.makedirs(TMP, exist_ok=True)
    try:
        raw = sys.stdin.buffer.read().decode("utf-8-sig", "replace")
        data = json.loads(raw) if raw.strip() else {}
    except Exception as e:
        log(f"讀不到 hook 輸入：{err(e)}")
        data = {}
    if data.get("stop_hook_active"):
        return
    voices = load_voices()
    assistant, staff = build_speakers(project_dir(data), voices)
    limit = voices.get("max_chars") if isinstance(voices.get("max_chars"), int) else MAX_CHARS
    segs = segments(last_reply(data), assistant, staff, limit)
    if not segs:
        return
    if os.environ.get("VOICE_DRY_RUN"):  # 測試用：只印出誰唸哪一段，不產生聲音
        for p, t in segs:
            print(json.dumps({"who": p.who, "voice": p.voice, "text": t}, ensure_ascii=False))
        return
    stop_previous()
    with open(PID_FILE, "w") as f:
        f.write(str(os.getpid()))
    q = queue.Queue(maxsize=4)
    threading.Thread(target=produce, args=(segs, q), daemon=True).start()
    while True:
        item = q.get()
        if item is None:
            break
        if isinstance(item, tuple) and item[0] == "who":
            write_who(item[1])
            continue
        if isinstance(item, tuple):
            speak_system(item[1])
            continue
        try:
            play_file(item)
        finally:
            try:
                os.remove(item)
            except Exception:
                pass
    # 唸完了：把記錄拿掉，免得之後誤關到別的程式
    try:
        os.remove(WHO_FILE)
    except Exception:
        pass
    try:
        with open(PID_FILE) as f:
            mine = f.read().strip() == str(os.getpid())
        if mine:
            os.remove(PID_FILE)
    except Exception:
        pass


if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        log(f"錯誤：{err(e)}")
    sys.exit(0)
