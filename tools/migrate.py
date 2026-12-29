"""Offline migration. Mount sources read-only and use empty destination volumes."""
from contextlib import closing
from pathlib import Path
import os
import sqlite3
import sys

BOARDS = {
    "hugatto": ("scores.sqlite", "id, run, name, score"),
    "tabelinha": ("frisbee/scores.sqlite", "player, name, best"),
}
SCOPES = {
    "bot": "0",
    "hugatto": "instr(bot, ':') = 0",
    "tabelinha": "bot LIKE '%:frisbee'",
}


def check(db):
    if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise ValueError("Falha na integridade do SQLite")


def source(path):
    if not path.is_file() or not path.stat().st_size:
        raise ValueError(f"Banco ausente ou vazio: {path}")
    return sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)


def copy_database(src, dst):
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.touch(exist_ok=False)
    with closing(source(src)) as old, closing(sqlite3.connect(dst)) as new:
        check(old)
        old.backup(new)
        check(new)


def migrate(root, mode):
    if mode not in ("split", "merge"):
        raise ValueError("Use split ou merge")
    split = mode == "split"
    shared = root / "shared"
    for folder in ([root / name for name in SCOPES] if split else [shared]):
        if any(folder.iterdir()):
            raise ValueError(f"Destino não vazio: {folder}")

    for service, (file, columns) in BOARDS.items():
        src, dst = shared / file, root / service / file
        if not split:
            src, dst = dst, src
        copy_database(src, dst)
        with closing(source(dst)) as board:
            board.execute(f"SELECT {columns} FROM scores LIMIT 0")

    common = shared / "telegram.sqlite"
    if split:
        with closing(source(common)) as db:
            if db.execute("SELECT 1 FROM tickets WHERE instr(bot, ':') > 0 AND bot NOT LIKE '%:frisbee' LIMIT 1").fetchone():
                raise ValueError("Escopo de sessão desconhecido")
        # Old receipts have no game ID. Each receiver needs the full deduplication window.
        for service, scope in SCOPES.items():
            dest = root / service / "telegram.sqlite"
            copy_database(common, dest)
            with closing(sqlite3.connect(dest)) as db:
                db.execute("PRAGMA secure_delete = ON")
                db.execute(f"DELETE FROM tickets WHERE NOT ({scope})")
                db.commit()
                check(db)
    else:
        # Rebuild from current databases only. Never resurrect exchanged launch codes.
        copy_database(root / "bot/telegram.sqlite", common)
        with closing(sqlite3.connect(common)) as db:
            for service in BOARDS:
                with closing(source(root / service / "telegram.sqlite")) as game:
                    check(game)
                    db.executemany("INSERT INTO tickets VALUES (?, ?, ?, ?, ?, ?)",
                                   game.execute("SELECT hash, bot, kind, user_id, name, expires FROM tickets"))
                    db.executemany("""INSERT INTO updates VALUES (?, ?, ?)
                        ON CONFLICT(bot, id) DO UPDATE SET expires = max(expires, excluded.expires)""",
                                   game.execute("SELECT bot, id, expires FROM updates"))
            db.commit()
            check(db)


if __name__ == "__main__":
    os.umask(0o077)
    migrate(Path("/volumes"), sys.argv[1])
    print("Bancos copiados e verificados.")
