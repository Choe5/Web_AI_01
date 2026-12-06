/**
 * 繁中版新增：把小人頭上的狀態翻成中文。
 *
 * 伺服器送來的狀態維持英文（程式靠它判斷動作，例如 Reading → 看書的動畫），
 * 只在畫面顯示的時候翻譯。已經是中文的文字原樣傳回。
 */

const PREFIXES: Array<[RegExp, string]> = [
  [/^Subtask:\s*/, '派工：'],
  [/^Reading\s+/, '讀取 '],
  [/^Editing notebook$/, '編輯筆記本'],
  [/^Editing\s+/, '修改 '],
  [/^Writing\s+/, '寫入 '],
  [/^Running:\s*/, '執行指令：'],
  [/^Creating team:\s*/, '建立團隊：'],
  [/^-> /, '傳訊息給 '],
  [/^Using\s+/, '使用 '],
];

const EXACT: Record<string, string> = {
  Reading: '讀取檔案',
  Editing: '修改檔案',
  Writing: '寫入檔案',
  'Searching files': '找檔案',
  'Searching code': '搜尋內容',
  'Fetching web content': '讀取網頁',
  'Searching the web': '上網搜尋',
  'Running subtask': '派工中',
  'Waiting for your answer': '等你回答',
  Planning: '規劃中',
  'Creating team': '建立團隊',
  'Sending message': '傳訊息',
  'Waiting for input': '等你回覆',
  'Needs approval': '等你核准',
  Idle: '待命',
  Subtask: '派工',
  Done: '完成',
};

export function zhStatus(status: string): string {
  if (!status) return status;
  const exact = EXACT[status];
  if (exact) return exact;
  for (const [re, zh] of PREFIXES) {
    if (re.test(status)) return status.replace(re, zh);
  }
  return status;
}

/** 派工標籤「職稱｜工作」拆成兩行；沒有「｜」時 title 是 null。 */
export function splitRoleLabel(text: string): { title: string | null; rest: string } {
  const i = text.indexOf('｜');
  if (i < 0) return { title: null, rest: text };
  return { title: text.slice(0, i), rest: text.slice(i + 1) };
}

/** 模型代號縮成系列名稱，例如 claude-sonnet-5-5 → Sonnet。認不出來就照原樣；沒有就空字串。 */
export function modelShort(id?: string): string {
  if (!id) return '';
  const m = /(opus|sonnet|haiku|fable)/i.exec(id);
  return m ? m[1][0].toUpperCase() + m[1].slice(1).toLowerCase() : id;
}
