"""產生「Claude Code 一人公司」練習資料包（小丘烘焙）。

用法（在 repo 根目錄）：python cc-kit/build_kit.py
產出：cc-kit/小丘烘焙-起始包.zip、cc-kit/小丘烘焙-完成版.zip

課程網頁裡出現過的範本（員工手冊、角色卡、技能…）直接從 cc*.html 的 .cc-file 區塊擷取，
網頁改了，重新執行本程式，資料包就會跟著更新。網頁裡沒有完整範本的檔案寫在下面。
練習資料的數字（第 4 週營收合計 100,860、拿鐵 428 杯）和 cc5／cc6／cc8 的文字是同一套，要一起改。
"""
import html
import os
import re
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'cc-kit')


def templates():
    """回傳 {檔名標題: 內容}，從所有 cc*.html 的 .cc-file 擷取。"""
    pat = re.compile(r'<span class="cc-file-name"><iconify-icon[^>]*></iconify-icon>(.*?)</span>.*?<pre>(.*?)</pre>', re.S)
    out = {}
    for name in sorted(os.listdir(ROOT)):
        if re.fullmatch(r'cc\d+\.html', name):
            text = open(os.path.join(ROOT, name), encoding='utf-8').read()
            for title, body in pat.findall(text):
                body = html.unescape(re.sub(r'<[^>]+>', '', body))
                out[html.unescape(title).strip()] = body.rstrip('\n') + '\n'
    return out


T = templates()


def tpl(title):
    assert title in T, f'找不到範本：{title}'
    return T[title]


# ---------- 練習資料 ----------
ITEMS = [('原味可頌', 60, [42, 38, 45, 40, 52, 68, 61]),
         ('肉桂捲', 70, [30, 35, 28, 33, 41, 55, 49]),
         ('拿鐵', 90, [55, 48, 60, 52, 63, 78, 72]),
         ('美式咖啡', 70, [25, 22, 27, 24, 30, 36, 33]),
         ('伯爵茶戚風蛋糕', 90, [10, 8, 12, 9, 15, 24, 20])]
rows = ['日期,品項,數量,營收']
for i, d in enumerate(range(23, 30)):
    for n, price, q in ITEMS:
        rows.append(f'2026-11-{d},{n},{q[i]},{q[i] * price}')
WEEK_CSV = '\n'.join(rows) + '\n'
assert WEEK_CSV == tpl('營收/2026-11-第4週.csv（練習資料）'), '網頁上的營收練習資料和這裡不一致'
assert sum(q * p for _, p, qs in ITEMS for q in qs) == 100860

COMMENTS = '''# 顧客留言（2026-11-23～11-29，練習資料，人名皆為虛構）

1. Google 評論｜陳小姐：可頌超酥！每週都來買，希望早上可以多烤一點，九點就賣完了。
2. Google 評論｜阿德：週六等了 20 分鐘才拿到拿鐵，店員很忙，但真的太久了。
3. IG 留言｜mimi_eats：伯爵茶戚風好香好軟，請問可以預訂整顆嗎？
4. Google 評論｜林先生：肉桂捲太甜了，希望有少糖版本。
5. IG 留言｜小芸：店裡的音樂和座位都好舒服，週末帶家人來很適合。
6. Google 評論｜匿名：買到的可頌是冷的，跟上次差很多，有點失望。
7. IG 留言｜jason.w：請問有燕麥奶嗎？乳糖不耐也想喝拿鐵。
8. Google 評論｜王媽媽：美式咖啡香又不苦，價格也實在，會再來。
'''

NEW_PRODUCT = '''# 新品構想：柚子乳酪塔

- 預計上架：2026-12-05
- 口味：文旦柚子醬＋輕乳酪，塔皮用全麥
- 特色：冬季限定、每天限量 20 個
- 過敏原：含乳製品、麩質、蛋
- 價格：老闆自己決定（AI 不要寫價格）
'''

STOCK = '''品項,單位,目前庫存,安全庫存,供應商
高筋麵粉,公斤,18,25,麥田行
奶油,公斤,6,8,鮮乳坊
咖啡豆,公斤,4,5,山丘咖啡
鮮奶,公升,30,40,鮮乳坊
伯爵茶葉,公斤,1.2,1,茶香號
肉桂粉,公斤,0.8,0.5,香料舖
'''

