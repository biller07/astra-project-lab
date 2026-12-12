"""Hack Window — compare three local RSS/ICS fixtures without fetching any URLs."""

import argparse
import json
import re
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from itertools import groupby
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
STAGES = {"registration": "报名", "submission": "交稿"}
ACTIONS = {"announce": "公布", "correct": "更正", "extend": "延期", "withdraw": "撤回"}


def instant(value):
    # Pin wall-clock and offset ranges: some runtimes normalise 24:00 or +10:65.
    if not re.fullmatch(
        r"[0-9]{4}-[0-9]{2}-[0-9]{2}T(?:[01][0-9]|2[0-3]):[0-5][0-9](?::[0-5][0-9])?"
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


def edition(value):
    """An explicit blank is unknown. Omission in a legacy feed is handled separately."""
    if value is None or (isinstance(value, str) and not value.strip()):
        return None
    if not isinstance(value, str) or not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]{0,39}", value.strip()):
        raise ValueError("届次须为 1 至 40 个字母、数字或分隔符")
    return value.strip()


def parse_rss(text, *, with_edition=False):
    if re.search(r"<!DOCTYPE|<!ENTITY", text, re.I):
        raise ValueError("不接受 XML 文档类型或实体声明")
    channel = ET.fromstring(text).find("channel")
    if channel is None:
        raise ValueError("缺少 RSS channel")
    for item in channel.findall("item"):
        desc = item.findtext("description", "")
        values = item.findall("edition")
        if len(values) > 1:
            raise ValueError("同一条目含多个届次")
        row = (item.findtext("title", ""), item.findtext("link", ""),
               mode_of(re.split(r"·|\s+-\s+", desc)), rss_deadline(desc))
        yield row + (edition(values[0].text),) if with_edition and values else row


def parse_ics(text, *, with_edition=False):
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
            if key.upper() == "X-EDITION":
                key = "X-EDITION"
                if key in fields:
                    raise ValueError("同一日历事件含多个届次")
            fields[key] = value
        title = fields.get("SUMMARY", "").removeprefix("Deadline: ")
        mode = mode_of(fields.get("DESCRIPTION", "").split(r"\n"))
        day = fields.get("DTSTART;VALUE=DATE", "")
        try:
            deadline = (datetime.strptime(day, "%Y%m%d").date().isoformat()
                        if re.fullmatch(r"\d{8}", day) else None)
        except ValueError:
            deadline = None
        row = (title, fields.get("URL", ""), mode, deadline)
        yield row + (edition(fields["X-EDITION"]),) if with_edition and "X-EDITION" in fields else row


def conflicting_dates(group):
    dates = {r["deadline"] for r in group if r["deadline"]}
    return len({d[:10] for d in dates}) > 1 or len({d for d in dates if "T" in d}) > 1


def classify(rows, now):
    groups = {}
    for row in rows:
        key = row.pop("_key")
        if row["mode"] != "online":
            why = "仅限线下" if row["mode"] == "offline" else "未明确标注线上"
            row.update(status="excluded", reason=why)
        elif not key:
            row.update(status="review", reason="缺少有效链接")
        elif "edition" in row and not row["edition"]:
            row.update(status="review", reason="来源缺届次，不合并，须人工核对",
                       source_deadline=row["deadline"], deadline=None)
        else:
            groups.setdefault((key, row.get("edition")), []).append(row)

    for group in groups.values():
        # Choose the most specific representative but retain all conflicting evidence.
        primary = max(group, key=lambda r: len(r["deadline"] or ""))
        for row in group:
            if row is not primary:
                same = "同一链接、同届" if row.get("edition") else "同一链接"
                row.update(status="merged", reason=f"{same}，归入 {primary['id']}", merged_into=primary["id"])
        stamp = primary["deadline"]
        if conflicting_dates(group):
            primary.update(status="review", reason="不同来源的截止时间冲突")
        elif not stamp:
            primary.update(status="review", reason="未找到可靠截止日期")
        elif "T" not in stamp:
            primary.update(status="review", reason="仅有日期，时区待核")
        elif instant(stamp) <= now:
            primary.update(status="expired", reason="已到报名截止时刻")
        else:
            primary.update(status="keep", reason="线上，报名尚未截止")
    return groups


def read_notices(path):
    """Validate publication times and targets before comparing any deadlines."""
    def unique(pairs):
        if len(pairs) != len(dict(pairs)):
            raise ValueError("公告字段重复")
        return dict(pairs)

    with path.open("rb") as stream:
        raw = stream.read(2_000_001)
    if len(raw) > 2_000_000:
        raise ValueError("公告文件过大")
    items = json.loads(raw.decode("utf-8-sig"), object_pairs_hook=unique)
    if not isinstance(items, list):
        raise ValueError("公告须为列表")
    ids = set()
    for item in items:
        if (not isinstance(item, dict)
                or item.keys() - {"edition"} != {"id", "url", "issued", "stage", "action", "deadline"}
                or any(not isinstance(v, str) for k, v in item.items() if k not in ("deadline", "edition"))
                or not re.fullmatch(r"N[0-9]{2,6}", item["id"]) or item["id"] in ids
                or item["stage"] not in STAGES or item["action"] not in ACTIONS
                or item["issued"].endswith("-00:00")
                or (item["deadline"] is not None and
                    (not isinstance(item["deadline"], str) or len(item["deadline"]) > 80
                     or not item["deadline"].isprintable()))
                or (item["action"] == "withdraw" and item["deadline"] is not None)):
            raise ValueError("请检查公告编号、发布时间、阶段、动作和截止字段")
        ids.add(item["id"])
        if "edition" in item:
            item["edition"] = edition(item["edition"])
        item["time"] = instant(item.pop("issued"))
        item["key"] = link_key(item.pop("url"))
        if not item["key"]:
            raise ValueError("公告缺少有效活动链接")
    return sorted(items, key=lambda n: (n["time"], n["stage"], n["id"]))


