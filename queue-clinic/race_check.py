"""Replay two scheduled SQLite connections. Default: all schedules.
Use --verify to check one browser export on stdin. Use --compare to check
the complete output of node race.js --all. No files, network, or sleeps.
"""
import argparse
import itertools
import json
import sqlite3
import sys
from contextlib import ExitStack, closing

POLICIES = ('plain', 'unique', 'atomic')
CUTS = ('none', 'A', 'B')
ORDERS = [''.join('A' if i in a else 'B' for i in range(6))
          for a in itertools.combinations(range(6), 3)]
URI = 'file:queue-clinic-interleave?mode=memory&cache=shared'


def require(ok, message):
    if not ok:
        raise ValueError(message)


def simulate(order, cut, policy):
    # One observer keeps the in-memory database alive if a worker is closed.
    with ExitStack() as stack:
        def connect():
            return stack.enter_context(closing(sqlite3.connect(
                URI, uri=True, isolation_level=None, timeout=0)))

        observer = connect()
        unique = policy in ('unique', 'atomic')
        transactional = policy in ('atomic', 'transactionOnly')
        observer.execute('CREATE TABLE claims(k TEXT NOT NULL' +
                         (' UNIQUE' if unique else '') + ', owner TEXT NOT NULL)')
        observer.execute('CREATE TABLE effects(k TEXT NOT NULL, ref TEXT NOT NULL)')
        workers = {actor: connect() for actor in 'AB'}
        seen = {}
        stopped = set()
        acks, log = [], []
        conflicts = 0
        for i, actor in enumerate(order):
            db = workers[actor]
            phase = ('read', 'write', 'ack')[order[:i].count(actor)]
            if phase == 'read':
                seen[actor] = db.execute("SELECT count(*) FROM claims WHERE k='M1'").fetchone()[0]
                event = 'hit' if seen[actor] else 'miss'
            elif phase == 'write':
                if seen[actor]:
                    event = 'skip'
                else:
                    if transactional:
                        db.execute('BEGIN IMMEDIATE')
                    try:
                        db.execute("INSERT INTO claims VALUES ('M1', ?)", (actor,))
                    except sqlite3.IntegrityError:
                        require(unique, 'unexpected constraint')
                        db.rollback()
                        conflicts += 1
                        event = 'conflict'
                    else:
                        if actor == cut:
                            # close rolls back the uncommitted transaction. In
                            # autocommit mode the first insert is already durable
                            # for the lifetime of this in-memory database.
                            interrupted = db.in_transaction
                            db.close()
                            stopped.add(actor)
                            event = 'rollback' if interrupted else 'orphan'
                        else:
                            db.execute("INSERT INTO effects VALUES ('M1', ?)", ('W' + actor,))
                            db.commit()
                            event = 'commit'
            elif actor in stopped:
                event = 'stopped'
            else:
                match = db.execute(
                    "SELECT ref FROM effects WHERE k='M1' ORDER BY (ref=?) DESC, rowid LIMIT 1",
                    ('W' + actor,)).fetchone()
                if not match:
                    event = 'hold'
                else:
                    other = match[0] != 'W' + actor
                    event = 'ackDuplicate' if other else 'ackNew'
                    acks.append({'actor':actor, 'ref':match[0], 'duplicate':other})
            markers = [row[0] for row in observer.execute('SELECT owner FROM claims ORDER BY rowid')]
            commits = [row[0] for row in observer.execute('SELECT ref FROM effects ORDER BY rowid')]
            log.append(dict(step=i+1, actor=actor, phase=phase, event=event,
                            requests=len(seen), markers=markers, commits=commits,
                            conflicts=conflicts, acknowledgements=list(acks)))
        return log


def replay(order, cut):
    require(order in ORDERS and cut in CUTS, 'unknown schedule or cut')
    return dict(format='queue-clinic/race-1', key='M1', order=order, cut=cut,
                traces={p:simulate(order, cut, p) for p in POLICIES})


def distinct(pairs):
    out = dict(pairs)
    require(len(out) == len(pairs), 'duplicate field')
    return out


def load():
    data = sys.stdin.buffer.read(2000001)
    require(len(data) <= 2000000, 'input too large')
    return json.loads(data.decode('utf8'), object_pairs_hook=distinct)


def same(actual, expected):
    # Compare types too: true must not be accepted as the integer 1.
    return json.dumps(actual, sort_keys=True) == json.dumps(expected, sort_keys=True)


def verify(value):
    require(type(value) is dict, 'expected one export')
    expected = replay(value.get('order'), value.get('cut'))
    require(same(value, expected), 'export differs from SQLite replay')
    return expected


def summarize(record):
    print(record['order'], 'cut', record['cut'])
    for name, log in record['traces'].items():
        final = log[-1]
        print(' ', name, 'requests', final['requests'], 'markers', final['markers'],
              'commits', final['commits'], 'conflicts', final['conflicts'],
              'acks', len(final['acknowledgements']), 'duplicate acks',
              sum(a['duplicate'] for a in final['acknowledgements']))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--verify', action='store_true')
    mode.add_argument('--compare', action='store_true')
    args = parser.parse_args()
    if args.verify:
        summarize(verify(load()))
        print('PASS 18 policy steps match SQLite', sqlite3.sqlite_version)
        return
    results = [replay(order, cut) for order in ORDERS for cut in CUTS]
    if args.compare:
        require(same(load(), results), 'schedule set or trace differs from SQLite replay')
    for result in results:
        traces = result['traces']
        plain, unique, atomic = [traces[p][-1] for p in POLICIES]
        double_miss = result['order'][0] != result['order'][1]
        require(len(atomic['commits']) == len(atomic['markers']) == 1, 'atomic result')
        require(len(unique['commits']) <= 1, 'duplicate despite unique marker')
        if result['cut'] == 'none':
            require(len(plain['commits']) == 1 + int(double_miss), 'stale read')
            require(unique['conflicts'] == int(double_miss), 'expected conflict')
            require(len(unique['commits']) == 1, 'missing effect')
        if result['order'] == 'ABABAB' and result['cut'] == 'A':
            require(not unique['commits'] and not unique['acknowledgements'], 'orphan safety')
            require(atomic['commits'] == ['WB'], 'rollback did not release M1')
        if result['order'] in ('AAABBB','ABABAB') and result['cut'] in ('none','A'):
            summarize(result)
    # Negative control: remove only UNIQUE. Wrapping stale decisions in separate
    # transactions does not order the earlier independent reads.
    control = simulate('ABABAB', 'none', 'transactionOnly')
    require(control[-1]['commits'] == ['WA','WB'], 'transaction-only control')
    print('PASS SQLite', sqlite3.sqlite_version, '· 20 orders x 3 cuts x 3 policies · 1080 policy steps',
          '· JS matched' if args.compare else '· SQLite only')
    print('PASS transactions without unique key, read outside transaction · WA + WB')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, TypeError, RecursionError, sqlite3.Error) as exc:
        print('FAIL ·', type(exc).__name__, '· check SQLite support or supplied evidence', file=sys.stderr)
        sys.exit(1)
