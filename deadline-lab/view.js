"use strict";

const $ = id => document.getElementById(id);
const cases = DATA.cases;
const methods = { baseline:"取末项", rule:"核对标签" };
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

$("total").textContent = cases.length;
for (const [i, row] of cases.entries()) {
  const group = [add($("numbers"), "b", number(i))];
  for (const [key, label] of Object.entries(methods)) {
    const correct = matches(row, key);
    const button = add($(key + "-cells"), "button", correct ? "✓" : "×",
      correct ? "cell correct" : "cell wrong");
    button.title = [number(i), row.title, label, correct ? "匹配" : "误判"].join(" · ");
    button.setAttribute("aria-label", button.title);
    button.onclick = () => show(i);
    group.push(button);
  }
  nodes.push(group);
}

for (const key of Object.keys(methods)) {
  const score = $(key + "-score");
  score.textContent = cases.filter(row => matches(row, key)).length;
  add(score, "small", " / " + cases.length);
  const guess = $(key + "-guess");
  guess.textContent = cases.filter(row => row.gold === null && row[key] !== null).length;
  add(guess, "small", " 次");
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
  for (const [key, label] of Object.entries(methods)) {
    const box = $(key + "-answer");
    const correct = matches(row, key);
    box.replaceChildren();
    box.classList.toggle("wrong", !correct);
    add(box, "span", label);
    const value = add(box, "div", "");
    add(value, "strong", localTime(row[key]));
    add(value, "small", row[key] ? "UTC" + row[key].slice(-6) : "未给出具体时间");
    add(box, "b", correct ? "✓ 匹配" : "× 误判");
  }
  $("expected").textContent = "参考答案　" + localTime(row.gold);
  $("reason").textContent = row.reason;
}

$("previous").onclick = () => show(index - 1);
$("next").onclick = () => show(index + 1);
$("about").onclick = () => $("help").parentElement.showModal();
document.addEventListener("keydown", event => {
  if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector("dialog[open]")) return;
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
show(0);
