# -*- coding: utf-8 -*-
"""語音朗讀包的測試（不出聲、不上網）。python -m unittest cc-kit/voice-kit/test_voice.py"""
import io, json, os, shutil, subprocess, sys, tempfile, unittest
from contextlib import redirect_stdout

HERE = os.path.dirname(os.path.abspath(__file__))
SCRIPTS = os.path.join(HERE, "voice-setup", "scripts")
sys.path.insert(0, SCRIPTS)
import speak  # noqa: E402
import setup_voice  # noqa: E402


def _read(path, mode="r", **kw):
    """讀完就關檔。"""
    with open(path, mode, **kw) as f:
        return f.read()


def _write(path, text, **kw):
    with open(path, "w", **kw) as f:
        f.write(text)


def _dump(obj, path):
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False)


CARD_ADVISOR = "---\nname: strategy-advisor\ndescription: 經營策略顧問。評估值不值得做。\nmodel: opus\n---\n\n你是經營策略顧問。\n"
CARD_REVIEWER = "﻿---\r\nname: reviewer\r\ndescription: 審稿員。逐句審查文案。\r\n---\r\n你是審稿員。\r\n"
CARD_SOCIAL = "---\nname: social-editor\nnickname: 小晴\ndescription: 社群小編。寫貼文\n---\n\n你的名字叫葉語晴，大家叫你「小晴」。\n你是社群小編。\n"


def make_company(root):
    agents = os.path.join(root, ".claude", "agents")
    os.makedirs(agents)
    for name, text in (("strategy-advisor.md", CARD_ADVISOR), ("reviewer.md", CARD_REVIEWER),
                       ("social-editor.md", CARD_SOCIAL)):
        with open(os.path.join(agents, name), "w", encoding="utf-8", newline="") as f:
            f.write(text)
    os.makedirs(os.path.join(agents, "離職"))
    with open(os.path.join(agents, "離職", "old.md"), "w", encoding="utf-8") as f:
        f.write("---\nname: old\n---\n")
    return root


def run(*argv):
    buf = io.StringIO()
    with redirect_stdout(buf):
        setup_voice.main(list(argv))
    return buf.getvalue()


PLAN = {
    "assistant": {"voice": "zh-TW-HsiaoChenNeural", "rate": "+0%", "pitch": "+0Hz"},
    "staff": {
        "strategy-advisor": {"nickname": "老周", "fullname": "周慎之", "voice": "zh-TW-YunJheNeural",
                             "rate": "+0%", "pitch": "-8Hz"},
        "reviewer": {"nickname": "嚴老師", "fullname": "嚴守正", "voice": "zh-CN-YunjianNeural",
                     "rate": "-6%", "pitch": "-8Hz"},
    },
}


