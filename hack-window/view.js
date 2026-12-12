"use strict";

const $ = id => document.getElementById(id);
const rows = DATA.rows;
const groups = {
  keep: ["候选", "线上且仍可报名", "#12a277", "#e2f7ef", "#06634a"],
  review: ["待核实", "缺少或冲突的时间", "#e7a12a", "#fff3d8", "#854f0e"],
  merged: ["已合并", "重复的赛事链接", "#6d95da", "#ebf1fc", "#355691"],
  expired: ["已截止", "报名时间已过", "#e27d65", "#fceee9", "#a23e29"],
  excluded: ["不收录", "未明确线上举办", "#92a1ac", "#eff2f4", "#455e6e"],
};
const members = key => rows.filter(r => r.status === key);
const timestamp = value => value ? value.replace("T", " ").slice(0, 16) : "时间未知";
const byId = new Map(rows.map(r => [r.id, r]));
const entries = new Map();
const buckets = new Map();
const paths = new Map();

function add(parent, tag, text, cls) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
}

function paint(node, key) {
  const [, , color, bg, fg] = groups[key];
  for (const [name, value] of Object.entries({color, bg, fg})) {
    node.style.setProperty(name === "color" ? "--c" : "--" + name, value);
  }
}

$("total").textContent = rows.length;
$("count").textContent = members("keep").length;
$("context").textContent = "墨尔本 " + timestamp(DATA.now) + "　·　另有 " + members("review").length + " 场待核实";
for (const row of rows) {
  const entry = add($("inputs"), "button", "", "entry");
  entries.set(row.id, entry);
  paint(entry, row.status);
  add(entry, "span", row.id, "code");
  add(entry, "strong", row.title);
  const source = add(entry, "span", row.source + " ", "source");
  add(source, "span", row.format, "tag");
  entry.onclick = () => select(entry.getAttribute("aria-pressed") === "true" ? null : row);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("stroke", groups[row.status][2]);
  path.setAttribute("pathLength", "1");
  paths.set(row.id, path);
  $("links").append(path);
}

for (const [key, [title, subtitle]] of Object.entries(groups)) {
  const button = add($("groups"), "button", "", "bucket");
  buckets.set(key, button);
  paint(button, key);
  add(button, "b", members(key).length);
  const titleBox = add(button, "span", "");
  add(titleBox, "strong", title);
  add(titleBox, "small", subtitle);
  button.onclick = () => select(null, $("scope").value === key ? "all" : key);
  $("scope").add(new Option(title + " · " + members(key).length, key));
}

// The curve endpoints follow the actual buttons, even after a font or width change.
function layout() {
  const box = $("links").getBoundingClientRect();
  const width = box.width;
  $("links").setAttribute("viewBox", "0 0 " + width + " " + box.height);
  for (const r of rows) {
    const a = entries.get(r.id).getBoundingClientRect();
    const b = buckets.get(r.status).getBoundingClientRect();
    const siblings = members(r.status);
    const y = a.top - box.top + a.height / 2;
    const z = b.top - box.top + b.height / 2 + (siblings.indexOf(r) - (siblings.length - 1) / 2) * 13;
    paths.get(r.id).setAttribute("d", "M0 " + y + " C" + width * .47 + " " + y + " " + width * .53 + " " + z + " " + width + " " + z);
  }
}
new ResizeObserver(layout).observe($("links"));
layout();

function family(r) {
  const root = r.merged_into || r.id;
  return rows.filter(x => (x.merged_into || x.id) === root);
}

function explain(r) {
  const siblings = family(r).filter(s => s !== r);
  const references = siblings.map(s => s.id + " " + timestamp(s.deadline));
  return r.reason + (references.length ? "　·　关联记录 " + references.join("、") : "");
}

function ledger(scope) {
  $("ledger").replaceChildren();
  for (const r of scope === "all" ? rows : members(scope)) {
    const tr = add($("ledger"), "tr", "");
    const name = add(tr, "td", r.title);
    add(name, "small", [r.id, r.source, r.format].join(" · "));
    const date = add(tr, "td", "");
    add(date, "time", timestamp(r.deadline));
    if (r.deadline?.length === 10) add(date, "small", "来源日期 · 未换算");
    const status = add(tr, "td", "");
    paint(add(status, "b", groups[r.status][0]), r.status);
    add(tr, "td", explain(r));
  }
}

let playing = [];
const hint = matchMedia("(max-width:650px)").matches ? "点选查看" : "点选一条线索或一种结果";
function stop() {
  for (const effect of playing) effect.cancel();
  playing = [];
  $("progress").textContent = hint;
}

function select(row, scope = "all") {
  stop();
  $("scope").value = scope;
  $("flow").classList.toggle("filtered", Boolean(row) || scope !== "all");
  const related = row ? family(row) : members(scope);
  for (const r of rows) {
    entries.get(r.id).setAttribute("aria-pressed", String(r === row));
    paths.get(r.id).classList.toggle("lit", related.includes(r));
  }
  for (const [key, bucket] of buckets) bucket.setAttribute("aria-pressed", String(key === scope));
  if (row) {
    $("focus").textContent = row.id + "　" + row.title + " → " + groups[row.status][0];
    $("why").textContent = timestamp(row.deadline) + "　·　" + explain(row);
  } else if (scope !== "all") {
    $("focus").textContent = groups[scope][0] + " · " + related.length + " 条";
    $("why").textContent = related.map(r => r.title).join("、") + "。下方明细已同步筛选。";
  } else {
    $("focus").textContent = "重复来源";
    const example = rows.find(r => r.merged_into && byId.get(r.merged_into).status === "review");
    $("why").textContent = example
      ? "「" + example.title + "」的两条记录指向同一链接，日期却不同。合并后仍需核实，点选 " + example.merged_into + " 查看。"
      : "相同链接的记录会合并。点选任意一条，查看它的去向和关联来源。";
  }
  ledger(scope);
}

$("scope").onchange = event => select(null, event.target.value);
$("about").onclick = () => $("help").parentElement.showModal();
$("replay").onclick = () => {
  select(null);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    $("progress").textContent = "筛选完成";
    return;
  }
  $("progress").textContent = "正在分组…";
  rows.forEach((r, i) => {
    const delay = i * 140;
    playing.push(entries.get(r.id).animate([{opacity:.25}, {opacity:1}], {duration:320, delay, fill:"backwards"}));
    playing.push(paths.get(r.id).animate([
      {strokeDasharray:"1 1", strokeDashoffset:"1", opacity:.9},
      {strokeDasharray:"1 1", strokeDashoffset:"0", opacity:.36}
    ], {duration:760, delay, fill:"backwards"}));
  });
  for (const [key, bucket] of buckets) {
    const delay = rows.reduce((t, r, i) => r.status === key ? i * 140 : t, 0) + 630;
    playing.push(bucket.animate([{opacity:.18, transform:"translateX(-4px)"}, {opacity:1, transform:"none"}],
      {duration:390, delay, fill:"backwards"}));
  }
  const current = playing;
  Promise.allSettled(current.map(a => a.finished)).then(() => {
    if (current === playing) $("progress").textContent = "筛选完成";
  });
};
select(null);