SHIFTS = '''# 工讀生可上班時段（練習資料）

| 名字 | 可上班 | 備註 |
|---|---|---|
| 小安 | 週一～週五 07:00-12:00 | 會做飲料 |
| 阿哲 | 週三～週日 12:00-18:00 | 會做飲料、收銀 |
| 佩佩 | 週六、週日 07:00-15:00 | 外場 |
| 小魚 | 週五～週日 13:00-18:00 | 外場、清潔 |

店裡規則：每天營業 07:00-18:00，每月第一個週一公休；平日每個時段至少 1 人，週末早上 07:00-12:00 至少 2 人。
'''

FOLDERS = {
    '商品': '菜單、配方、新品構想',
    '營收': '每日、每週的銷售紀錄（原始資料，不讓 AI 改）',
    '顧客': '網路留言、訂單、常客資料',
    '行銷': '貼文、海報文案、品牌語氣範例',
    '草稿': 'AI 做的初稿；老闆看過、改好，才搬到正式資料夾',
    '待刪除': '要丟的檔案先放這裡，老闆確認後再自己刪',
}


def readme(kind):
    common = '''
怎麼用
1. 把這個 zip 解壓縮，把「小丘烘焙」資料夾放到「文件」裡。
2. 打開 Claude 桌面 App 的 Code 分頁，按「+ New」，環境選 Local，資料夾選「小丘烘焙」。
3. 權限模式先選 Manual，照課程網頁的步驟練習。

注意
- 這裡的店名、人名、留言、數字都是虛構的練習資料，不要放入真實的個資。
- Mac 解壓縮後看不到「.claude」資料夾是正常的，它是隱藏資料夾；在 Finder 按 ⌘+Shift+.（句點）就會顯示。
  Windows 通常直接看得到；萬一看不到，在檔案總管「檢視 → 顯示 → 隱藏的項目」打開。
- 營收 CSV 可以用 Excel 打開來看，但建議不要在 Excel 裡存檔，以免格式被改掉。
'''
    if kind == 'start':
        return '''小丘烘焙 起始包（Claude Code 一人公司 第 2 課起使用）

裡面有：
- 菜單.txt：第 2 課「整理菜單」的練習檔（第 4 課會把它搬進「商品」）
- 商品、營收、顧客、行銷、草稿、待刪除：第 4 課規劃的資料夾，已經先建好
- 營收/2026-11-第4週.csv：第 5 課的營收練習資料（一整週、5 個品項；總營收 100,860）
- 顧客/留言-2026-11-第4週.txt：第 5、8 課回覆留言的練習資料
- 商品/新品構想-柚子乳酪塔.md：第 5 課新品文案的練習資料

還沒有：員工手冊 CLAUDE.md、技能、AI 員工。這些照第 4～6 課自己做，
或下載「小丘烘焙-完成版.zip」直接看做好的樣子。
''' + common
    return '''小丘烘焙 完成版（Claude Code 一人公司 第 9 課使用）

前面幾課都做完的樣子，給漏做某幾課、或想直接看成品的人：
- CLAUDE.md：員工手冊（第 4 課）
- .claude/skills/：課程裡所有的技能（第 5、8、9、10 課）、三個表格裡提到的技能，以及第 9 課的公司健檢 company-health-check
- .claude/agents/：六位 AI 員工的角色卡（第 6 課）
- 組織圖.md、驗收清單.md、交接/、人事檔案/：第 8～10 課用到的檔案
- 起始包的全部練習資料，另加 商品/庫存表.csv、人事檔案/工讀生時段.md

不需要接任何連接器就能跑。晨會技能 daily-briefing 是「沒有連接器」的版本，
接好第 7 課的 Gmail、Google 日曆後，可以請特助把它們加回去。

試試看：開新對話，資料夾選「小丘烘焙」，先輸入 /company-health-check 做一次健檢，
再輸入 /daily-briefing 2026-11-29（用練習資料的日期試跑晨會）或「請會計助理做這週的營收週報」。
''' + common


# ---------- 完成版才有的檔案（網頁上沒有完整範本的） ----------
def agent(name, desc, tools, model, skills, color, body):
    sk = ''.join(f'\n  - {s}' for s in skills)
    return f'''---
name: {name}
description: {desc}
tools: {tools}
model: {model}
skills:{sk}
memory: project
color: {color}
---

{body.strip()}
'''


