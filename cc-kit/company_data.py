"""AI 商品經營公司：虛構練習資料（霧山茶屋）和固定答案。

build_company_kit.py 用它產生「經營資料/」的檔案；答案也會在這裡算出來，
教材和完成版引用的數字都以這裡為準。
"""
import datetime

MARK = '# 虛構練習資料：霧山茶屋是虛構品牌，以下數字都是練習用，不是真實市場資料'

BOX = '冷泡茶隨行禮盒'
REFILL = '冷泡茶補充包（6 入）'
BOX_PRICE = 690
REFILL_PRICE = 180

# ---------- 第 1 階段：競品、問卷 ----------
COMPETITORS = [
    # 名稱, 類型, 售價, 內容, 評價數, 平均星等, 最常見的負評
    ('A 牌冷泡瓶禮盒', '禮盒', 890, '玻璃瓶 500ml＋茶包 10 入', 312, 4.3, '瓶蓋會漏水'),
    ('B 牌隨行茶具組', '禮盒', 1280, '不鏽鋼瓶＋茶葉罐', 145, 4.6, '太重，不好帶出門'),
    ('C 牌冷泡茶包', '單品', 450, '茶包 20 入', 890, 4.4, '包裝普通，不適合送禮'),
    ('D 牌玻璃隨行瓶', '單品', 520, '玻璃瓶 450ml', 560, 4.1, '濾網難清洗'),
    ('E 牌節慶茶禮盒', '禮盒', 980, '茶葉罐 3 罐', 230, 4.5, '要熱水泡，不能直接冷泡'),
    ('F 牌冷泡壺組', '禮盒', 760, '冷泡壺 1L＋茶包 6 入', 188, 4.2, '壺太大，不能帶出門'),
    ('G 牌企業送禮茶盒', '禮盒', 650, '茶包 12 入＋卡片', 95, 4.0, '茶包太少'),
    ('H 牌隨行冷泡瓶', '單品', 390, '塑膠瓶 600ml', 1020, 3.9, '有塑膠味'),
]

# 30 份問卷：用途、送禮對象、可接受價格帶、最在意
_USE = ['送禮'] * 18 + ['自用'] * 12
_BAND = (['600–799 元'] * 13 + ['400–599 元'] * 9 + ['800 元以上'] * 5 + ['400 元以下'] * 3)
_CARE = (['不漏水'] * 11 + ['外型好看'] * 7 + ['好清洗'] * 6 + ['茶的口味'] * 4 + ['包裝'] * 2)
_AGE = ['25–34 歲', '35–44 歲', '45–54 歲', '25–34 歲', '35–44 歲', '18–24 歲']
_TO = ['同事', '家人', '朋友', '客戶', '長輩', '伴侶']
_NOTE = ['想帶去辦公室喝', '送禮要看起來有質感', '最怕包包被弄濕', '希望瓶子好洗', '茶要好喝',
         '可以寫卡片', '想要小一點的瓶子', '希望有不同口味']


def survey_rows():
    # 用固定的錯位排列，讓每一欄的分布照上面的數量，但不會整齊地排在一起
    rows = []
    for i in range(30):
        use = _USE[(i * 7) % 30]
        rows.append((f'Q{i + 1:02d}', _AGE[i % 6], use, _TO[i % 6] if use == '送禮' else '—',
                     _BAND[(i * 11) % 30], _CARE[(i * 13) % 30], _NOTE[i % 8]))
    return rows


