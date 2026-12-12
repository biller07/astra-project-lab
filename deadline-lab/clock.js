"use strict";

// All decisions and round trips come from clock-data.js. The browser only
// formats evidence and keeps the current practice session in memory.
const $ = id => document.getElementById(id);
const places = {"Australia/Melbourne": "墨尔本", "Australia/Lord_Howe": "豪勋爵岛"};
const guesses = CLOCKS.map(() => ({choice: null, checked: false}));
let index = 0;
const pad = i => String(i).padStart(2, "0");
const dateTime = value => value.slice(0, 16).replace("T", " ");
const stampUTC = value => dateTime(value) + " UTC";

function add(parent, tag, text, cls = "") {
  const element = document.createElement(tag);
  element.textContent = text;
  if (cls) element.className = cls;
  parent.append(element);
  return element;
}

function explain(row) {
  const minutes = row.trialSecondsApart / 60;
  if (!row.region) {
    return "输入直接给出 UTC" + row.attempts[0].offset +
      "。用钟面减去偏移量即可。这里没有地区名，不能推断某地当时是否采用这个偏移。";
  }
  if (row.count === 0) {
    return "当地时钟向前跳了 " + minutes + " 分钟，跳过了这个读数。两种试算都换不回输入，需确认新的有效时刻。";
  }
  if (row.count === 2) {
    return "时钟回拨后，同一读数出现两次。两个 UTC 相差 " + minutes + " 分钟，都能换回原值。需确认是 " +
      row.attempts.map(a => a.offset).join(" 还是 ") + "。";
  }
  return "这个读数只出现一次。两种尝试采用相同偏移，得到同一 UTC，去重后只保留一个。";
}

function reveal(row) {
  $("result").textContent = "有效候选 " + row.count + " 个 · " +
    (row.count === 0 ? "时钟跳过" : row.count === 2 ? "时钟重复" : row.region ? "正常时间" : "明确偏移");
  $("decision").textContent = "投稿截止　" + (row.decision ? stampUTC(row.decision) : "未知，须复核");
  $("explanation").textContent = explain(row);
  const seen = new Set();
  for (const trial of row.attempts) {
    const same = seen.has(trial.utc);
    const kind = !trial.valid ? "failed" : same ? "duplicate" : "valid";
    const line = add($("attempts"), "div", "", "trial " + kind);
    const head = add(line, "div", "", "trial-head");
    add(head, "strong", "试用 UTC" + trial.offset);
    add(head, "b", !trial.valid ? "不符 · 排除" : same ? "同一 UTC · 已计" : "相符 · 计入");
    add(line, "code", "试算　" + stampUTC(trial.utc));
    add(line, "code", "回算　" + dateTime(trial.back) + " " + trial.back.slice(19));
    if (trial.valid) seen.add(trial.utc);
  }
  $("warning").textContent = row.decision
    ? "本题的截止时间取自实际解析器。"
    : "若直接采用第一次试算，会误报 " + stampUTC(row.attempts[0].utc) + "。";
}

function render() {
  const row = CLOCKS[index];
  const current = guesses[index];
  const done = guesses.filter(g => g.checked).length;
  const complete = done === CLOCKS.length;
  $("progress").textContent = "已核对 " + done + " / " + CLOCKS.length;
  [...$("steps").children].forEach((button, i) => {
    button.setAttribute("aria-current", i === index ? "step" : "false");
    button.setAttribute("aria-label", "第 " + (i + 1) + " 题，" + (guesses[i].checked ? "已核对" : "未核对"));
    button.className = guesses[i].checked ? "done" : "";
  });
  $("question").textContent = "第 " + pad(index + 1) + " 题 · 投稿截止";
  $("date").textContent = row.stamp.slice(0, 10);
  $("clock").textContent = row.stamp.slice(11, 16);
  $("place").textContent = row.region ? places[row.region] : "UTC" + row.attempts[0].offset;
  $("stamp").textContent = row.stamp;
  const [hour, minute] = row.stamp.slice(11, 16).split(":").map(Number);
  $("hour").setAttribute("transform", "rotate(" + (hour % 12 * 30 + minute / 2) + " 50 50)");
  $("minute").setAttribute("transform", "rotate(" + (minute * 6) + " 50 50)");
  for (let n = 0; n <= 2; n++) {
    const button = $("choice" + n);
    button.setAttribute("aria-pressed", String(n === current.choice));
    button.disabled = current.checked;
  }
  $("check").disabled = current.choice === null;
  $("check").hidden = current.checked;
  $("advance").textContent = complete ? "查看八题对照" : "下一道未核对题";
  $("retry").hidden = !current.checked;
  $("feedback").textContent = current.checked
    ? "你选了 " + current.choice + " 个，" + (current.choice === row.count ? "预测一致。" : "回算得到 " + row.count + " 个。")
    : current.choice === null ? "请选择 0、1 或 2 个。" : "已选 " + current.choice + " 个，可先改选。";
  $("waiting").hidden = current.checked;
  $("proof").hidden = !current.checked;
  for (const id of ["result", "decision", "explanation", "attempts", "warning", "answers"]) {
    $(id).replaceChildren();
  }
  if (current.checked) reveal(row);
  $("recap").hidden = !complete;
  if (complete) {
    for (const example of CLOCKS) {
      const li = add($("answers"), "li", "");
      add(li, "code", example.stamp);
      add(li, "span", example.count + " 个　" + (example.decision ? stampUTC(example.decision) : "未知，须复核"));
    }
  }
}

function select(i) {
  index = i;
  render();
  $("question").focus();
}

CLOCKS.forEach((_, i) => {
  const step = add($("steps"), "button", pad(i + 1));
  step.onclick = () => select(i);
});
for (let n = 0; n <= 2; n++) {
  $("choice" + n).onclick = () => {
    if (guesses[index].checked) return;
    guesses[index].choice = n;
    render();
  };
}
$("check").onclick = () => {
  const current = guesses[index];
  if (current.choice === null || current.checked) return;
  current.checked = true;
  render();
  $("result").focus();
};
$("advance").onclick = () => {
  if (!guesses[index].checked) return;
  for (let step = 1; step < CLOCKS.length; step++) {
    const i = (index + step) % CLOCKS.length;
    if (!guesses[i].checked) return select(i);
  }
  $("recap-title").focus();
};
$("retry").onclick = () => {
  guesses[index] = {choice:null, checked:false};
  select(index);
};
$("reset").onclick = () => {
  guesses.forEach(g => { g.choice = null; g.checked = false; });
  select(0);
};
render();