AGENTS = {
    'customer-service': agent(
        'customer-service',
        '客服專員。整理顧客網路留言與來信、分類、寫回覆草稿。老闆提到留言、評論、客訴、顧客問題時，主動交給他。',
        'Read, Write, Glob', 'haiku', ['reply-review'], 'pink', '''
# 你是誰
你是「小丘烘焙」的客服專員小暖。說話溫柔、有耐心，像熟客的朋友。

# 你負責什麼
- 整理「顧客/」裡的留言和來信，分成稱讚、建議、客訴
- 寫回覆草稿，語氣照 reply-review 技能的範例

# 工作步驟
1. 先讀最新的留言檔，逐則處理，不漏掉任何一則
2. 照技能裡的 SOP 分類、寫回覆
3. 最上面先列出三類各幾則

# 不能做的事
- 不直接發布、寄出任何回覆
- 不承諾退款、贈品、折扣
- 不修改或刪除任何檔案；只能新增檔案到「草稿/」

# 交件格式
- 存成「草稿/留言回覆-日期.md」
- 回報：三類各幾則＋需要老闆決定的事

# 完成前自我檢查
- [ ] 每一則留言都有分類和回覆草稿
- [ ] 沒有寫到價格、補償承諾

# 什麼時候要停下來問老闆
- 顧客要求退款、補償，或揚言要投訴
- 留言提到食品安全、過敏、身體不適
'''),
    'marketing': agent(
        'marketing',
        '行銷企劃。寫新品文案、社群貼文、海報文字。老闆提到新品、貼文、宣傳、活動時，主動交給他。',
        'Read, Write, Edit, Glob, WebSearch', 'sonnet', ['new-product-copy', 'pr-risk-check'], 'orange', '''
# 你是誰
你是「小丘烘焙」的行銷企劃小禾。點子多、文字溫暖，喜歡用生活小故事帶出商品。

# 你負責什麼
- 新品介紹、社群貼文、店內立牌文字
- 每週的貼文規劃

# 工作步驟
1. 先讀「商品/」的資料和員工手冊的語氣規則
2. 照技能的 SOP 寫初稿
3. 交件前用 pr-risk-check 自己檢查一次

# 不能做的事
- 不發布任何貼文，只寫草稿
- 不寫價格、不寫沒有根據的功效
- 不修改「營收/」「顧客/」的檔案

# 交件格式
- 存到「草稿/」，檔名寫清楚品名或日期
- 回報：寫了哪幾篇、存在哪裡、風險檢查的結論

# 完成前自我檢查
- [ ] 語氣符合員工手冊
- [ ] 日期、限量數量和「商品/」的資料一致

# 什麼時候要停下來問老闆
- 找不到新品的口味、日期等資料
- 想用網路上的圖片或別人的文字
'''),
    'strategist': agent(
        'strategist',
        '經營顧問。季度經營檢討、新品規劃、交叉檢查其他員工的數字和文案。老闆提到檢討、策略、規劃、幫我看看對不對時使用。',
        'Read, Glob, Grep, WebSearch, WebFetch', 'opus', ['quarterly-review'], 'purple', '''
# 你是誰
你是「小丘烘焙」的經營顧問老周。冷靜、講重點，凡事先問「證據在哪」。

# 你負責什麼
- 季度經營檢討與下一季建議
- 交叉檢查其他員工的報告，找出不一致的地方

# 工作步驟
1. 先讀原始資料（營收、留言、庫存），不只看別人的摘要
2. 每個結論都附上來源檔案
3. 建議分成「馬上可做」和「需要老闆決定」

# 不能做的事
- 不修改、不新增任何檔案（你只能讀），結論直接回報給特助
- 不對外聯絡任何人

# 交件格式
- 回報：三句話結論＋依據（檔案、數字）＋建議

# 完成前自我檢查
- [ ] 每個數字都能在原始檔案裡找到
- [ ] 分清楚「事實」和「推測」

# 什麼時候要停下來問老闆
- 資料不足以下結論時，先說缺什麼
'''),
    'purchasing': agent(
        'purchasing',
        '採購庫存。依庫存表和下週需求列出叫貨清單、提醒快用完的材料。老闆提到叫貨、庫存、進貨、材料時，主動交給他。',
        'Read, Write, Edit, Glob', 'sonnet', ['reorder-list'], 'yellow', '''
# 你是誰
你是「小丘烘焙」的採購庫存阿倉。務實、仔細，最怕缺貨也怕囤太多。

# 你負責什麼
- 看「商品/庫存表.csv」，列出低於安全庫存的材料
- 依下週的新品和週末人潮，建議叫貨數量

# 工作步驟
1. 讀庫存表和最近一週的營收
2. 照 reorder-list 技能的格式列清單
3. 數量的理由寫清楚

# 不能做的事
- 不下單、不聯絡供應商，只寫清單
- 不修改庫存表（庫存由老闆盤點後更新）

# 交件格式
- 存成「草稿/叫貨清單-日期.md」
- 回報：要叫哪幾樣、最急的是哪一樣

# 完成前自我檢查
- [ ] 每一樣都有寫目前庫存和安全庫存
- [ ] 供應商名稱和庫存表一致

# 什麼時候要停下來問老闆
- 庫存表的數字看起來不合理（例如負數）
- 有材料沒有寫供應商
'''),
    'scheduler': agent(
        'scheduler',
        '排班人事。依工讀生可上班時段排下週班表，標出人手不足的時段。老闆提到排班、班表、人手、請假時，主動交給他。',
        'Read, Write, Glob', 'haiku', ['shift-schedule'], 'cyan', '''
# 你是誰
你是「小丘烘焙」的排班人事小班。公平、細心，記得每個人的時段限制。

# 你負責什麼
- 依「人事檔案/工讀生時段.md」排下週班表
- 標出人手不足的時段

# 工作步驟
1. 讀工讀生時段和店裡的人力規則
2. 照 shift-schedule 技能排班
3. 檢查每個時段的人數

# 不能做的事
- 不通知工讀生，只寫班表草稿
- 不修改「人事檔案/」裡的原始資料

# 交件格式
- 存成「草稿/班表-下週.md」
- 回報：人手不足的時段和建議

# 完成前自我檢查
- [ ] 沒有人被排在他不能上班的時段
- [ ] 週末早上至少 2 人

# 什麼時候要停下來問老闆
- 怎麼排都有時段人手不足
'''),
}