def local(stamp):
    return stamp.astimezone(ZONE).isoformat()


def replacement(batch, previous, withdrawn):
    """Resolve a whole same-stage batch. Never fall back to superseded evidence."""
    actions = {n["action"] for n in batch}
    if withdrawn:
        return None, "已撤回，后续公告须人工确认是否重开"
    if len(actions) != 1:
        return None, "同刻公告动作冲突，须人工复核"
    action = actions.pop()
    if action == "withdraw":
        return None, "已撤回，旧截止失效"
    if action == "announce" and previous:
        return None, "重复公布，未明确更正关系"
    stamps = set()
    for notice in batch:
        value = notice["deadline"]
        if not value:
            return None, "新截止尚未公布"
        if re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
            return None, "仅有日期，须确认时刻和时区"
        if value.endswith("-00:00") or not re.search(r"(?:Z|[+-][0-9]{2}:[0-9]{2})$", value):
            return None, "缺少明确时区，须核实偏移量"
        try:
            stamp = instant(value)
            local(stamp)
        except (ValueError, OverflowError):
            return None, "新截止日期或偏移量无效"
        stamps.add(stamp)
    if len(stamps) != 1:
        return None, "同刻公告的截止时间冲突"
    stamp = stamps.pop()
    if action == "extend":
        old = previous and previous["deadline"]
        if not old or not batch[0]["time"] < instant(old) < stamp:
            return None, "延期须在原截止前公布，且新时刻须更晚"
    return local(stamp), None


def apply_notices(group, notices, now):
    primary = next(r for r in group if r["status"] != "merged")
    known = primary["status"] in ("keep", "expired")
    state = {"registration": {"deadline": primary["deadline"] if known else None,
                              "problem": None if known else primary["reason"]}}
    history = [dict(id=r["id"], stage="registration", action="source",
                    issued=None, raw=r["deadline"], until=None) for r in group]
    active = {"registration": history.copy()}
    withdrawn = set()
    for (issued, stage), events in groupby(notices, key=lambda n: (n["time"], n["stage"])):
        batch = list(events)
        deadline, problem = replacement(batch, state.get(stage), stage in withdrawn)
        # Invalidate first, including when the new time is impossible to resolve.
        for entry in active.get(stage, []):
            entry["until"] = local(issued)
            entry["replaced_by"] = [n["id"] for n in batch]
        if any(n["action"] == "withdraw" for n in batch):
            withdrawn.add(stage)
        state[stage] = dict(deadline=deadline, problem=problem)
        active[stage] = [dict(id=n["id"], stage=stage, action=n["action"],
                              issued=local(issued), raw=n["deadline"], until=None,
                              deadline=deadline, problem=problem) for n in batch]
        history.extend(active[stage])

    reg = state["registration"]["deadline"]
    sub = state.get("submission", {}).get("deadline")
    for source, entry in zip(group, history):
        if source is not primary and entry["until"]:
            source.update(source_deadline=source["deadline"], deadline=None,
                          reason=source["reason"] + "，原日期于 " + entry["until"] + " 失效")
    primary.update(source_deadline=primary["deadline"], deadline=reg, submission=sub,
                   history=history)
    problems = [STAGES[s] + v["problem"] for s, v in state.items() if v["problem"]]
    if reg and instant(reg) <= now:
        primary.update(status="expired", reason="已到报名截止时刻")
        if problems:
            primary["reason"] += " · " + " · ".join(problems)
    elif problems:
        primary.update(status="review", reason=" · ".join(problems))
    elif sub and instant(sub) <= now:
        primary.update(status="review", reason="交稿已截止，须核实阶段安排")
    elif sub and instant(sub) < instant(reg):
        primary.update(status="review", reason="交稿早于报名截止，须核实阶段安排")
    else:
        primary.update(status="keep", reason="报名时限内，参赛资格另核")


