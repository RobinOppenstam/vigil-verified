"""Two independent SQLite connections, one new account per pair of attempts."""
import json
import sqlite3
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from statistics import median
from threading import Barrier
from time import perf_counter_ns

ROUNDS = 200
SERIAL = 2000


def connect(path):
    db = sqlite3.connect(path, isolation_level=None, timeout=5)
    db.execute("PRAGMA synchronous=NORMAL")
    return db


def reserve(db, key, mode, price, lookup, barrier=None):
    if mode == "atomic":
        if barrier:
            barrier.wait()
        return db.execute(
            "UPDATE account SET held=held+? WHERE id=? AND ?>0 AND ?<=cap-spent-held",
            (price, key, price, price),
        ).rowcount

    for attempt in range(2):
        cap, spent, held = db.execute(
            "SELECT cap,spent,held FROM account WHERE id=?", (key,)
        ).fetchone()
        if barrier and attempt == 0:
            # Force both readers to see the same state before either writes.
            barrier.wait()
        if mode == "naive":
            if not 0 < price <= cap - spent - held:
                return 0
            return db.execute(
                "UPDATE account SET held=held+? WHERE id=?", (price, key)
            ).rowcount

        # The native Rattle program emits all reachable fresh transitions for
        # this fixed fixture. SQLite must still reject stale writes atomically.
        new = lookup[cap, spent, held, price]
        if new is None:
            return 0
        if db.execute(
            "UPDATE account SET held=? WHERE id=? AND cap=? AND spent=? AND held=?",
            (new, key, cap, spent, held),
        ).rowcount:
            return 1
    raise RuntimeError("Unexpected second conflict with only two writers")


def measure(path, db, mode, price, lookup):
    db.execute("DELETE FROM account")
    db.execute("BEGIN")
    db.executemany("INSERT INTO account VALUES (?,10,0,0)", ((i,) for i in range(ROUNDS + SERIAL)))
    db.execute("COMMIT")
    barrier = Barrier(2, timeout=10)

    def worker():
        conn = connect(path)
        try:
            return [reserve(conn, i, mode, price, lookup, barrier) for i in range(ROUNDS)]
        except BaseException:
            barrier.abort()
            raise
        finally:
            conn.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(worker) for _ in range(2)]
        left, right = [job.result() for job in futures]
    totals = [row[0] for row in db.execute("SELECT held FROM account WHERE id<? ORDER BY id", (ROUNDS,))]
    if totals != [(a+b)*price for a, b in zip(left, right)]:
        raise RuntimeError("Committed holds and approvals disagree")
    expected = price * (2 if mode == "naive" or price == 5 else 1)
    if totals != [expected] * ROUNDS:
        raise RuntimeError((mode, price, totals))

    # Time two attempts on one connection separately from barrier and lock waits.
    elapsed = []
    for key in range(ROUNDS, ROUNDS + SERIAL):
        start = perf_counter_ns()
        a = reserve(db, key, mode, price, lookup)
        b = reserve(db, key, mode, price, lookup)
        elapsed.append(perf_counter_ns() - start)
        if a != 1 or b != int(price == 5):
            raise RuntimeError("Unexpected serial decision")
    return dict(mode=mode, cents=price, overspent=sum(x > 10 for x in totals),
                both_approved=sum(a+b == 2 for a,b in zip(left,right)),
                median_serial_pair_us=round(median(elapsed) / 1000, 2))


def main():
    rows = json.load(sys.stdin)
    lookup = {(10, 0, r["held"], r["price"]): r["next"] if r["ok"] else None for r in rows}
    with tempfile.TemporaryDirectory(dir=sys.argv[1]) as tmp:
        path = Path(tmp) / "race.db"
        db = connect(path)
        try:
            if db.execute("PRAGMA journal_mode=WAL").fetchone()[0] != "wal":
                raise RuntimeError("WAL unavailable")
            db.execute("CREATE TABLE account(id INTEGER PRIMARY KEY, cap INTEGER, spent INTEGER, held INTEGER)")
            results = [measure(path, db, mode, price, lookup)
                       for price in (8, 5) for mode in ("naive", "atomic", "checked")]
            print(json.dumps(dict(sqlite=sqlite3.sqlite_version, rounds=ROUNDS,
                                  serialPairs=SERIAL, results=results)))
        finally:
            db.close()


if __name__ == "__main__":
    main()