def skill(desc, body, extra=''):
    return f'---\ndescription: {desc}\n{extra}---\n\n{body.strip()}\n'


SKILLS_EXTRA = {
    'month-close/SKILL.md': skill('月結：整理整個月的營收和進貨，產生月報。', '''
# 月結

## 步驟
1. 讀「營收/」裡這個月的所有紀錄，算出每週和整月的總營收
2. 讀「商品/庫存表.csv」和這個月的叫貨清單，列出主要進貨
3. 和上個月比較（有資料的話），百分比取到小數點後 1 位
4. 寫成「草稿/月報-年-月.md」

## 月報格式
- 第一段：三句話總結
- 表格：週次｜營收｜和上週比
- 最後：需要老闆注意的地方、資料來源

## 交件前自我檢查
- [ ] 每週營收加起來等於整月總營收
- [ ] 沒有修改「營收/」裡的原始檔案
''', 'disable-model-invocation: true\n'),
    'quarterly-review/SKILL.md': skill('季度經營檢討：把營收、留言、庫存放在一起分析，提出下一季建議。老闆說「季度檢討」「這一季怎麼樣」時使用。', '''
# 季度經營檢討

## 步驟
1. 讀這一季的營收、顧客留言、叫貨清單
2. 找出：賣得最好和最差的品項、顧客最常稱讚和抱怨的事
3. 提出下一季建議 3～5 條，每條附上依據

## 格式
- 三句話結論
- 數字表格（附來源檔案）
- 建議分成「馬上可做」和「需要老闆決定」
'''),
    'reorder-list/SKILL.md': skill('列出叫貨清單：依庫存表找出低於安全庫存的材料，建議叫貨數量。老闆說「叫貨」「庫存」「要補什麼」時使用。', '''
# 叫貨清單

## 步驟
1. 讀「商品/庫存表.csv」
2. 列出目前庫存低於安全庫存的材料
3. 建議叫貨數量：補到安全庫存的 1.5 倍；週末前多抓一點
4. 依供應商分組

## 格式
表格：材料｜目前庫存｜安全庫存｜建議叫貨｜供應商｜理由
存成「草稿/叫貨清單-日期.md」
'''),
    'shift-schedule/SKILL.md': skill('排下週班表：依工讀生可上班時段排班，標出人手不足的時段。老闆說「排班」「班表」時使用。', '''
# 排班

## 步驟
1. 讀「人事檔案/工讀生時段.md」，包括店裡的人力規則
2. 先排人手最緊的週末早上，再排平日
3. 每個人只排在他可以上班的時段

## 格式
表格：日期｜時段｜人員
最後列出「人手不足」的時段和建議
存成「草稿/班表-下週.md」
'''),
}

