"""Hack Window — compare three local RSS/ICS fixtures without fetching any URLs."""

import argparse
import json
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("Australia/Melbourne")
REFERENCE = "2026-12-13T12:00:00+11:00"
FIXTURES = Path(__file__).parent / "fixtures"
FEEDS = (
    ("A", "云帆", "RSS", "yunfan.xml"),
    ("B", "追光", "RSS", "zhuiguang.xml"),
    ("C", "追光", "ICS", "zhuiguang.ics"),
)
LABELS = {"keep": "保留", "review": "待核", "merged": "合并", "expired": "过期", "excluded": "排除"}


def instant(value):
    # fromisoformat alone normalises some invalid offsets, e.g. +10:65.
    if not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}(?::[0-9]{2})?"
        r"(?:Z|[+-](?:[01][0-9]|2[0-3]):[0-5][0-9])", value
    ):
        raise ValueError("需要完整时刻和有效时区偏移")
    stamp = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return stamp.astimezone(timezone.utc)


def link_key(url):
    """A grouping key only. Don't navigate, discard query IDs, or match by title."""
    try:
        link = urlsplit(url)
        if (link.scheme != "https" or not link.hostname or link.username is not None
                or link.port not in (None, 443) or re.search(r"[\s\\\x00-\x1f]", url)):
            return None
        return link.hostname, link.path.rstrip("/"), link.query
    except ValueError:
        return None


def mode_of(fields):
    labels = {s.strip().casefold() for s in fields}
    online = "online" in labels
    offline = bool(labels & {"offline", "onsite", "in-person"})
    if online == offline or "hybrid" in labels:
        return "unknown"
    return "online" if online else "offline"


def rss_deadline(description):
    # Match one entire field. For example, "GMT+8" is not a GMT timestamp.
    fields = [s.strip() for s in re.split(r"·|\s+-\s+", description)
              if s.strip().startswith(("Registration closes ", "Closes "))]
    if len(fields) != 1:
        return None
    field = fields[0]
    try:
        match = re.fullmatch(
            r"Registration closes ((?:[A-Za-z]{3}, )?\d{1,2} [A-Za-z]+ \d{4} "
            r"\d{1,2}:\d{2}(?::\d{2})? GMT)", field)
        if match:
            stamp = parsedate_to_datetime(match[1])
            return stamp.astimezone(ZONE).isoformat() if stamp.tzinfo is not None else None
        match = re.fullmatch(r"Closes ([A-Za-z]+) (\d{1,2}), (\d{4})", field)
        if match:
            month, day, year = match.groups()
            return parsedate_to_datetime(f"{day} {month} {year} 00:00").date().isoformat()
    except (TypeError, ValueError, OverflowError):
        pass
    return None


def parse_rss(text):
    if re.search(r"<!DOCTYPE|<!ENTITY", text, re.I):
        raise ValueError("不接受 XML 文档类型或实体声明")
    channel = ET.fromstring(text).find("channel")
    if channel is None:
        raise ValueError("缺少 RSS channel")
    for item in channel.findall("item"):
        desc = item.findtext("description", "")
        yield (item.findtext("title", ""), item.findtext("link", ""),
               mode_of(re.split(r"·|\s+-\s+", desc)), rss_deadline(desc))


def parse_ics(text):
    # This calendar's DTSTART is an all-day deadline. Ignore exclusive DTEND and alarms.
    text = re.sub(r"\r?\n[ \t]", "", text).replace("\r\n", "\n")
    if not (text.startswith("BEGIN:VCALENDAR\n") and text.rstrip().endswith("END:VCALENDAR")):
        raise ValueError("缺少日历边界")
    for event in re.split(r"^BEGIN:VEVENT\n", text, flags=re.M)[1:]:
        event, end, _ = event.partition("\nEND:VEVENT\n")
        if not end:
            raise ValueError("不完整的 VEVENT")
        fields = {}
        for line in event.partition("\nBEGIN:VALARM")[0].splitlines():
            key, _, value = line.partition(":")
            fields[key] = value
        title = fields.get("SUMMARY", "").removeprefix("Deadline: ")
        mode = mode_of(fields.get("DESCRIPTION", "").split(r"\n"))
        day = fields.get("DTSTART;VALUE=DATE", "")
        try:
            deadline = (datetime.strptime(day, "%Y%m%d").date().isoformat()
                        if re.fullmatch(r"\d{8}", day) else None)
        except ValueError:
            deadline = None
        yield title, fields.get("URL", ""), mode, deadline


