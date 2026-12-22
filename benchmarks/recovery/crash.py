"""Crash a worker at named commit boundaries. Only synthetic cents change hands."""
import json
import os
from pathlib import Path
import signal
import sqlite3
import subprocess
import sys
import tempfile
import uuid

POINTS = ("reserve_tx", "reserved", "marked", "provider_tx", "billed", "settle_tx", "settled")
MODES = ("fresh", "stable", "wait")


def connect(path):
    db = sqlite3.connect(path, isolation_level=None)
    db.execute("PRAGMA synchronous=FULL")
    return db


def initialize(root):
    for name, schema in [
        ("local", """
            CREATE TABLE book(cap INTEGER, held INTEGER, spent INTEGER,
                              CHECK(held>=0 AND spent>=0 AND held+spent<=cap));
            INSERT INTO book VALUES(10,0,0);
            CREATE TABLE request(id TEXT PRIMARY KEY, token TEXT UNIQUE, state TEXT);
        """),
        ("provider", "CREATE TABLE charges(token TEXT PRIMARY KEY, cents INTEGER);"),
    ]:
        db = connect(root / name)
        if db.execute("PRAGMA journal_mode=WAL").fetchone()[0] != "wal":
            raise RuntimeError("WAL unavailable")
        db.executescript(schema)
        db.close()


def worker(root, mode, crash):
    def checkpoint(name):
        if crash == name:
            print(name, flush=True)
            os.kill(os.getpid(), signal.SIGKILL)

    db = connect(root / "local")
    db.execute("BEGIN IMMEDIATE")
    item = db.execute("SELECT token,state FROM request WHERE id='job'").fetchone()
    if item is None:
        token, state = uuid.uuid4().hex, "reserved"
        if db.execute("UPDATE book SET held=held+8 WHERE 8<=cap-held-spent").rowcount != 1:
            raise RuntimeError("Reservation denied")
        db.execute("INSERT INTO request VALUES('job',?,?)", (token, state))
        checkpoint("reserve_tx")
    else:
        token, state = item
    db.commit()
    if state == "done" or (state == "pending" and mode == "wait"):
        return
    if state == "reserved":
        checkpoint("reserved")
        db.execute("UPDATE request SET state='pending' WHERE id='job'")
        checkpoint("marked")

    # A separate durable database models a provider retaining keys for this trial.
    key = uuid.uuid4().hex if mode == "fresh" else token
    provider = connect(root / "provider")
    if mode == "ignored":
        # Provider treats each submission as new despite receiving the stable key.
        key = uuid.uuid4().hex
    provider.execute("BEGIN IMMEDIATE")
    provider.execute("INSERT INTO charges VALUES(?,8) ON CONFLICT(token) DO NOTHING", (key,))
    charge, = provider.execute("SELECT cents FROM charges WHERE token=?", (key,)).fetchone()
    checkpoint("provider_tx")
    provider.commit()
    checkpoint("billed")

    db.execute("BEGIN IMMEDIATE")
    if db.execute("UPDATE request SET state='done' WHERE id='job' AND state='pending'").rowcount != 1:
        raise RuntimeError("Expected an outstanding request")
    if db.execute("UPDATE book SET spent=spent+?,held=0 WHERE held>0 AND held>=?",
                  (charge, charge)).rowcount != 1:
        raise RuntimeError("Invalid receipt")
    checkpoint("settle_tx")
    db.commit()
    checkpoint("settled")


def snapshot(root):
    book = connect(root / "local")
    remote = connect(root / "provider")
    try:
        for db in (book, remote):
            if db.execute("PRAGMA integrity_check").fetchone() != ("ok",):
                raise RuntimeError("Integrity check failed")
        held, spent = book.execute("SELECT held,spent FROM book").fetchone()
        row = book.execute("SELECT state FROM request").fetchone()
        count, total = remote.execute("SELECT count(*),coalesce(sum(cents),0) FROM charges").fetchone()
        return dict(state=row[0] if row else "absent", held=held, spent=spent,
                    charges=count, billed=total)
    finally:
        book.close()
        remote.close()


def launch(root, mode, point="none"):
    job = subprocess.run([sys.executable, __file__, "worker", str(root), mode, point],
                         capture_output=True, text=True, timeout=15)
    if point == "none":
        job.check_returncode()
    elif job.returncode != -signal.SIGKILL or job.stdout.strip() != point:
        raise RuntimeError((point, job.returncode, job.stderr))


def trial(parent, mode, point):
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        root = Path(tmp)
        initialize(root)
        launch(root, mode, point)
        before = snapshot(root)
        launch(root, mode)
        after = snapshot(root)
        launch(root, mode)
        if snapshot(root) != after:
            raise RuntimeError("Second recovery changed durable state")
        return dict(mode=mode, point=point, before=before, after=after)


def follow_up(parent, mode):
    with tempfile.TemporaryDirectory(dir=parent) as tmp:
        root = Path(tmp)
        initialize(root)
        launch(root, mode, "billed")
        first = snapshot(root)
        launch(root, mode, "billed")
        second = snapshot(root)
        launch(root, mode)
        final = snapshot(root)
        observed = [first, second, final]
        counts = [1, 1, 1] if mode == "stable" else [1, 2, 3]
        if [s["charges"] for s in observed] != counts or final["spent"] != 8:
            raise RuntimeError(observed)
        return observed


def main():
    out = Path(os.getenv("BENCH_OUT", "build/benchmark")) / "recovery"
    out.mkdir(parents=True, exist_ok=True)
    trials = [trial(out, mode, point) for mode in MODES for point in POINTS]
    for t in trials:
        mode, point = t["mode"], t["point"]
        before, after = t["before"], t["after"]
        if before["charges"] != int(point in ("billed", "settle_tx", "settled")):
            raise RuntimeError(t)
        if before['held'] + before['spent'] != (0 if point == 'reserve_tx' else 8):
            raise RuntimeError(t)
        pending = mode == "wait" and point in ("marked", "provider_tx", "billed", "settle_tx")
        duplicate = mode == "fresh" and point in ("billed", "settle_tx")
        count = before['charges'] if pending else 1 + int(duplicate)
        if after != dict(state="pending" if pending else "done", held=8 if pending else 0,
                         spent=0 if pending else 8, charges=count, billed=8*count):
            raise RuntimeError(t)
    for mode in MODES:
        states = [t['after'] for t in trials if t['mode'] == mode]
        print(mode, 'double charges', sum(s['charges'] > 1 for s in states),
              'pending', sum(s['held'] > 0 for s in states))
    repeated = {mode: follow_up(out, mode) for mode in ("stable", "ignored")}
    for mode, states in repeated.items():
        print("Two crashes after billing", mode, [s["billed"] for s in states])
    (out / 'repeated.json').write_text(json.dumps(repeated, indent=2) + '\n')
    (out / 'trials.json').write_text(json.dumps(trials, indent=2) + '\n')


if __name__ == "__main__":
    if sys.argv[1:2] == ["worker"]:
        worker(Path(sys.argv[2]), sys.argv[3], sys.argv[4])
    else:
        main()
