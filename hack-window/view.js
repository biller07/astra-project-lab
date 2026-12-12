"use strict";

const $ = id => document.getElementById(id);
let rows = DATA.rows;
let frame = REPLAY[0];
const groups = {
  keep: ["候选", "报名时限内，资格另核", "#12a277", "#e2f7ef", "#06634a"],
  review: ["待核实", "时间缺失、冲突或撤回", "#e7a12a", "#fff3d8", "#854f0e"],
  merged: ["已合并", "重复的赛事链接", "#6d95da", "#ebf1fc", "#355691"],
  expired: ["已截止", "报名时间已过", "#e27d65", "#fceee9", "#a23e29"],
  excluded: ["不收录", "未明确线上举办", "#92a1ac", "#eff2f4", "#455e6e"],
};
const members = key => rows.filter(r => r.status === key);
const timestamp = value => value ? value.replace("T", " ").slice(0, 16) : "时间未知";
let byId = new Map(rows.map(r => [r.id, r]));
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
for (const row of rows) {
  const entry = add($("inputs"), "button", "", "entry");
  entries.set(row.id, entry);
  paint(entry, row.status);
  add(entry, "span", row.id, "code");
  add(entry, "strong", row.title);
  const source = add(entry, "span", row.source + " ", "source");
  add(source, "span", row.format, "tag");
  entry.onclick = () => select(entry.getAttribute("aria-pressed") === "true" ? null : byId.get(row.id));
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
    const gap = Math.min(13, (b.height - 12) / Math.max(siblings.length - 1, 1));
    const z = b.top - box.top + b.height / 2 + (siblings.indexOf(r) - (siblings.length - 1) / 2) * gap;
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
  const references = siblings.map(s => s.id + " " + (s.source_deadline && !s.deadline ? "旧值失效" : timestamp(s.deadline)));
  return r.reason + (references.length ? "　·　关联记录 " + references.join("、") : "");
}

const stageName = {registration: "报名", submission: "交稿"};
const actionName = {source: "原值", announce: "公布", correct: "更正", extend: "延期", withdraw: "撤回"};
const compact = value => timestamp(value).slice(5).replace("-", "/");
const hasSubmission = row => row.history?.some(h => h.stage === "submission");

function previousValue(entry) {
  if (!entry.raw) return "未定";
  if (entry.deadline) return compact(entry.deadline);
  if (entry.action === "source") return compact(entry.raw);
  return entry.raw + "（未换算）";
}

function inspect(item) {
  const row = byId.get(item.merged_into || item.id);
  const history = row.history || family(row).map(r => ({
    id: r.id, action: "source", stage: "registration", raw: r.deadline
  }));
  const issues = history.filter(h => h.issued);
  const current = issues.find(h => h.issued === frame.now) ||
    (frame.focus === row.id && issues.filter(h => h.stage === "registration").at(-1)) || issues.at(-1);
  const unknown = row.status === "review" && !row.history;
  const decision = $("decision");
  decision.replaceChildren();
  add(decision, "strong", row.id + " · " + row.title);
  paint(add(decision, "b", groups[row.status][0]), row.status);
  add(decision, "span", "报名　" + (row.deadline && !unknown ? compact(row.deadline) : "待核"));
  add(decision, "span", "交稿　" + (row.submission ? compact(row.submission) : hasSubmission(row) ? "待核" : "未提供"));
  let summary = row.reason;
  if (current) {
    const previous = history.filter(h => h.replaced_by?.includes(current.id));
    const old = previous.map(previousValue).join("、");
    summary = current.issued.slice(11, 16) + " " + stageName[current.stage] + actionName[current.action] +
      (previous.length ? "，旧值 " + old + " 失效" : "") + "。" + row.reason + "。";
  } else if (row.status === "keep") {
    summary = "当前仅有报名截止依据，交稿时间和参赛资格仍需核实。";
  }
  $("change").textContent = summary;
  $("inspection").classList.toggle("caution", row.status === "review");
  $("evidence-title").textContent = "截止依据 · " + history.length + " 条　查看原值与失效时间";
  const trail = $("trail");
  trail.replaceChildren();
  for (const h of history) {
    const li = add(trail, "li", "");
    const origin = h.issued ? compact(h.issued) + " 公告" : byId.get(h.id).format + " 订阅";
    add(li, "strong", h.id + " · " + origin);
    const body = add(li, "div", stageName[h.stage] + actionName[h.action] + "　");
    add(body, h.until ? "s" : "span", h.raw || "无日期");
    if (h.deadline) add(body, "small", "墨尔本 " + compact(h.deadline));
    if (h.problem) add(body, "small", h.problem, "problem");
    const state = h.problem || unknown ? "人工复核" : "当前依据";
    add(li, "span", h.until ? compact(h.until) + " 失效 · " + h.replaced_by.join("、")
      : state, h.until ? "obsolete" : "");
  }
}