def classify(rows, now):
    groups = {}
    for row in rows:
        key = row.pop("_key")
        if row["mode"] != "online":
            why = "仅限线下" if row["mode"] == "offline" else "未明确标注线上"
            row.update(status="excluded", reason=why)
        elif not key:
            row.update(status="review", reason="缺少有效链接")
        else:
            groups.setdefault(key, []).append(row)

    for group in groups.values():
        # Choose the most specific representative but retain all conflicting evidence.
        primary = max(group, key=lambda r: len(r["deadline"] or ""))
        dates = {r["deadline"] for r in group if r["deadline"]}
        for row in group:
            if row is not primary:
                row.update(status="merged", reason=f"同一链接，归入 {primary['id']}", merged_into=primary["id"])
        stamp = primary["deadline"]
        if len({d[:10] for d in dates}) > 1 or len({d for d in dates if "T" in d}) > 1:
            primary.update(status="review", reason="不同来源的截止时间冲突")
        elif not stamp:
            primary.update(status="review", reason="未找到可靠截止日期")
        elif "T" not in stamp:
            primary.update(status="review", reason="仅有日期，时区待核")
        elif instant(stamp) <= now:
            primary.update(status="expired", reason="已到报名截止时刻")
        else:
            primary.update(status="keep", reason="线上，报名尚未截止")


def report(directory=FIXTURES, at=REFERENCE):
    now = instant(at)
    rows = []
    for prefix, source, fmt, name in FEEDS:
        with (directory / name).open("rb") as feed:
            data = feed.read(2_000_001)
        if len(data) > 2_000_000:
            raise ValueError("夹具过大")
        parse = parse_rss if fmt == "RSS" else parse_ics
        for index, (title, url, mode, deadline) in enumerate(parse(data.decode("utf-8-sig")), 1):
            title = "".join(c for c in " ".join(title.split()) if c.isprintable())[:100]
            rows.append(dict(id=f"{prefix}{index:02}", title=title or "未命名", source=source,
                             format=fmt, mode=mode, deadline=deadline, _key=link_key(url)))
    classify(rows, now)
    return {"now": now.astimezone(ZONE).isoformat(), "zone": ZONE.key, "rows": rows}


def main():
    parser = argparse.ArgumentParser(description="离线筛选三份本地赛事夹具，仅用于发现报名线索。")
    parser.add_argument("--demo", action="store_true", help="输出逐条判断的 JSON")
    parser.add_argument("--at", default=REFERENCE, metavar="ISO", help="参照时刻，如 2026-12-13T01:00Z 或 2026-12-13T12:00+11:00")
    parser.add_argument("--fixtures", type=Path, default=FIXTURES, metavar="DIR", help="本地夹具目录")
    args = parser.parse_args()
    try:
        result = report(args.fixtures, args.at)
    except (OSError, ValueError, OverflowError, ET.ParseError):
        parser.error("请检查参照时刻的时区偏移、三个本地夹具的文件名、大小及格式。")
    if args.demo:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return
    rows = result["rows"]
    print(f"墨尔本 {result['now']} · {len(rows)} 条原始线索")
    for status, label in LABELS.items():
        selected = [row for row in rows if row["status"] == status]
        print(f"\n{label} {len(selected)}")
        for row in sorted(selected, key=lambda r: r["deadline"] or "9999"):
            print(row["id"], row["title"], row["source"], row["format"],
                  row["deadline"] or "日期未知", "·", row["reason"])


if __name__ == "__main__":
    main()
