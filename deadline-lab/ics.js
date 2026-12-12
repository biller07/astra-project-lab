"use strict";

// Only identifiers from the bundled exercise are accepted. No file, URL,
// calendar account or free-form event is ever supplied by the user.
const ICS = (() => {
  const encoder = new TextEncoder();

  function text(value) {
    return value.replace(/\\/g, "\\\\").replace(/\r\n?|\n/g, "\\n")
      .replace(/;/g, "\\;").replace(/,/g, "\\,");
  }

  function fold(line) {
    let bytes = 0;
    let out = "";
    for (const char of line) {
      const size = encoder.encode(char).length;
      if (bytes + size > 75) {
        out += "\r\n ";
        bytes = 1;  // the continuation space is part of the 75-octet limit
      }
      out += char;
      bytes += size;
    }
    return out;
  }

  function canonical(value) {
    return typeof value === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(value)
      && Number.isFinite(Date.parse(value))
      && new Date(value).toISOString() === value.replace("Z", ".000Z");
  }
  const basic = stamp => stamp.replace(/[:-]/g, "");

  function inspect(id, step) {
    const rows = CALENDAR.cases.filter(r => r.id === id);
    const at = CALENDAR.checkpoints[step];
    if (rows.length !== 1 || !/^[a-z]{1,24}$/.test(id) || !Number.isInteger(step)
      || !canonical(at)) return null;
    const row = rows[0];
    if (row.checks[step]?.code !== "ready" || row.withdrawn || row.supersededBy ||
        CALENDAR.cases.some(r => r.replaces === id) ||
        row.count !== 1 || row.candidates.length !== 1 || row.candidates[0] !== row.decision ||
        !canonical(row.decision) || row.decision <= at ||
        !/^urn:uuid:[0-9a-f-]{36}$/.test(row.uid)) return null;
    return {start:basic(row.decision), stamp:basic(at), uid:row.uid,
      filename:"deadline-" + id + "-" + basic(row.decision) + ".ics"};
  }

  function create(id, step) {
    const info = inspect(id, step);
    if (!info) return null;
    const row = CALENDAR.cases.find(r => r.id === id);
    const summary = "【合成练习】" + row.title + " · 投稿截止";
    const details = "仅标记投稿截止，未包含报名、评审、提醒或邀请。\n原始读数 " + row.stamp +
      "\n练习索引 设计\\展陈,投稿;" + row.id;
    const lines = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Deadline Lab//Offline Practice 1.0//ZH",
      "BEGIN:VEVENT", "UID:" + info.uid, "DTSTAMP:" + info.stamp, "DTSTART:" + info.start,
      "SUMMARY:" + text(summary), "DESCRIPTION:" + text(details), "TRANSP:TRANSPARENT",
      "END:VEVENT", "END:VCALENDAR"
    ];
    const contents = lines.map(fold).join("\r\n") + "\r\n";
    return {filename:info.filename, blob:new Blob([encoder.encode(contents)], {type:"text/calendar;charset=utf-8"})};
  }

  return {inspect, create};
})();
