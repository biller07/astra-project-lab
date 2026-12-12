// In-memory exercise for the same JavaScript and fixture as calendar.html.
// Node 18+ built-ins only. No calendar connection, browser or disk output.
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const sandbox = vm.createContext({Blob, TextEncoder});
for (const name of ["calendar-data.js", "ics.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, name), "utf8"), sandbox, {filename:name});
}
const {CALENDAR, ICS} = vm.runInContext("({CALENDAR, ICS})", sandbox);
const targets = {early:"20270403T152500Z", late:"20270403T162500Z",
  normal:"20271002T162500Z", new:"20261231T230509Z"};
const steps = [["early","late","normal","new"], ["late","normal"]];
const times = ["20261213T010000Z", "20270403T152500Z"];

async function read(blob) {
  assert.equal(blob.type, "text/calendar;charset=utf-8");
  const bytes = Buffer.from(await blob.arrayBuffer());
  const raw = new TextDecoder("utf-8", {fatal:true, ignoreBOM:true}).decode(bytes);
  assert.ok(raw.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(raw.endsWith("END:VCALENDAR\r\n"));
  assert.ok(raw.includes("\r\n "));
  for (const line of raw.slice(0,-2).split("\r\n")) {
    assert.doesNotMatch(line, /[\r\n]/);
    assert.ok(line && Buffer.byteLength(line) <= 75, "physical line width");
  }
  const lines = raw.slice(0,-2).replaceAll("\r\n ", "").split("\r\n");
  assert.deepEqual(lines.map(s => s.split(":")[0]), ["BEGIN","VERSION","PRODID","BEGIN",
    "UID","DTSTAMP","DTSTART","SUMMARY","DESCRIPTION","TRANSP","END","END"]);
  assert.equal(lines[3], "BEGIN:VEVENT");
  assert.equal(lines[10], "END:VEVENT");
  assert.equal(lines[9], "TRANSP:TRANSPARENT");
  return lines;
}

async function run() {
  const ids = new Map();
  let allowed = 0, blocked = 0;
  for (const [i, ready] of steps.entries()) {
    for (const row of CALENDAR.cases) {
      const file = ICS.create(row.id,i);
      if (!ready.includes(row.id)) {
        assert.equal(file, null);
        assert.equal(ICS.inspect(row.id,i), null);
        blocked++;
        continue;
      }
      const start = targets[row.id];
      assert.equal(file.filename, "deadline-" + row.id + "-" + start + ".ics");
      const lines = await read(file.blob);
      assert.equal(lines[6], "DTSTART:" + start);
      assert.equal(lines[5], "DTSTAMP:" + times[i]);
      assert.equal(lines[7], "SUMMARY:【合成练习】" + row.title + " · 投稿截止");
      assert.ok(lines[8].includes("\\n原始读数 " + row.stamp + "\\n"));
      assert.ok(lines[8].endsWith("设计\\\\展陈\\,投稿\\;" + row.id));
      assert.equal(lines[4], ids.get(row.id) || "UID:" + row.uid);
      ids.set(row.id, lines[4]);
      allowed++;
    }
  }
  assert.equal(new Set(ids.values()).size, 4);
  assert.deepEqual([allowed,blocked], [6,14]);
  for (const args of [["unknown",0],["../early",0],["early",-1],["early","0"],["early",2]]) {
    assert.equal(ICS.create(...args), null);
  }
  // Force a stale or inconsistent "ready" decision in memory.
  const index = CALENDAR.cases.findIndex(r=>r.id==="early");
  const first = CALENDAR.cases[index];
  for (const change of [
    {count:2}, {candidates:[]}, {decision:null}, {candidates:[first.decision,first.decision]},
    {candidates:["2027-04-03T16:25:00Z"]}, {withdrawn:true}, {supersededBy:"new"},
    {decision:CALENDAR.checkpoints[0], candidates:[CALENDAR.checkpoints[0]]},
    {decision:"2027-02-30T00:00:00Z", candidates:["2027-02-30T00:00:00Z"]},
    {uid:"bad\r\nX-EXTRA:test"}
  ]) {
    CALENDAR.cases[index] = {...first, ...change};
    assert.equal(ICS.create("early",0), null);
    CALENDAR.cases[index] = first;
  }
  CALENDAR.cases.push({...first});
  assert.equal(ICS.create("early",0), null);
  CALENDAR.cases.pop();
  const old = CALENDAR.cases.find(r=>r.id==="old");
  old.supersededBy = null;
  old.checks[0].code = "ready";
  assert.equal(ICS.create("old",0), null, "a replacement is still on record");
  const repeat = CALENDAR.cases.find(r=>r.id==="repeat");
  repeat.checks[0].code = "ready";
  assert.equal(ICS.create("repeat",0), null);
  // Stress UTF-8 boundaries and literal delimiters without adding any new fields.
  const prefix = "风🌊".repeat(60);
  first.title = prefix + "甲,乙;丙\\丁\r\nX-EXTRA:合成\r末\n段";
  const lines = await read(ICS.create("early",0).blob);
  assert.equal(lines[7], "SUMMARY:【合成练习】" + prefix +
    "甲\\,乙\\;丙\\\\丁\\nX-EXTRA:合成\\n末\\n段 · 投稿截止");
  console.log("PASS · 6 single events, 14 blocked, stable IDs, inconsistent evidence rejected, UTF-8 folds and TEXT escapes");
}
run().catch(e => { console.error(e); process.exitCode=1; });
