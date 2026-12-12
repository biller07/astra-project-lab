"""Prepare the synthetic deadline export exercise. No calendar access or file export."""
import json
import re
from uuid import NAMESPACE_URL, uuid5

import clock_lab
import deadline_lab as lab


# Frozen exercise clocks, not the host time. The second is exactly the first 02:25.
CHECKPOINTS = ("2026-12-13T01:00:00Z", "2027-04-03T15:25:00Z")


def read_time(stamp):
    try:
        proof = clock_lab.inspect(stamp)
    except (ValueError, OverflowError):
        # Missing information has no candidate count. It is not a DST gap.
        _, reason = lab.infer("投稿截止=" + stamp)
        return dict(count=None, candidates=[], decision=None, reason=reason)
    return {key: proof[key] for key in ("count", "candidates", "decision", "reason")}


def gate(item, checkpoint):
    """Recency and notice validity are separate from the wall-clock decision."""
    if item.get("withdrawn"):
        return "withdrawn", "公告已撤回。即使能换算为唯一时刻，也不能据此导出。"
    if item.get("supersededBy"):
        return "superseded", "原公告已被更正取代。请单独核对更正公告，不能回退到旧日期。"
    if item["count"] is None:
        return "incomplete", "时间信息不足。" + item["reason"]
    if item["count"] == 0:
        return "gap", "当地时钟跳过了这个读数，不能自行顺延。"
    if item["count"] != 1:
        return "ambiguous", "同一钟面出现两次。必须先确认使用哪个 UTC 偏移。"
    stamp = item["decision"]
    if not stamp or item["candidates"] != [stamp]:
        return "mismatch", "候选与解析结果不一致。"
    if lab.instant(stamp) <= lab.instant(checkpoint):
        return "closed", "已到或已过投稿截止。练习将到点视为关闭。"
    return "ready", "仅有一个 UTC 候选，公告有效，且尚未到截止时刻。"


def prepare(cases):
    by_id = {r["id"]: r for r in cases}
    if len(by_id) != len(cases):
        raise ValueError("练习编号重复")
    replaced = {}
    for item in cases:
        if (not re.fullmatch("[a-z]{1,24}", item["id"])
                or not isinstance(item["stamp"], str)
                or not isinstance(item["title"], str) or not item["title"].strip()
                or type(item.get("withdrawn", False)) is not bool
                or item.keys() - {"id", "title", "stamp", "replaces", "withdrawn"}):
            raise ValueError("练习输入无效")
        if "replaces" in item:
            old = item["replaces"]
            if old not in by_id or old == item["id"] or old in replaced or "replaces" in by_id[old]:
                raise ValueError("练习只支持一对一的直接更正")
            replaced[old] = item["id"]

    result = []
    for row in cases:
        entry = {**row, **read_time(row["stamp"]), "supersededBy": replaced.get(row["id"])}
        entry["uid"] = uuid5(NAMESPACE_URL, "urn:deadline-lab:practice:" + row["id"]).urn
        entry["checks"] = []
        for at in CHECKPOINTS:
            code, reason = gate(entry, at)
            entry["checks"].append(dict(code=code, reason=reason))
        result.append(entry)
    return {"checkpoints": CHECKPOINTS, "cases": result}


def exercise():
    return prepare(json.loads((lab.ROOT / "calendar_inputs.json").read_text(encoding="utf-8")))


if __name__ == "__main__":
    print(json.dumps(exercise(), ensure_ascii=False, indent=2))