def route_notices(rows, published, now):
    """Bind by URL and exact edition. Missing scope is never a wildcard."""
    titles = {}
    scoped = {n["key"] for n in published if "edition" in n}
    for row in rows:
        key = row["_key"]
        if key and row["mode"] == "online":
            titles.setdefault(key, set()).add(row["title"])
            if "edition" in row or len(titles[key]) > 1:
                scoped.add(key)
    for row in rows:
        if row["_key"] in scoped:
            row.setdefault("edition", None)
    groups = classify(rows, now)
    # Even identical titles may span editions. A URL-only notice cannot safely
    # resolve incompatible or incomplete dates across several legacy sources.
    ambiguous = {key for (key, tag), group in groups.items()
                 if not tag and len(group) > 1 and
                 (conflicting_dates(group) or any(not r["deadline"] for r in group))}
    matched, pending, unresolved = {}, {}, []
    for n in published:
        key, tag = n["key"], n.get("edition")
        if key not in titles:
            raise ValueError("公告未匹配线上活动，请核对链接和届次")
        if (key, tag) in groups and key not in ambiguous:
            matched.setdefault((key, tag), []).append(n)
            continue
        # A named edition outside the feed cannot affect a different edition.
        # An unscoped notice could concern any of them. Hold, don't apply it.
        if not tag:
            pending.setdefault(key, []).append(n["id"])
        unresolved.append(dict(id=n["id"], edition=tag, issued=local(n["time"]),
                               action=n["action"], stage=n["stage"], raw=n["deadline"],
                               reason="未找到该届线上条目" if tag else "公告缺届次，未应用"))
    for target, events in matched.items():
        apply_notices(groups[target], events, now)
    for (key, _), group in groups.items():
        if key in pending:
            for row in group:
                if row["status"] != "merged":
                    row.setdefault("source_deadline", row["deadline"])
                    row.update(status="review", deadline=None,
                               reason="、".join(pending[key]) + " 公告缺届次，不能判定影响范围")
    return unresolved


def report(directory=FIXTURES, at=REFERENCE, notices=None):
    now = instant(at)
    rows = []
    for prefix, source, fmt, name in FEEDS:
        with (directory / name).open("rb") as feed:
            data = feed.read(2_000_001)
        if len(data) > 2_000_000:
            raise ValueError("夹具过大")
        parse = parse_rss if fmt == "RSS" else parse_ics
        for index, item in enumerate(parse(data.decode("utf-8-sig"), with_edition=True), 1):
            title, url, mode, deadline, *tag = item
            title = "".join(c for c in " ".join(title.split()) if c.isprintable())[:100]
            rows.append(dict(id=f"{prefix}{index:02}", title=title or "未命名", source=source,
                             format=fmt, mode=mode, deadline=deadline, _key=link_key(url)))
            if tag:
                rows[-1]["edition"] = tag[0]
    published = [] if notices is None else [n for n in read_notices(notices) if n["time"] <= now]
    unresolved = route_notices(rows, published, now)
    result = {"now": local(now), "zone": ZONE.key, "rows": rows}
    if unresolved:
        result["unresolved_notices"] = unresolved
    return result


def main():
    parser = argparse.ArgumentParser(description="离线筛选三份本地赛事夹具，仅用于发现报名线索。")
    parser.add_argument("--demo", action="store_true", help="输出逐条判断的 JSON")
    parser.add_argument("--at", default=REFERENCE, metavar="ISO", help="参照时刻，如 2026-12-13T01:00Z 或 2026-12-13T12:00+11:00")
    parser.add_argument("--fixtures", type=Path, default=FIXTURES, metavar="DIR", help="本地夹具目录")
    parser.add_argument("--notices", type=Path, metavar="FILE", help="可选的本地 JSON 公告时间线")
    args = parser.parse_args()
    try:
        result = report(args.fixtures, args.at, args.notices)
    except (OSError, ValueError, OverflowError, RecursionError, ET.ParseError):
        parser.error("请检查参照时刻、三个本地夹具及可选公告的格式、编号、发布时间和活动链接。")
    if args.demo:
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return
    rows = result["rows"]
    print(f"墨尔本 {result['now']} · {len(rows)} 条原始线索")
    for n in result.get("unresolved_notices", []):
        print("未应用", n["id"], n["edition"] or "届次未知", STAGES[n["stage"]],
              ACTIONS[n["action"]], n["issued"], "·", n["reason"])
    for status, label in LABELS.items():
        selected = [row for row in rows if row["status"] == status]
        print(f"\n{label} {len(selected)}")
        for row in sorted(selected, key=lambda r: r["deadline"] or "9999"):
            title = row["title"]
            if "edition" in row:
                title += " [" + (row["edition"] or "届次未知") + "]"
            if "history" in row:
                print(row["id"], title, "报名", row["deadline"] or "待核",
                      "· 交稿", row["submission"] or ("待核" if any(
                          h["stage"] == "submission" for h in row["history"]) else "未提供"),
                      "·", row["reason"])
                for h in row["history"]:
                    print("   ", h["id"], h["issued"] or "原始订阅", STAGES[h["stage"]],
                          ACTIONS.get(h["action"], "原值"), h["raw"] or "无日期",
                          ("→ " + h["until"] + " 失效") if h["until"] else "· 最新证据",
                          h.get("problem") or "")
                continue
            print(row["id"], title, row["source"], row["format"],
                  row["deadline"] or "日期未知", "·", row["reason"])


if __name__ == "__main__":
    main()
