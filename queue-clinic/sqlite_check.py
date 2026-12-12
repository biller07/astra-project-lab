"""Check the single-message demo against real SQLite transactions in temporary files.

Run with Python 3.9+ and SQLite. With --compare, read the nine JS traces as one
JSON object from standard input. A fresh child process handles each delivery.
Only the controller creates databases. The child receives a newly created test
directory as its working directory. No personal files, network or queue service.
"""
import argparse
import json
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile

POLICIES = ("early","late","atomic")
FAULTS = ("between","beforeAck","none")
STOP = 83

# An abrupt exit of this disposable process skips normal connection cleanup.
# The two-statement control writes both rows, then stops BEFORE committing.
# This is intentionally stronger than discarding an in-memory Python object.
CONSUMER = """
import os
import sqlite3
import sys

policy, fault = sys.argv[1:]
writer = sqlite3.connect("file:sample.db?mode=rw", uri=True, isolation_level=None)
writer.execute("PRAGMA synchronous=FULL")
if writer.execute("SELECT 1 FROM receipts WHERE message='M1'").fetchone():
    writer.close()
    print("hit")
    sys.exit(0)
mark = "INSERT INTO receipts(message) VALUES ('M1')"
write = "INSERT INTO effects(message) VALUES ('M1')"

def visible(connection):
    return [connection.execute("SELECT count(*) FROM " + table).fetchone()[0]
            for table in ("effects", "receipts")]

if policy == "atomic":
    writer.execute("BEGIN IMMEDIATE")
    writer.execute(write)
    writer.execute(mark)
    observer = sqlite3.connect("file:sample.db?mode=ro", uri=True, isolation_level=None)
    if visible(writer) != [1,1] or visible(observer) != [0,0]:
        raise RuntimeError("unexpected transaction visibility")
    observer.close()
    if fault == "between":
        os._exit(83)
    writer.execute("COMMIT")
else:
    first, second = (mark, write) if policy == "early" else (write, mark)
    writer.execute(first)
    if fault == "between":
        os._exit(83)
    writer.execute(second)
if fault == "beforeAck":
    os._exit(83)
writer.close()
print("miss")
"""


def require(value, reason):
    if not value:
        raise ValueError(reason)


def connect(folder):
    return sqlite3.connect(folder / "sample.db", isolation_level=None)


def init(folder):
    db = connect(folder)
    try:
        require(db.execute("PRAGMA journal_mode=DELETE").fetchone()[0] == "delete",
                "fixture requires a local rollback journal")
        db.execute("CREATE TABLE effects(id INTEGER PRIMARY KEY, message TEXT NOT NULL)")
        db.execute("CREATE TABLE receipts(message TEXT PRIMARY KEY NOT NULL)")
    finally:
        db.close()


def inspect(folder):
    db = connect(folder)
    try:
        require(db.execute("PRAGMA integrity_check").fetchall() == [("ok",)], "integrity")
        writes = db.execute("SELECT id,message FROM effects ORDER BY id").fetchall()
        markers = db.execute("SELECT message FROM receipts").fetchall()
        require(all(msg == "M1" for _,msg in writes) and markers in ([],[("M1",)]), "message")
        return {"writes":["W"+str(i) for i,_ in writes], "marked":bool(markers)}
    finally:
        db.close()


def deliver(folder, policy, fault):
    result = subprocess.run(
        [sys.executable, "-I", "-B", "-S", "-c", CONSUMER, policy, fault],
        cwd=folder, capture_output=True, text=True, timeout=12,
        stdin=subprocess.DEVNULL)
    require(result.returncode == (0 if fault == "none" else STOP), "consumer exit code")
    require(not result.stderr, "consumer error")
    return result.stdout.strip()


def replay(policy, fault):
    with tempfile.TemporaryDirectory(prefix="queue-practice-") as d:
        folder = Path(d)
        init(folder)
        lookup = deliver(folder, policy, fault)
        first = inspect(folder)
        expected_first = {"early":([],True),"late":(["W1"],False),"atomic":([],False)}
        require((first["writes"],first["marked"]) ==
                (expected_first[policy] if fault == "between" else (["W1"], True)),
                "unexpected data after first delivery")
        if fault == "none":
            require(lookup == "miss", "initial lookup")
            final = first
        else:
            require(lookup == "", "the first consumer should have stopped")
            lookup = deliver(folder, policy, "none")
            require(lookup == ("hit" if first["marked"] else "miss"), "redelivery lookup")
            final = inspect(folder)
        require(final["marked"], "missing final receipt")
        counts = {"early":0,"late":2,"atomic":1}
        expected = counts[policy] if fault == "between" else 1
        require(len(final["writes"]) == expected, "unexpected number of writes")
        return {"first":first, "retry":None if fault=="none" else lookup, "final":final}


def compare(policy, record, log):
    require(log and all(row["id"]=="M1" and row["policy"]==policy for row in log), "unexpected message")
    checkpoints = [row for row in log if row["kind"] in ("crash","ack")]
    retry = record["retry"]
    require([e["kind"] for e in checkpoints] == (["crash","ack"] if retry else ["ack"]), "checkpoints")
    require([e["attempt"] for e in checkpoints] == ([1,2] if retry else [1]), "delivery index")
    for event, label in [(checkpoints[0],"first"),(checkpoints[-1],"final")]:
        require(event["staged"] is False, "staged data exposed after stop")
        require(event["acked"] is (event["kind"]=="ack"), "unexpected acknowledgement")
        require(event["writes"]==record[label]["writes"] and
                event["marked"] is record[label]["marked"], "different persisted state")
    lookups = [e["kind"] for e in log if e["kind"] in ("hit","miss")]
    require(lookups == (["miss",retry] if retry else ["miss"]), "unexpected lookup")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--compare", action="store_true")
    args = parser.parse_args()
    traces = json.load(sys.stdin) if args.compare else None
    results = {}
    for policy in POLICIES:
        for fault in FAULTS:
            key = policy + "/" + fault
            record = replay(policy, fault)
            results[key] = record
            if args.compare:
                compare(policy, record, traces[key])
    if args.compare:
        require(set(results)==set(traces), "unexpected demo cases")
    print(json.dumps({"sqlite":sqlite3.sqlite_version,"compared":args.compare,
                      "cases":results},indent=2))


if __name__ == "__main__":
    main()