# ---------- 第 4 階段：供應商報價、成本 ----------
SUPPLIERS = [
    # 供應商, 品項, 單價, 最低訂購量, 交期天數, 可印 Logo, 打樣費, 備註
    ('甲工坊', '玻璃冷泡瓶 500ml', 128, 1000, 45, '可以', 3000, '瓶蓋雙層矽膠密封'),
    ('乙製造', '玻璃冷泡瓶 500ml', 145, 300, 21, '可以', 1500, '瓶蓋單層矽膠圈；升級雙層密封每支加 12 元'),
    ('丙貿易', '玻璃冷泡瓶 500ml', 98, 3000, 60, '不行', 0, '沒有矽膠圈，靠螺紋密合'),
]
CHOSEN = '乙製造'
FIRST_BATCH = 300
PART_COSTS = [('茶包 6 入（自家現有茶包）', 54), ('禮盒包材', 38), ('出貨包材', 22)]
FIXED_COSTS = [('禮盒設計', 8000), ('商品攝影', 6000)]   # 打樣費另外看選哪一家
SEAL_UPGRADE = 12

# ---------- 第 6～8 階段：上市後 4 週（2026-12-07 一 ～ 2027-01-03 日） ----------
START = datetime.date(2026, 12, 7)
BOX_DAILY = [
    [4, 5, 5, 6, 6, 8, 8],
    [6, 7, 8, 8, 9, 10, 10],
    [9, 10, 11, 12, 13, 9, 7],
    [8, 9, 9, 10, 11, 9, 8],
]
REFILL_DAILY = [
    [1, 1, 2, 2, 2, 2, 2],
    [2, 2, 2, 3, 3, 3, 3],
    [3, 3, 4, 4, 4, 4, 3],
    [4, 4, 4, 4, 5, 5, 4],
]
RETURNS = [
    # 日期, 訂單編號, 數量, 原因
    ('2026-12-10', 'W1-031', 1, '瓶蓋漏水'),
    ('2026-12-16', 'W2-008', 1, '運送破損'),
    ('2026-12-19', 'W2-047', 1, '瓶蓋漏水'),
    ('2026-12-23', 'W3-029', 1, '口味不合'),
    ('2026-12-29', 'W4-006', 1, '瓶蓋漏水'),
    ('2027-01-02', 'W4-051', 1, '運送破損'),
]
TRAFFIC = [
    # 週, 商品頁瀏覽, 加入購物車, 廣告花費
    ('第 1 週（12/07–12/13）', 2100, 168, 3500),
    ('第 2 週（12/14–12/20）', 2650, 221, 4200),
    ('第 3 週（12/21–12/27）', 3020, 262, 4800),
    ('第 4 週（12/28–01/03）', 2480, 205, 3000),
]
CS_MESSAGES = [
    # 日期, 類別, 留言
    ('2026-12-08', '出貨時間', '請問今天下單，聖誕節前收得到嗎？'),
    ('2026-12-09', '送禮卡片', '可以幫我附一張手寫卡片嗎？要送同事。'),
    ('2026-12-10', '瓶蓋漏水', '瓶子倒放在包包裡，蓋子那邊滲水，包包濕了一塊。'),
    ('2026-12-12', '清洗方式', '濾網可以用洗碗機洗嗎？'),
    ('2026-12-14', '出貨時間', '訂單三天了還沒出貨，想確認一下。'),
    ('2026-12-16', '運送破損', '收到時盒子凹了，瓶身有裂痕。'),
    ('2026-12-17', '送禮卡片', '卡片可以不要印價格嗎？是要送客戶的。'),
    ('2026-12-19', '瓶蓋漏水', '冷泡一整晚，早上帶出門就漏了。'),
    ('2026-12-20', '茶包口味', '有沒有不含咖啡因的口味？'),
    ('2026-12-22', '送禮卡片', '一次買五盒，可以每盒附不同的卡片嗎？'),
    ('2026-12-23', '茶包口味', '烏龍有點苦，泡的時間要縮短嗎？'),
    ('2026-12-26', '清洗方式', '瓶口有點小，刷子伸不進去。'),
    ('2026-12-28', '出貨時間', '元旦前下單會延到明年才出貨嗎？'),
    ('2026-12-29', '瓶蓋漏水', '蓋子轉緊了還是會滴，是不是矽膠圈沒裝好？'),
    ('2027-01-02', '運送破損', '外箱破了，禮盒角落壓壞，沒辦法送人。'),
    ('2027-01-03', '瓶蓋漏水', '朋友說送的瓶子會漏，有沒有可以換的蓋子？'),
]


