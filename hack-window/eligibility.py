"""Check independent, hand-labelled synthetic conditions against Hack Window's clock."""
import argparse
import json
from pathlib import Path
import sys

import hack_window as hw

ROOT = Path(__file__).resolve().parent
FIXTURES = ROOT / "fixtures" / "eligibility"
REFERENCE = "2026-12-13T15:00:00+11:00"
FIELDS = {
    "solo": "能否单人参赛？",
    "remote": "能否全程线上完成？",
    "free": "能否免除所有强制费用？",
    "ai": "披露后能否用生成式 AI 画草图？",
    "proxy": "是否明确允许授权代理人代办报名？",
    "declaration": "是否必须由本人作出声明？",
}
CORE = ("solo", "remote", "free", "ai")
CHOICES = {"yes": "是", "no": "否", "unknown": "未说明", "conflict": "有冲突"}
TIMES = {"keep": "报名时限内", "expired": "报名已截止", "review": "时间待核", "excluded": "未通过初筛"}
PERSONAL = {"match": "已列条件匹配", "blocked": "条件不符",
            "review": "条件待核", "declare": "须本人声明"}
PROXY = {"denied": "明确禁止代办", "unknown": "缺少代理许可", "conflict": "代理条款冲突",
         "declare": "不可代作本人声明", "review": "条件未定，暂停代办",
         "blocked": "代办不能改变参赛条件", "conditional": "规则允许，仍须本人授权"}
GUIDE = {
    "solo": "组队可选与强制组队要分开。",
    "remote": "报名在线不保证决赛可以远程参加。",
    "free": "材料费等强制支出也要计入。未写价格不能推定免费。",
    "ai": "普通绘图软件的许可不能推及生成式 AI。",
    "proxy": "允许使用 AI 或帮忙整理材料，都不能推出代理报名许可。",
    "declaration": "代交材料的权限不含代签或代作声明。",
}


def unique(pairs):
    if len(pairs) != len(dict(pairs)):
        raise ValueError("同一条款出现重复字段")
    return dict(pairs)


def check_terms(terms):
    """Only explicit, agreeing evidence resolves a field. No keyword inference."""
    seen = set()
    for t in terms:
        if (not isinstance(t, dict) or t.keys() != {"ref", "text", "facts"}
                or any(not isinstance(t[k], str) or not t[k].strip() for k in ("ref", "text"))
                or t["ref"] in seen or not isinstance(t["facts"], dict)
                or not t["facts"].keys() <= FIELDS.keys()
                or any(v is not None and type(v) is not bool for v in t["facts"].values())):
            raise ValueError("公告依据格式无效")
        seen.add(t["ref"])
    checks = {}
    for key in FIELDS:
        related = [t for t in terms if key in t["facts"]]
        values = {t["facts"][key] for t in related} - {None}
        result = {frozenset(): "unknown", frozenset([True]): "yes",
                  frozenset([False]): "no", frozenset([True, False]): "conflict"}[frozenset(values)]
        checks[key] = {"answer": result, "references": [t["ref"] for t in related]}
    return checks


def decide(checks):
    answers = {k: checks[k]["answer"] for k in FIELDS}
    profile = {answers[k] for k in CORE}
    statement = answers["declaration"]
    if "no" in profile:
        personal = "blocked"
    elif profile != {"yes"} or statement not in ("yes", "no"):
        personal = "review"
    elif statement == "yes":
        personal = "declare"
    else:
        personal = "match"

    # Only an affirmative proxy clause can reach the conditional route.
    proxy = answers["proxy"]
    if proxy == "yes":
        proxy = "conditional" if personal == "match" else personal
    elif proxy == "no":
        proxy = "denied"
    return personal, proxy


def summary(status, personal, proxy):
    if status != "keep":
        return TIMES[status] + "。其他条件即使匹配，也不能据此判断报名窗口可用。"
    if personal == "blocked":
        return "报名时间尚有余量，但当前个人方案不符合明确条款。"
    if personal == "review":
        return "先核实缺失或冲突的条件。不能把沉默当作允许。"
    if personal == "declare":
        return "须本人确认声明。即使允许代交材料，也不能全程代办。"
    if proxy != "conditional":
        return "个人方案与已列条件相符。没有明确、一致的代理许可，不能据此代办。"
    return "已列条件相符。公告只允许经授权代办，本练习没有委托或报名效力。"


def window(row, personal, proxy):
    changes = [h for h in row.get("history", []) if h["issued"] and h["stage"] == "registration"]
    stamp = row["deadline"] if row["status"] in ("keep", "expired") else None
    return {"status": row["status"], "deadline": stamp, "reason": row["reason"],
            "changes": changes, "note": summary(row["status"], personal, proxy)}


def exercise():
    rules = json.loads((FIXTURES / "rules.json").read_text(encoding="utf-8"), object_pairs_hook=unique)
    versions = {}
    for name, path in [("original", None), ("updated", FIXTURES / "notices.json")]:
        result = hw.report(FIXTURES, REFERENCE, path)
        if result.get("unresolved_notices"):
            raise ValueError("练习的延期公告未匹配到唯一届次")
        versions[name] = {row["id"]: row for row in result["rows"] if row["status"] != "merged"}
    ids = [rule["id"] for rule in rules]
    if len(set(ids)) != len(ids) or any(set(ids) != rows.keys() for rows in versions.values()):
        raise ValueError("公告与初筛记录未一一对应")
    cases = []
    for rule in rules:
        key = rule["id"]
        if any((rule["edition"], rule["title"]) != (rows[key].get("edition"), rows[key]["title"])
               for rows in versions.values()):
            raise ValueError("规则与合成活动的标题或届次不符")
        checks = check_terms(rule["terms"])
        personal, proxy = decide(checks)
        cases.append(dict(id=key, edition=rule["edition"], title=rule["title"],
                          terms=[dict(ref=t["ref"], text=t["text"]) for t in rule["terms"]],
                          checks=checks, personal=personal, proxy=proxy,
                          windows={v: window(rows[key], personal, proxy) for v, rows in versions.items()}))
    return dict(at=REFERENCE, fields=FIELDS, choices=CHOICES, guidance=GUIDE,
                times=TIMES, personal=PERSONAL, proxy=PROXY, cases=cases)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--demo", action="store_true", help="输出完整 JSON")
    actions.add_argument("--build", action="store_true", help="只生成条件练习数据")
    actions.add_argument("--check", action="store_true", help="只读比对条件练习页面数据")
    args = parser.parse_args()
    data = exercise()
    payload = json.dumps(data, indent=2, ensure_ascii=False)
    if args.build or args.check:
        script = "// Offline, synthetic conditions only.\nconst ELIGIBILITY = " + payload + ";\n"
        target = ROOT / "eligibility-data.js"
        if args.check:
            if not target.is_file() or target.read_text(encoding="utf-8") != script:
                sys.exit("练习数据不一致，请复核后运行 python3 -B eligibility.py --build")
            print("OK · eligibility-data.js matches the offline checks")
        else:
            target.write_text(script, encoding="utf-8")
        return
    if args.demo:
        print(payload)
        return
    print("合成条件核对 · 墨尔本", REFERENCE, "· 仅供练习，未报名")
    for item in data["cases"]:
        old, new = (item["windows"][v] for v in ("original", "updated"))
        print(item["id"], item["title"], TIMES[old["status"]], "→", TIMES[new["status"]],
              "·", PERSONAL[item["personal"]], "·", PROXY[item["proxy"]])


if __name__ == "__main__":
    main()
