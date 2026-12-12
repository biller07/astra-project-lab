"use strict";

const $ = id => document.getElementById(id);
let cases = [];
const labels = { previous:"原版规则", baseline:"取末项", rule:"当前规则" };
const sourceKey = slot => slot === "baseline" ? $("method").value : "rule";
const slots = ["baseline", "rule"];
const guessed = (row, key) => row.gold === null && row[key] !== null;
const number = i => String(i + 1).padStart(2, "0");
const localTime = stamp => stamp ? stamp.slice(0, 16).replace("T", " ") : "保留未知";
const matches = (row, key) => row[key] === row.gold;
const nodes = [];
let index = 0;
let animations = [];

function add(parent, tag, text, cls) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  el.textContent = text;
  parent.append(el);
  return el;
}

function drawScores() {
  nodes.length = 0;
  $("numbers").replaceChildren();
  for (const slot of slots) $(slot + "-cells").replaceChildren();
  for (const [i, row] of cases.entries()) {
    const group = [add($("numbers"), "b", number(i))];
    for (const slot of slots) {
      const key = sourceKey(slot);
      const correct = matches(row, key);
      const button = add($(slot + "-cells"), "button", correct ? "✓" : "×",
        correct ? "cell correct" : "cell wrong");
      const verdict = guessed(row, key) ? "未知时误报" : correct ? "匹配" : "误判";
      button.title = [number(i), row.title, labels[key], verdict].join(" · ");
      button.setAttribute("aria-label", button.title);
      button.onclick = () => show(i);
      group.push(button);
    }
    nodes.push(group);
  }
  const unknown = cases.filter(row => row.gold === null).length;
  for (const slot of slots) {
    const key = sourceKey(slot);
    const score = $(slot + "-score");
    score.textContent = cases.filter(row => matches(row, key)).length;
    add(score, "small", " / " + cases.length);
    const guess = $(slot + "-guess");
    guess.textContent = cases.filter(row => guessed(row, key)).length;
    add(guess, "small", " / " + unknown);
  }
  const possible = cases.some(row => guessed(row, $("method").value));
  $("next-guess").disabled = !possible;
  $("next-guess").textContent = possible ? "下一次误报 →" : "对照组无误报";
}

function selectSet(name) {
  const revised = name === "revisions";
  cases = DATA[name].cases;
  $("revisions").setAttribute("aria-pressed", String(revised));
  $("original").setAttribute("aria-pressed", String(!revised));
  $("method").value = revised ? "previous" : "baseline";
  $("headline").textContent = revised ? "更正后，哪天才是" : "哪一天才是";
  $("intro").textContent = cases.length + " 条合成日程 · " + (revised
    ? "先封存答案，再对比修复前后。误报指无法确定截止时间时仍给出日期。"
    : "区分报名、投稿和评审。点选方格可以查看每一次判断。");
  drawScores();
  show(0);
}

function stop() {
  for (const a of animations) a.cancel();
  animations = [];
  $("progress").textContent = "";
}

function show(i) {
  stop();
  index = (i + cases.length) % cases.length;
  const row = cases[index];
  nodes.forEach(([label, ...cells], n) => {
    label.classList.toggle("selected", n === index);
    for (const cell of cells) cell.setAttribute("aria-pressed", String(n === index));
  });

  $("case-id").textContent = "样例 " + number(index);
  $("case-title").textContent = row.title;
  $("timeline").replaceChildren();
  for (const field of row.timeline.split(/[;；]/)) {
    const [label, value] = field.trim().split("=");
    const step = add($("timeline"), "li", "");
    add(step, "strong", label);
    add(step, "span", value);
  }
  for (const slot of slots) {
    const key = sourceKey(slot);
    const box = $(slot + "-answer");
    const correct = matches(row, key);
    box.replaceChildren();
    box.classList.toggle("wrong", !correct);
    add(box, "span", labels[key]);
    const value = add(box, "div", "");
    add(value, "strong", localTime(row[key]));
    add(value, "small", row[key] ? "UTC" + row[key].slice(-6) : "未给出具体时间");
    add(box, "b", guessed(row, key) ? "× 误报" : correct ? "✓ 匹配" : "× 误判");
  }
  $("expected").textContent = "参考答案　" + localTime(row.gold);
  $("reason").textContent = row.reason;
  $("basis").hidden = !row.basis;
  const utc = row.gold ? localTime(new Date(row.gold).toISOString()) + " UTC" : "未知";
  $("basis").textContent = row.basis ? "封存答案　" + utc + "　·　" + row.basis : "";
}

$("revisions").onclick = () => selectSet("revisions");
$("original").onclick = () => selectSet("original");
$("method").onchange = () => {
  drawScores();
  show(index);
};
$("next-guess").onclick = () => {
  for (let step = 1; step <= cases.length; step++) {
    const next = (index + step) % cases.length;
    if (guessed(cases[next], $("method").value)) return show(next);
  }
};
$("previous").onclick = () => show(index - 1);
$("next").onclick = () => show(index + 1);
$("about").onclick = () => $("help").parentElement.showModal();
document.addEventListener("keydown", event => {
  if (event.target === $("method") || event.altKey || event.metaKey || event.ctrlKey || document.querySelector("dialog[open]")) return;
  if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
  show(index + (event.key === "ArrowRight" ? 1 : -1));
  if (event.target.classList.contains("cell")) {
    event.target.parentElement.children[index].focus();
  }
});

// Animate the recorded outputs in order. Switching examples cancels the replay.
$("replay").onclick = () => {
  stop();
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("progress").textContent = "对照完成";
    return;
  }
  const sequence = [...$("timeline").children, $("baseline-answer"), $("rule-answer"), $("expected"), $("reason")];
  if (!$("basis").hidden) sequence.push($("basis"));
  let delay = 0;
  for (const element of sequence) {
    animations.push(element.animate([
      {opacity:.08, transform:"translateY(5px)"},
      {opacity:1, transform:"translateY(0)"}
    ], {duration:400, delay, easing:"ease-out", fill:"backwards"}));
    delay += element.classList.contains("answer") ? 800 : 310;
  }
  $("progress").textContent = "正在对照…";
  const current = animations;
  Promise.allSettled(current.map(a => a.finished)).then(() => {
    if (current === animations) $("progress").textContent = "对照完成";
  });
};
selectSet(location.hash === "#original" ? "original" : "revisions");
