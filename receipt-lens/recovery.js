/* Receipt Lens | MIT | Isolated practice page. */
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const sample = globalThis.RecoverySample;
  const receipt = sample.compare();
  const target = receipt.rows.find(row => row.name === sample.target);
  const labels = {
    uncertain: "无法确认", same: "内容一致", afterOnly: "仅在后次",
    changed: "内容变化", beforeOnly: "仅在前次",
    ok: "通过", missing: "缺失", damaged: "损坏", unverified: "待核查"
  };
  const counts = new Map();
  let run = null;

  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function size(n) {
    return n === null ? "—" : n.toLocaleString("en-US") + " B";
  }
  function line(row, index) {
    const tr = node("tr");
    if (row.name === sample.target) tr.className = "focus";
    const th = node("th");
    th.scope = "row";
    th.append(node("span", String(index + 1).padStart(2, "0"), "swatch"));
    tr.append(th);
    return tr;
  }
  function recorded(entry) {
    const td = node("td");
    if (!entry) td.textContent = "未列出";
    else if (entry.pending) td.append("待确认", node("code", "pending"));
    else td.append(size(entry.bytes), node("code", entry.sha256?.slice(0,8) || "无摘要"));
    return td;
  }
  function renderHistory(reveal) {
    $("history").replaceChildren(...receipt.rows.map((row,i) => {
      const tr = line(row,i);
      tr.append(recorded(row.before), recorded(row.after),
        node("td", reveal ? labels[row.status] : "?", reveal ? row.status : "unknown"));
      return tr;
    }));
  }
  function pressed(selector, active) {
    for (const button of document.querySelectorAll(selector)) {
      button.setAttribute("aria-pressed", String(button === active));
    }
  }
  function renderAudit({result,tail}, mode) {
    const indexed = new Map();
    for (const category of ["ok", "missing", "damaged", "unverified"]) {
      for (const item of result[category]) indexed.set(item.name, { ...item, category });
    }
    const observed = indexed.get(sample.target);
    $("current").replaceChildren(...receipt.rows.map((row,i) => {
      const tr = line(row,i);
      const item = indexed.get(row.name);
      tr.append(node("td", size(item.bytes)), node("td",
        item.category === "ok" ? item.reason : labels[item.category], item.category));
      return tr;
    }));
    const verdict = labels[observed.category];
    $("outcome").textContent = "第 2 张" + verdict + " · " + result.ok.length + " / " + result.expected + " 通过";
    $("outcome").className = observed.category;
    $("tail").textContent = tail ? tail.map(n => n.toString(16).padStart(2,"0")).join(" ") : "无文件可读";
    const notes = {
      ok: "当前文件与后次回执的大小、完整 SHA-256 都相符。这次体检无法补出前次摘要。",
      damaged: "文件名、大小、修改时间都没变。末字节从 02 变为 03，完整 SHA-256 不符，体检列为损坏。",
      missing: "当前样本中找不到这条路径。只能确认此处缺失，无法判断何时、为何缺失。",
      unverified: "文件未能完整读取，不能据此判定一致或缺失。"
    };
    $("finding").textContent = notes[observed.category];
    $("evidence").hidden = false;
    counts.set(mode, verdict);
    $("progress").textContent = "已试 " + counts.size + " / 3";
    if (counts.size === 3) {
      $("recap").textContent = "同一份后次清单，三种当前结果　原样" + counts.get("original") +
        " · 改 1 字节" + counts.get("changed") + " · 少一张" + counts.get("missing") +
        "。第 2 项的历史对比始终是「" + labels[target.status] + "」。";
      $("recap").hidden = false;
    }
  }
  async function inspect(button) {
    run?.abort();
    const check = run = new AbortController();
    const mode = button.dataset.mode;
    pressed("[data-mode]",button);
    $("waiting").hidden = true;
    $("audit").hidden = false;
    $("evidence").hidden = true;
    $("recap").hidden = true;
    $("outcome").className = "";
    $("outcome").textContent = "正在读取合成文件…";
    try {
      const observed = await sample.inspect(mode,check.signal);
      if (check === run) renderAudit(observed, mode);
    } catch {
      if (check !== run) return;
      $("outcome").textContent = "体检未完成，请重新选择样本。";
      $("evidence").hidden = true;
    }
  }
  function answer(button) {
    pressed("[data-answer]",button);
    renderHistory(true);
    const lead = button.dataset.answer === target.status ? "判断正确。" : "再看前次记录。";
    $("explain").textContent = lead + "第 2 项" + labels[target.status] + "。前次只有文件名和待确认标记，后次摘要无法证明前次内容。第 3 项仅在后次列出。";
    if ($("modes").disabled) {
      $("modes").disabled = false;
      inspect(document.querySelector('[data-mode="original"]'));
    }
  }
  const prompt = $("explain").textContent;
  function reset() {
    run?.abort();
    run = null;
    counts.clear();
    pressed("[data-answer], [data-mode]",null);
    renderHistory(false);
    $("explain").textContent = prompt;
    $("modes").disabled = true;
    $("progress").textContent = "已试 0 / 3";
    $("waiting").hidden = false;
    $("audit").hidden = $("evidence").hidden = $("recap").hidden = true;
    for (const id of ["current","outcome","tail","finding","recap"]) $(id).replaceChildren();
    document.querySelector("details").open = false;
  }
  for (const id of ["before","after"]) {
    $(id).textContent = sample[id];
    $("download-" + id).href = URL.createObjectURL(new Blob([sample[id]], {type:"application/json"}));
  }
  for (const button of document.querySelectorAll("[data-answer]")) button.onclick = () => answer(button);
  for (const button of document.querySelectorAll("[data-mode]")) button.onclick = () => inspect(button);
  $("reset").onclick = reset;
  reset();
})();