class VoiceKit(unittest.TestCase):
    def setUp(self):
        self.root = tempfile.mkdtemp()
        self.co = make_company(os.path.join(self.root, "甲公司"))
        self.plan = os.path.join(self.root, "plan.json")
        with open(self.plan, "w", encoding="utf-8") as f:
            json.dump(PLAN, f, ensure_ascii=False)

    def tearDown(self):
        shutil.rmtree(self.root, ignore_errors=True)

    def card(self, name):
        return _read(os.path.join(self.co, ".claude", "agents", name), "rb").decode("utf-8")

    # 讀角色卡
    def test_read_cards(self):
        cards = {c["code"]: c for c in speak.read_cards(self.co)}
        self.assertEqual(sorted(cards), ["reviewer", "social-editor", "strategy-advisor"])  # 子資料夾不算
        s = cards["social-editor"]
        self.assertEqual((s["nickname"], s["fullname"], s["title"]), ("小晴", "葉語晴", "社群小編"))
        self.assertEqual(s["names"], ["葉語晴", "小晴", "社群小編", "social-editor"])
        self.assertEqual(cards["reviewer"]["title"], "審稿員")  # BOM + CRLF 也讀得到

    # 分段：誰說哪一段
    def test_segments(self):
        a, staff = speak.build_speakers(self.co, {})
        text = "老闆，小晴的意見如下：\n\n**小晴**\n> 我覺得可以試試看！\n\n| a | b |\n|---|---|\n\n我再整理。"
        segs = [(p.who, t) for p, t in speak.segments(text, a, staff)]
        self.assertEqual(segs, [
            ("", "老闆，小晴的意見如下："),
            ("葉語晴|小晴|social-editor", "我覺得可以試試看！"),
            ("", "表格內容請看畫面。\n我再整理。"),
        ])
        # 沒設定聲音的員工用特助的聲音
        self.assertEqual(staff[2].voice, a.voice)

    def test_skill_relay_rule(self):
        # SKILL.md 要加進 CLAUDE.md 的那一節：標題前後一致，照它寫的回覆會換成員工的聲音
        skill = _read(os.path.join(HERE, "voice-setup", "SKILL.md"), encoding="utf-8")
        head = "## 轉述員工的話（語音朗讀）"
        self.assertEqual(skill.count("```markdown\n" + head), 1)
        self.assertGreaterEqual(skill.count("「" + head + "」"), 2)  # 第 5 步和「移除」都用同一個標題找
        a, staff = speak.build_speakers(self.co, {})
        reply = "**小晴**\n> 我覺得可以試試看！\n\n我再整理成草稿。"
        self.assertEqual([p.who for p, _ in speak.segments(reply, a, staff)], ["葉語晴|小晴|social-editor", ""])

    def test_segments_title_header_and_limit(self):
        a, staff = speak.build_speakers(self.co, {})
        segs = speak.segments("審稿員（嚴格）：\n> 這段要改。", a, staff)
        self.assertEqual([(p.who, t) for p, t in segs], [("reviewer", "這段要改。")])
        segs = speak.segments("一" * 50, a, staff, max_chars=10)
        self.assertEqual([t for _, t in segs], ["一" * 10, "後面還有，請看畫面。"])

    def test_backup_voice(self):
        v = {"voice": "zh-TW-YunJheNeural", "rate": "+0%", "pitch": "-8Hz"}
        self.assertEqual(speak.backup_voice(v), {"voice": "zh-CN-YunyangNeural", "rate": "+0%", "pitch": "-8Hz"})
        self.assertEqual(speak.backup_voice({"voice": "zh-TW-HsiaoYuNeural"})["voice"], "zh-CN-XiaoxiaoNeural")
        self.assertEqual(speak.backup_voice({"voice": "zh-CN-YunyangNeural"})["voice"], "zh-CN-YunjianNeural")
        self.assertEqual(speak.backup_voice({"voice": "zh-CN-XiaoxiaoNeural"})["voice"], "zh-TW-HsiaoChenNeural")

    def test_log_never_keeps_spoken_text(self):
        # 微軟語音失敗時，speak.log 只記聲音代號和錯誤種類，不記要唸的文字
        import queue
        secret = "客戶王小明本月營收 123456"
        tmp = tempfile.mkdtemp()
        old = (speak.TMP, speak.LOG_FILE, speak.make_edge)
        def boom(voice, text, path):
            raise RuntimeError(text)
        try:
            speak.TMP, speak.LOG_FILE, speak.make_edge = tmp, os.path.join(tmp, "speak.log"), boom
            a, staff = speak.build_speakers(self.co, {})
            speak.produce(speak.segments(secret, a, staff), queue.Queue())
            with open(speak.LOG_FILE, encoding="utf-8") as f:
                logged = f.read()
        finally:
            speak.TMP, speak.LOG_FILE, speak.make_edge = old
            shutil.rmtree(tmp, ignore_errors=True)
        self.assertIn("RuntimeError", logged)
        for word in ("王小明", "營收", "123456"):
            self.assertNotIn(word, logged)

    # 寫入名字和聲音
    def test_apply(self):
        run("--dir", self.co, "install")
        out = run("--dir", self.co, "apply", self.plan)
        self.assertIn("strategy-advisor", out)
        adv = self.card("strategy-advisor.md")
        self.assertTrue(adv.startswith("---\nname: strategy-advisor\nnickname: 老周\ndescription:"))
        self.assertIn("---\n你的名字叫周慎之，大家叫你「老周」。\n\n你是經營策略顧問。", adv)
        rev = self.card("reviewer.md")
        self.assertTrue(rev.startswith("﻿---\r\nname: reviewer\r\nnickname: 嚴老師\r\n"))  # 保留 BOM、CRLF
        self.assertNotIn("\n", rev.replace("\r\n", ""))  # 沒有混進單獨的 \n
        self.assertIn("---\r\n你的名字叫嚴守正，大家叫你「嚴老師」。\r\n\r\n你是審稿員。", rev)
        self.assertEqual(self.card("social-editor.md"), CARD_SOCIAL)  # 不在設定檔裡的不動
        voices = json.loads(_read(os.path.join(self.co, ".claude", "hooks", "voices.json"), encoding="utf-8"))
        self.assertEqual(voices["staff"]["reviewer"], {"voice": "zh-CN-YunjianNeural", "rate": "-6%", "pitch": "-8Hz"})
        cards = {c["code"]: c for c in speak.read_cards(self.co)}
        self.assertEqual(cards["strategy-advisor"]["fullname"], "周慎之")
        # 再跑一次：不重複加
        before = self.card("strategy-advisor.md")
        out = run("--dir", self.co, "apply", self.plan)
        self.assertIn("沒有要改的", out)
        self.assertEqual(self.card("strategy-advisor.md"), before)
        # 改名：取代原本那一句，不會多一句
        PLAN2 = {"staff": {"strategy-advisor": {"nickname": "周哥", "fullname": "周慎之"}}}
        p2 = os.path.join(self.root, "p2.json")
        _dump(PLAN2, p2)
        run("--dir", self.co, "apply", p2)
        adv = self.card("strategy-advisor.md")
        self.assertEqual(adv.count("你的名字叫"), 1)
        self.assertIn("nickname: 周哥", adv)
        self.assertEqual(adv.count("nickname:"), 1)

    def test_plan_in_company_folder_goes_to_backup(self):
        run("--dir", self.co, "install")
        p = os.path.join(self.co, "語音設定.json")
        shutil.copy(self.plan, p)
        out = run("--dir", self.co, "apply", p)
        self.assertIn("已收進備份", out)
        self.assertFalse(os.path.exists(p))
        found = [os.path.join(r, f) for r, _, fs in os.walk(os.path.join(self.co, ".claude", "hooks", "備份"))
                 for f in fs if f == "語音設定.json"]
        self.assertEqual(len(found), 1)

    def test_apply_rejects_bad_plan_without_changes(self):
        run("--dir", self.co, "install")
        for bad in ({"staff": {"nobody": {"nickname": "某某"}}},
                    {"staff": {"reviewer": {"nickname": "嚴老師", "voice": "台灣女聲"}}},
                    {"assistant": {"voice": "zh-TW-HsiaoChenNeural", "rate": "快一點"}}):
            p = os.path.join(self.root, "bad.json")
            _dump(bad, p)
            with self.assertRaises(SystemExit):
                run("--dir", self.co, "apply", p)
        self.assertEqual(self.card("reviewer.md"), CARD_REVIEWER)
        with self.assertRaises(SystemExit):  # 名字裡有引號
            p = os.path.join(self.root, "bad2.json")
            _dump({"staff": {"reviewer": {"nickname": "「嚴」"}}}, p)
            run("--dir", self.co, "apply", p)
        self.assertEqual(self.card("reviewer.md"), CARD_REVIEWER)

    # 安裝、移除
    def test_install_merges_settings(self):
        sp = os.path.join(self.co, ".claude", "settings.local.json")
        mine = {"permissions": {"allow": ["Bash(ls)"]},
                "hooks": {"Stop": [{"hooks": [{"type": "command", "command": "echo 別人的"}]}]}}
        _dump(mine, sp)
        hooks = os.path.join(self.co, ".claude", "hooks")
        os.makedirs(hooks)
        with open(os.path.join(hooks, "speak.py"), "w", encoding="utf-8") as f:
            f.write("STAFF = {}\n")
        out = run("--dir", self.co, "install")
        self.assertIn("備份", out)
        s = json.loads(_read(sp, encoding="utf-8"))
        self.assertEqual(s["permissions"], mine["permissions"])
        self.assertEqual(s["hooks"]["Stop"][0]["hooks"][0]["command"], "echo 別人的")
        self.assertTrue(setup_voice.has_hook(s, "Stop") and setup_voice.has_hook(s, "UserPromptSubmit"))
        self.assertTrue(s["hooks"]["Stop"][1]["hooks"][0]["async"])
        run("--dir", self.co, "install")  # 再裝一次不重複
        s = json.loads(_read(sp, encoding="utf-8"))
        self.assertEqual(len(s["hooks"]["Stop"]), 2)
        self.assertEqual(len(s["hooks"]["UserPromptSubmit"]), 1)
        backups = os.path.join(hooks, "備份")
        found = [f for _, _, fs in os.walk(backups) for f in fs]
        self.assertIn("speak.py", found)
        run("--dir", self.co, "uninstall")
        s = json.loads(_read(sp, encoding="utf-8"))
        self.assertEqual(s["hooks"], {"Stop": [{"hooks": [{"type": "command", "command": "echo 別人的"}]}]})
        self.assertEqual(s["permissions"], mine["permissions"])

    def test_install_refuses_broken_settings(self):
        sp = os.path.join(self.co, ".claude", "settings.local.json")
        with open(sp, "w", encoding="utf-8") as f:
            f.write("{ 壞掉")
        with self.assertRaises(SystemExit):
            run("--dir", self.co, "install")
        self.assertEqual(_read(sp, encoding="utf-8"), "{ 壞掉")
        self.assertFalse(os.path.exists(os.path.join(self.co, ".claude", "hooks", "speak.py")))

    def test_on_off_and_check(self):
        run("--dir", self.co, "install")
        run("--dir", self.co, "off")
        self.assertTrue(os.path.exists(os.path.join(self.co, ".claude", "hooks", "voice-off")))
        self.assertIn("暫停中", run("--dir", self.co, "check"))
        run("--dir", self.co, "on")
        self.assertFalse(os.path.exists(os.path.join(self.co, ".claude", "hooks", "voice-off")))
        run("--dir", self.co, "apply", self.plan)
        out = run("--dir", self.co, "check")
        self.assertIn("| strategy-advisor | 經營策略顧問 | 老周 | 周慎之 | zh-TW-YunJheNeural | +0% | -8Hz |", out)
        self.assertIn("自動朗讀設定：已設定", out)

    # 真的跑一次 speak.py（只列出，不出聲）和 stop_speaking.py
    def env(self):
        tmp = os.path.join(self.root, "tmp")
        os.makedirs(tmp, exist_ok=True)
        return dict(os.environ, TMP=tmp, TEMP=tmp, TMPDIR=tmp, PYTHONIOENCODING="utf-8",
                    CLAUDE_PROJECT_DIR=self.co), tmp

    def test_speak_dry_run_and_voice_off(self):
        run("--dir", self.co, "install")
        run("--dir", self.co, "apply", self.plan)
        env, _ = self.env()
        env["VOICE_DRY_RUN"] = "1"
        target = os.path.join(self.co, ".claude", "hooks", "speak.py")
        payload = json.dumps({"last_assistant_message": "好的。\n\n**老周**\n> 不建議做。"}, ensure_ascii=False)
        r = subprocess.run([sys.executable, target], input=payload.encode("utf-8"), env=env, capture_output=True)
        lines = [json.loads(l) for l in r.stdout.decode("utf-8").splitlines()]
        self.assertEqual([(l["who"], l["voice"]["voice"], l["voice"]["pitch"]) for l in lines],
                         [("", "zh-TW-HsiaoChenNeural", "+0Hz"),
                          ("周慎之|老周|strategy-advisor", "zh-TW-YunJheNeural", "-8Hz")])
        run("--dir", self.co, "off")
        r = subprocess.run([sys.executable, target], input=payload.encode("utf-8"), env=env, capture_output=True)
        self.assertEqual(r.stdout, b"")

    def test_stop_speaking_clears_files(self):
        env, tmp = self.env()
        d = os.path.join(tmp, "ai_company_voice")
        os.makedirs(d)
        sleeper = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(60)"])
        try:
            _write(os.path.join(d, "speaking.pid"), str(sleeper.pid))
            _write(os.path.join(d, "speaking.who"), "周慎之|老周|strategy-advisor", encoding="utf-8")
            subprocess.run([sys.executable, os.path.join(SCRIPTS, "stop_speaking.py")], input=b"{}", env=env)
            self.assertEqual(os.listdir(d), [])
            self.assertIsNotNone(sleeper.wait(timeout=10))
        finally:
            if sleeper.poll() is None:
                sleeper.kill()

    def test_stop_speaking_never_kills_non_python(self):
        env, tmp = self.env()
        d = os.path.join(tmp, "ai_company_voice")
        os.makedirs(d)
        if sys.platform == "win32":
            other = subprocess.Popen(["ping", "-n", "30", "127.0.0.1"], stdout=subprocess.DEVNULL)
        else:
            other = subprocess.Popen(["sleep", "30"])
        try:
            _write(os.path.join(d, "speaking.pid"), str(other.pid))
            subprocess.run([sys.executable, os.path.join(SCRIPTS, "stop_speaking.py")], input=b"{}", env=env)
            self.assertIsNone(other.poll())
            self.assertFalse(os.path.exists(os.path.join(d, "speaking.pid")))
        finally:
            other.kill()
            other.wait()


if __name__ == "__main__":
    unittest.main()
