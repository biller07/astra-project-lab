"use strict";

const $ = id => document.getElementById(id);
const labels = {
  ready:"可导出", ambiguous:"两个时刻", gap:"时钟跳过", incomplete:"缺少时区",
  closed:"已经截止", superseded:"旧公告", withdrawn:"已撤回", mismatch:"证据不符"
};
const names = {
  early:"02:25 · +11:00", repeat:"02:25 · 地区名", late:"02:25 · +10:00",
  gap:"跳过的钟面", normal:"正常钟面", floating:"未写时区", old:"原公告", new:"更正公告",
  closed:"到点关闭", withdrawn:"撤回公告"
};
const showUTC = stamp => stamp.slice(0,19).replace("T"," ") + " UTC";
let selected = 0;
let checkpoint = 0;

function button(container, text, action) {
  const el = document.createElement("button");
  el.textContent = text;
  el.onclick = action;
  $(container).append(el);
  return el;
}

function render() {
  const row = CALENDAR.cases[selected];
  const check = row.checks[checkpoint];
  const info = ICS.inspect(row.id, checkpoint);
  [...$("cases").children].forEach((b,i) => b.setAttribute("aria-pressed", String(i === selected)));
  [...$("checkpoints").children].forEach((b,i) => b.setAttribute("aria-pressed", String(i === checkpoint)));
  $("title").textContent = row.title;
  $("source").textContent = row.stamp;
  $("status").textContent = info ? labels.ready : check.code === "ready" ? labels.mismatch : labels[check.code];
  $("status").className = info ? "ready" : "blocked";
  $("count").textContent = "UTC 候选 · " + (row.count === null ? "无法计算" : row.count + " 个");
  $("candidates").replaceChildren();
  const candidates = row.candidates.length ? row.candidates.map(showUTC)
    : [row.count === null ? "未提供换算依据" : "没有能回到原钟面的 UTC 时刻"];
  for (const value of candidates) {
    const line = document.createElement("code");
    line.textContent = value;
    $("candidates").append(line);
  }
  $("reason").textContent = !info && check.code === "ready" ? "校验不一致，已停止导出。"
    : (row.replaces ? "本条替换原公告。 " : "") + check.reason;
  $("replacement").hidden = !row.supersededBy;
  $("message").textContent = "";
  $("preview").hidden = !info;
  $("blocked").hidden = Boolean(info);
  $("blocked").textContent = info ? "" : "不能导出 · " + $("status").textContent;
  $("start").textContent = info ? "DTSTART:" + info.start : "";
  $("local").textContent = info ? "写入 " + showUTC(row.decision) + "，仅标记投稿截止。" : "";
  $("filename").textContent = info ? info.filename : "";
  $("download").disabled = !info;
}

CALENDAR.checkpoints.forEach((stamp,i) => {
  button("checkpoints", showUTC(stamp).slice(0,-4), () => { checkpoint=i; render(); });
});
CALENDAR.cases.forEach((row,i) => {
  const b = button("cases", names[row.id], () => { selected=i; render(); });
  b.setAttribute("aria-label", names[row.id] + " · " + row.title);
});
$("replacement").onclick = () => {
  const next = CALENDAR.cases.findIndex(r => r.id === CALENDAR.cases[selected].supersededBy);
  if (next < 0) return;
  selected = next;
  render();
  $("title").focus();
};

$("download").onclick = () => {
  if ($("download").disabled) return;
  const file = ICS.create(CALENDAR.cases[selected].id, checkpoint);
  if (!file) {
    render();
    return;
  }
  const a = document.createElement("a");
  const url = URL.createObjectURL(file.blob);
  a.href = url;
  a.download = file.filename;
  a.hidden = true;
  document.body.append(a);
  try {
    a.click();
    $("message").textContent = "已请求下载，请核对下载列表。没有导入日历。";
  } finally {
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
};
render();