def days():
    for w in range(4):
        for d in range(7):
            yield w, d, START + datetime.timedelta(days=w * 7 + d)


def daily_rows():
    """每天一列：日期、星期、禮盒數量、補充包數量、訂單數、營收。"""
    wk = '一二三四五六日'
    rows = []
    for w, d, day in days():
        b, r = BOX_DAILY[w][d], REFILL_DAILY[w][d]
        orders = b - b // 5 + (r + 1) // 2          # 有人一次買兩盒、有人只買補充包
        rows.append((day.isoformat(), wk[d], b, r, orders, b * BOX_PRICE + r * REFILL_PRICE))
    return rows


def answers():
    """固定答案：教材、完成版、檢查腳本都用這一份。"""
    a = {}
    rows = survey_rows()
    a['survey_gift'] = sum(1 for r in rows if r[2] == '送禮')
    bands = {}
    for r in rows:
        bands[r[4]] = bands.get(r[4], 0) + 1
    a['survey_top_band'] = max(bands.items(), key=lambda x: x[1])
    cares = {}
    for r in rows:
        cares[r[5]] = cares.get(r[5], 0) + 1
    a['survey_top_care'] = max(cares.items(), key=lambda x: x[1])
    gifts = [c[2] for c in COMPETITORS if c[1] == '禮盒']
    a['gift_price_range'] = (min(gifts), max(gifts))
    sup = {s[0]: s for s in SUPPLIERS}[CHOSEN]
    unit = sup[2] + sum(c for _, c in PART_COSTS)
    a['unit_cost'] = unit
    a['margin_pct'] = round((BOX_PRICE - unit) / BOX_PRICE * 100, 1)
    fixed = sum(c for _, c in FIXED_COSTS) + sup[6]
    a['fixed_cost'] = fixed
    a['breakeven'] = -(-fixed // (BOX_PRICE - unit))      # 無條件進位
    a['first_batch_total'] = FIRST_BATCH * unit + fixed
    # 首批現金回收：貨款已付，每賣一盒收回整個售價（不是毛利，否則商品成本會扣兩次）
    a['cash_recovery'] = -(-a['first_batch_total'] // BOX_PRICE)
    d = daily_rows()
    a['boxes'] = sum(r[2] for r in d)
    a['refills'] = sum(r[3] for r in d)
    a['orders'] = sum(r[4] for r in d)
    a['revenue'] = sum(r[5] for r in d)
    a['week_revenue'] = [sum(r[5] for r in d[w * 7:(w + 1) * 7]) for w in range(4)]
    a['week_orders'] = [sum(r[4] for r in d[w * 7:(w + 1) * 7]) for w in range(4)]
    a['week_conv'] = [round(a['week_orders'][w] / TRAFFIC[w][1] * 100, 1) for w in range(4)]
    a['returns'] = sum(r[2] for r in RETURNS)
    a['refund'] = a['returns'] * BOX_PRICE
    a['net_revenue'] = a['revenue'] - a['refund']
    reasons = {}
    for r in RETURNS:
        reasons[r[3]] = reasons.get(r[3], 0) + r[2]
    a['return_top'] = max(reasons.items(), key=lambda x: x[1])
    cats = {}
    for m in CS_MESSAGES:
        cats[m[1]] = cats.get(m[1], 0) + 1
    a['cs_rank'] = sorted(cats.items(), key=lambda x: -x[1])
    a['stock_left'] = FIRST_BATCH - a['boxes']
    box_net = a['boxes'] * BOX_PRICE - a['refund']
    a['actual_gross'] = box_net - a['boxes'] * unit
    a['actual_margin_pct'] = round(a['actual_gross'] / box_net * 100, 1)
    a['unit_cost_new'] = unit + SEAL_UPGRADE
    a['margin_new_pct'] = round((BOX_PRICE - unit - SEAL_UPGRADE) / BOX_PRICE * 100, 1)
    return a


def csv_text(header, rows):
    lines = [MARK, ','.join(header)]
    for r in rows:
        lines.append(','.join(str(x) for x in r))
    return '﻿' + '\n'.join(lines) + '\n'


def files():
    f = {}
    f['經營資料/競品清單.csv'] = csv_text(
        ['名稱', '類型', '售價', '內容', '評價數', '平均星等', '最常見的負評'], COMPETITORS)
    f['經營資料/顧客問卷.csv'] = csv_text(
        ['編號', '年齡', '用途', '送禮對象', '可接受價格帶', '最在意', '補充'], survey_rows())
    f['經營資料/供應商報價.csv'] = csv_text(
        ['供應商', '品項', '單價', '最低訂購量', '交期天數', '可印Logo', '打樣費', '備註'], SUPPLIERS)
    parts = '\n'.join(f'| {n} | {c} |' for n, c in PART_COSTS)
    fixed = '\n'.join(f'| {n} | {c:,} |' for n, c in FIXED_COSTS)
    f['經營資料/成本表.md'] = f'''{MARK}

# 成本表：{BOX}

## 每一盒的成本（不含隨行瓶）
隨行瓶的單價看選哪一家供應商（經營資料/供應商報價.csv）。

| 項目 | 每盒（元） |
|---|---|
{parts}

## 一次性的費用（不管賣幾盒都要花）
另外加上所選供應商的打樣費。

| 項目 | 金額（元） |
|---|---|
{fixed}

## 老闆的條件
- 首批最多 {FIRST_BATCH} 盒
- 售價先用 {BOX_PRICE} 元試算（老闆 2026-11-20 決定，可以再調整）
- 毛利率至少 55%
'''
    f['經營資料/每日銷售-上市後4週.csv'] = csv_text(
        ['日期', '星期', f'{BOX}（盒）', f'{REFILL}（包）', '訂單數', '營收（元）'], daily_rows())
    f['經營資料/退貨紀錄.csv'] = csv_text(['日期', '訂單編號', '數量（盒）', '原因', '處理方式', '退款金額（元）'],
                                      [r + ('全額退款', r[2] * BOX_PRICE) for r in RETURNS])
    f['經營資料/流量與廣告.csv'] = csv_text(['週', '商品頁瀏覽', '加入購物車', '廣告花費（元）'], TRAFFIC)
    msgs = '\n'.join(f'- {d}｜{c}｜{t}' for d, c, t in CS_MESSAGES)
    f['經營資料/客服留言-上市後4週.md'] = f'''{MARK}

# 客服留言：{BOX} 上市後 4 週

格式：日期｜類別｜留言（顧客名字已拿掉）

{msgs}
'''
    f['經營資料/說明.md'] = f'''# 經營資料

> 老闆提供的內部資料：報價單、成本表、銷售紀錄、客服留言、流量數字。AI 只讀、不改。
> 這些資料可以拿來計算和規劃；要寫進對外文案的數字，還是只能來自「品牌資料/」或這次的「本次確認的事實」。

## 現在這個資料夾裡的是練習資料
{MARK.lstrip('# ')}。換成自己的公司時，把這些檔案刪掉，放你自己的資料。

| 檔案 | 哪個階段用 |
|---|---|
| 競品清單.csv、顧客問卷.csv | 1 市場調查 |
| 成本表.md | 2 可行性、4 供應與定價 |
| 供應商報價.csv | 4 供應與定價、9 商品改善 |
| 每日銷售-上市後4週.csv、退貨紀錄.csv、流量與廣告.csv | 8 成效分析 |
| 客服留言-上市後4週.md | 7 訂單與售後、9 商品改善 |
'''
    return f


if __name__ == '__main__':
    import json
    print(json.dumps(answers(), ensure_ascii=False, indent=1))
