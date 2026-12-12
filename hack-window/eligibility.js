"use strict";

// Time and policy come from separate computations. Changing the schedule must
// never fill in an unanswered policy question or widen a proxy permission.
const data = ELIGIBILITY;
const $ = id => document.getElementById(id);
const keys = Object.keys(data.fields);
const drafts = data.cases.map(() => ({picks:{}, checked:false}));
let current = 0;
let version = "updated";

function add(parent, tag, value, cls = "") {
  const el = document.createElement(tag);
  el.textContent = value;
  if (cls) el.className = cls;
  parent.append(el);
  return el;
}

function local(value) {
  return value.slice(0, 16).replace("T", " ");
}

function timing() {
  const item = data.cases[current];
  const win = item.windows[version];
  for (const v of ["original","updated"]) $(v).setAttribute("aria-pressed", String(v === version));
  $("window").textContent = data.times[win.status];
  $("window").className = win.status === "keep" ? "open" : "hold";
  $("deadline").textContent = "报名截止　" + (win.deadline ? local(win.deadline) : "未知");
  $("reference").textContent = "判断时刻　" + local(data.at) + " · 墨尔本";
  const previous = local(item.windows.original.deadline);
  const change = win.changes[0];
  if (change) {
    $("time-source").textContent = change.id + " 延期公告 · " + local(change.issued) +
      " 生效，原截止 " + previous + " 失效。" + (change.problem
        ? "新值 " + change.raw + " 未换算。" + change.problem + "。"
        : "新值 " + change.raw + " 已换算为墨尔本时间。");
  } else {
    $("time-source").textContent = version === "original"
      ? "仅用原日程作对照，判断时刻保持不变。到点即关闭。"
      : "本例没有适用的延期公告，沿用原日程。";
  }
  const paths = $("paths");
  paths.replaceChildren();
  $("note").textContent = "";
  $("outcome").hidden = !drafts[current].checked;
  if ($("outcome").hidden) return;
  for (const [label, result] of [["时间",data.times[win.status]],["本人方案",data.personal[item.personal]],
    ["代办边界",data.proxy[item.proxy]]]) {
    const box = add(paths,"div","");
    add(box,"small",label);
    add(box,"strong",result);
  }
  $("note").textContent = win.note;
}

function progress() {
  const draft = drafts[current];
  const count = Object.values(draft.picks).filter(Boolean).length;
  $("progress").textContent = draft.checked ? "已核对 · 可回看依据" : "已选 " + count + " / " + keys.length;
  $("review").disabled = draft.checked || count !== keys.length;
  $("review").hidden = draft.checked;
  $("next").hidden = !draft.checked;
  $("next").textContent = drafts.every(d => d.checked) ? "查看六题对照" : "下一道未核对题";
}

function compareAll() {
  const list = $("summary-list");
  list.replaceChildren();
  $("totals").textContent = "";
  $("comparison").hidden = !drafts.every(d => d.checked);
  if ($("comparison").hidden) return;
  const count = key => data.cases.filter(r => r.windows[key].status === "keep").length;
  $("totals").textContent = "仅看原日程有 " + count("original") + " 场在报名时限内，加入延期公告后有 " +
    count("updated") + " 场。留意灯塔拼图和折纸海港的变化。延期不会改变参赛条件或代理权限。";
  data.cases.forEach((r, i) => {
    const li = add(list, "li", "");
    add(li,"button",r.title).onclick = () => show(i);
    add(li,"span",data.times[r.windows.original.status] + " → " + data.times[r.windows.updated.status]);
    add(li,"span",data.personal[r.personal]);
    add(li,"span",data.proxy[r.proxy]);
  });
}

function render() {
  const item = data.cases[current];
  const draft = drafts[current];
  $("name").textContent = item.id + " · " + item.title + "　" + item.edition;
  [...$("events").children].forEach((button,i) => {
    button.setAttribute("aria-current",i === current ? "step" : "false");
    button.setAttribute("aria-label",data.cases[i].title + (drafts[i].checked ? "，已核对" : "，未核对"));
    button.className = drafts[i].checked ? "done" : "";
  });
  $("terms").replaceChildren();
  const returns = item.terms.map((term,i) => {
    const li = add($("terms"),"li","");
    li.id = "term-" + i;
    li.tabIndex = -1;
    add(li,"b",term.ref);
    add(li,"p",term.text);
    const back = add(li,"button","返回核对项","back");
    back.hidden = true;
    return back;
  });
  $("checks").replaceChildren();
  for (const key of keys) {
    const box = add($("checks"),"div","","field");
    const label = add(box, "label", data.fields[key]);
    const select = add(box, "select", "");
    select.id = "pick-" + key;
    label.htmlFor = select.id;
    add(select,"option","请选择").value = "";
    for (const [value, title] of Object.entries(data.choices)) add(select,"option",title).value = value;
    select.value = draft.picks[key] || "";
    select.disabled = draft.checked;
    select.onchange = () => {
      if (draft.checked) return;
      draft.picks[key] = select.value;
      progress();
    };
    if (!draft.checked) continue;
    const check = item.checks[key];
    const agrees = check.answer === draft.picks[key];
    const evidence = add(box,"div","",agrees?"answer same":"answer different");
    add(evidence,"strong",(agrees?"一致 · ":"再看 · ") + data.choices[check.answer]);
    if (check.references.length) {
      for (const ref of check.references) {
        const source = item.terms.findIndex(t => t.ref === ref);
        const link = add(evidence,"button",ref);
        link.setAttribute("aria-label","回看" + ref);
        // Different questions can cite the same paragraph. Restore the exact
        // triggering button, including when a question has two opposing sources.
        link.onclick = () => {
          for (const button of returns) button.hidden = true;
          const back = returns[source];
          back.hidden = false;
          back.textContent = "返回第 " + (keys.indexOf(key) + 1) + " 项";
          back.setAttribute("aria-label", back.textContent + " · " + data.fields[key] + " · " + ref);
          back.onclick = () => {
            back.hidden = true;
            link.focus();
          };
          $("terms").children[source].focus();
        };
      }
    } else {
      add(evidence,"span","公告未覆盖本项");
    }
    add(evidence,"p", data.guidance[key]);
  }
  progress();
  timing();
  compareAll();
}

function show(i) {
  current = i;
  render();
  $("name").focus();
}

data.cases.forEach((item,i) => {
  const button = add($("events"),"button","");
  add(button,"span",String(i+1).padStart(2,"0"));
  add(button,"strong",item.title);
  button.onclick = () => show(i);
});
for (const v of ["original","updated"]) $(v).onclick = () => { version = v; timing(); };
$("review").onclick = () => {
  if ($("review").disabled) return;
  drafts[current].checked = true;
  render();
  $("decision").focus();
};
$("next").onclick = () => {
  for (let step = 1; step < drafts.length; step++) {
    const i = (current + step) % drafts.length;
    if (!drafts[i].checked) return show(i);
  }
  $("recap").focus();
};
$("reset").onclick = () => {
  drafts[current] = {picks:{}, checked:false};
  render();
  $("checks").children[0].querySelector("select").focus();
};
render();