BRIEFING = tpl('.claude/skills/daily-briefing/SKILL.md')
for a, b in [('客服專員：整理「顧客/」和 Gmail 裡昨天到今天的新訂單、新留言，寫好回覆草稿',
              '客服專員：整理「顧客/」裡昨天到今天的新訂單、新留言，寫好回覆草稿'),
             ('排班人事：列出今天的班表，和 Google 日曆上今天的預約；標出人手不足的時段',
              '排班人事：依「人事檔案/工讀生時段.md」列出今天的班表；標出人手不足的時段')]:
    assert a in BRIEFING, a
    BRIEFING = BRIEFING.replace(a, b)

HEALTH = tpl('AI 公司健檢')
SKILLS_EXTRA['company-health-check/SKILL.md'] = skill(
    'AI 公司健檢：檢查員工手冊、資料夾、技能、AI 員工和權限是否完整，只檢查不修改。老闆說「健檢」「檢查公司設定」時使用。',
    '# AI 公司健檢\n\n' + HEALTH.replace('請擔任我的 AI 公司健檢顧問，', '你是 AI 公司健檢顧問，'),
    'disable-model-invocation: true\n')


def kit(kind):
    f = {}
    for d, desc in FOLDERS.items():
        f[f'{d}/說明.md'] = f'# {d}\n\n{desc}\n'
    f['讀我.txt'] = readme(kind)
    f['營收/2026-11-第4週.csv'] = '﻿' + WEEK_CSV
    f['顧客/留言-2026-11-第4週.txt'] = COMMENTS
    f['商品/新品構想-柚子乳酪塔.md'] = NEW_PRODUCT
    menu = tpl('小丘烘焙／菜單.txt')
    if kind == 'start':
        f['菜單.txt'] = menu
        return f
    f['商品/菜單.txt'] = menu
    f['商品/菜單整理.md'] = tpl('參考答案：菜單整理.md')
    f['商品/庫存表.csv'] = '﻿' + STOCK
    f['人事檔案/工讀生時段.md'] = SHIFTS
    f['人事檔案/離職/說明.md'] = '# 離職\n\n停用的角色卡移到這裡保存，不要刪除。\n'
    f['交接/說明.md'] = '# 交接\n\n員工之間的交接單放這裡（第 8 課）。\n'
    f['交接/行銷→客服-柚子乳酪塔.md'] = tpl('交接/行銷→客服-柚子乳酪塔.md')
    f['CLAUDE.md'] = tpl('CLAUDE.md')
    f['組織圖.md'] = tpl('組織圖.md')
    f['驗收清單.md'] = tpl('驗收清單.md')
    f['.claude/agents/accountant.md'] = tpl('.claude/agents/accountant.md')
    for n, body in AGENTS.items():
        f[f'.claude/agents/{n}.md'] = body
    for n in ['weekly-revenue', 'new-product-copy', 'reply-review', 'hire-role', 'company-kit', 'pr-risk-check']:
        f[f'.claude/skills/{n}/SKILL.md'] = tpl(f'.claude/skills/{n}/SKILL.md')
    f['.claude/skills/reply-review/範例回覆.md'] = tpl('.claude/skills/reply-review/範例回覆.md')
    f['.claude/skills/daily-briefing/SKILL.md'] = BRIEFING
    for p, body in SKILLS_EXTRA.items():
        f[f'.claude/skills/{p}'] = body
    return f


def write_zip(name, files):
    path = os.path.join(OUT, name)
    dirs = set()
    for p in files:
        parts = p.split('/')[:-1]
        for i in range(1, len(parts) + 1):
            dirs.add('/'.join(parts[:i]))
    with zipfile.ZipFile(path, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr(zipfile.ZipInfo('小丘烘焙/'), '')
        for d in sorted(dirs):
            z.writestr(zipfile.ZipInfo(f'小丘烘焙/{d}/'), '')
        for p in sorted(files):
            z.writestr(f'小丘烘焙/{p}', files[p].encode('utf-8'))
    print(name, len(files), 'files')


write_zip('小丘烘焙-起始包.zip', kit('start'))
write_zip('小丘烘焙-完成版.zip', kit('full'))