function ledger(scope) {
  $("ledger").replaceChildren();
  for (const r of scope === "all" ? rows : members(scope)) {
    const tr = add($("ledger"), "tr", "");
    const name = add(tr, "td", r.title);
    add(name, "small", [r.id, r.source, r.format].join(" · "));
    const date = add(tr, "td", "");
    add(date, "time", "报名 " + (r.deadline ? timestamp(r.deadline) : r.merged_into ? "原值失效" : "待核"));
    if (r.deadline?.length === 10) add(date, "small", "来源日期 · 未换算");
    if (hasSubmission(r)) add(date, "small", "交稿 " + (r.submission ? timestamp(r.submission) : "待核实"));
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
  inspect(row || byId.get(frame.focus));
  if (row) {
    $("focus").textContent = row.id + "　" + row.title + " → " + groups[row.status][0];
    $("why").textContent = "报名 " + (row.deadline ? timestamp(row.deadline) : "无有效时刻") + "　·　" + explain(row);
  } else if (scope !== "all") {
    $("focus").textContent = groups[scope][0] + " · " + related.length + " 条";
    $("why").textContent = related.length ? related.map(r => r.title).join("、") + "。下方明细已同步筛选。" : "此时没有符合该分组的记录。";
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
function showFrame(index) {
  frame = REPLAY[index];
  const changed = new Map(frame.changes.map(r => [r.id, r]));
  rows = DATA.rows.map(r => changed.get(r.id) || r);
  byId = new Map(rows.map(r => [r.id, r]));
  $("count").textContent = members("keep").length;
  $("context").textContent = "墨尔本 " + timestamp(frame.now) + "　·　另有 " + members("review").length + " 场待核实";
  [...$("moments").children].forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
  for (const r of rows) {
    paint(entries.get(r.id), r.status);
    paths.get(r.id).setAttribute("stroke", groups[r.status][2]);
  }
  for (const [key, btn] of buckets) {
    const count = members(key).length;
    btn.querySelector("b").textContent = count;
    $("scope").querySelector('[value="' + key + '"]').textContent = groups[key][0] + " · " + count;
  }
  select(index ? byId.get(frame.focus) : null);
  layout();
}

REPLAY.forEach((snapshot, i) => {
  const btn = add($("moments"), "button", "");
  add(btn, "time", snapshot.now.slice(11, 16));
  add(btn, "span", snapshot.label);
  btn.onclick = () => showFrame(i);
});
showFrame(0);

// Keep the edition comparison independent of the eleven original feed rows.
function showEdition(index) {
  const snapshot = EDITIONS[index];
  [...$("edition-options").children].forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
  const ambiguous = snapshot.unresolved_notices?.[0];
  const cards = $("edition-cards");
  cards.replaceChildren();
  const main = snapshot.rows.filter(r => !r.merged_into).sort((a, b) => a.edition.localeCompare(b.edition));
  const affected = main.find(r => r.history?.some(h => h.issued === snapshot.now));
  const notice = ambiguous || affected.history.find(h => h.issued === snapshot.now);
  $("edition-notice").textContent = "墨尔本 " + timestamp(snapshot.now) + "　·　" + notice.id + " " +
    (affected?.edition || "届次未知") + " " + stageName[notice.stage] + actionName[notice.action];
  for (const row of main) {
    const card = add(cards, "article", "");
    paint(card, row.status);
    add(card, "b", groups[row.status][0]);
    add(card, "strong", row.edition + " · " + row.title);
    add(card, "p", row.deadline ? "报名截止　" + timestamp(row.deadline) : row.reason);
    const ids = snapshot.rows.filter(s => s.id === row.id || s.merged_into === row.id).map(s => s.id);
    const notices = (row.history || []).filter(h => h.issued).map(h => h.id);
    add(card, "small", "来源 " + ids.join("、") + "　·　" +
      (notices.length ? "已应用 " + notices.join("、") : "未应用公告"));
  }
  $("edition-conclusion").textContent = ambiguous
    ? "无法确认撤回范围。两届都要复核，不把旧日期当作可报名依据。"
    : notice.action === "extend" ? "第八届的延期只改第八届。第七届仍保留撤回记录。"
    : "第七届撤回。第八届的 RSS 与日历仍可相互印证，原截止时间不变。";
}

["标明第七届", "缺少届次", "第八届延期"].forEach((label, i) => {
  const button = add($("edition-options"), "button", label);
  button.onclick = () => showEdition(i);
});
showEdition(0);
