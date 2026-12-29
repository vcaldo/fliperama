"""Offline transfer of Fliperama's five split volumes. Run as root on Linux."""
import argparse
from contextlib import closing
import hashlib
import io
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import sqlite3
import subprocess
import sys
import tarfile
import tempfile

NAMES = {"bot": "fliperama_bot", "hugatto": "fliperama_hugatto",
         "tabelinha": "fliperama_tabelinha", "piruckle": "piruckle_data", "vestiario": "vestiario_scores"}
DATABASES = {f"{service}/telegram.sqlite": {"updates", "tickets"} for service in NAMES}
DATABASES.update({
    "hugatto/scores.sqlite": {"scores"},
    "tabelinha/frisbee/scores.sqlite": {"scores"},
    "vestiario/vestiario/scores.sqlite": {"matches"},
    "piruckle/piruckle.sqlite": {"messages", "game_words", "game_word_messages", "challenges", "guesses", "results"},
})


def docker(*args):
    return subprocess.check_output(["docker", *args], text=True, stderr=subprocess.PIPE).strip()


def mounts(prefix, create=False):
    if not re.fullmatch(r"[a-z0-9_-]*", prefix):
        raise ValueError("Prefixo inválido")
    existing = set(docker("volume", "ls", "-q").splitlines())
    result = {}
    for service, base in NAMES.items():
        name = prefix + base
        if name not in existing:
            if not create:
                raise ValueError("Volume ausente: " + name)
            docker("volume", "create", name)
        if docker("ps", "-q", "--filter", "volume=" + name):
            raise ValueError("Volume em uso: " + name)
        path = Path(docker("volume", "inspect", "-f", "{{.Mountpoint}}", name))
        if not path.is_dir() or (create and any(path.iterdir())):
            raise ValueError("Destino inválido ou ocupado: " + name)
        result[service] = path
    return result


def files(roots):
    for service, root in roots.items():
        for path in sorted(root.rglob("*")):
            if path.is_symlink() or not (path.is_dir() or path.is_file()):
                raise ValueError("Tipo de arquivo inesperado")
            if path.is_file():
                yield service + "/" + path.relative_to(root).as_posix(), path


def audit(roots):
    checksums, tables = {}, {}
    for key, path in files(roots):
        with path.open("rb") as stream:
            checksums[key] = hashlib.file_digest(stream, "sha256").hexdigest()
        if key not in DATABASES:
            continue
        with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
            if db.execute("PRAGMA integrity_check").fetchall() != [("ok",)] or db.execute("PRAGMA foreign_key_check").fetchone():
                raise ValueError("Falha de integridade em " + key)
            names = {row[0] for row in db.execute("SELECT name FROM sqlite_schema WHERE type='table'")}
            if not DATABASES[key] <= names:
                raise ValueError("Esquema incompleto em " + key)
            tables[key] = {table: db.execute('SELECT count(*) FROM "' + table.replace('"', '""') + '"').fetchone()[0]
                           for table in sorted(names)}
    if tables.keys() != DATABASES.keys():
        raise ValueError("Layout SQLite incompleto")
    return {"sha256": checksums, "tables": tables}


def backup(roots, stream):
    report = json.dumps(audit(roots), sort_keys=True).encode()
    with tarfile.open(fileobj=stream, mode="w|gz") as archive:
        info = tarfile.TarInfo("audit.json")
        info.size = len(report)
        archive.addfile(info, io.BytesIO(report))
        for key, path in files(roots):
            archive.add(path, arcname=key, recursive=False)


def restore(roots, stream):
    if any(any(root.iterdir()) for root in roots.values()):
        raise ValueError("Recusa de sobrescrita")
    with tempfile.TemporaryDirectory() as tmp:
        staged = {service: Path(tmp) / service for service in roots}
        with tarfile.open(fileobj=stream, mode="r|gz") as archive:
            for info in archive:
                path = PurePosixPath(info.name)
                if (not info.isfile() or path.is_absolute() or ".." in path.parts or
                        (info.name != "audit.json" and path.parts[0] not in roots)):
                    raise ValueError("Entrada inválida no backup")
                dest = Path(tmp) / path
                dest.parent.mkdir(parents=True, exist_ok=True)
                with dest.open("xb") as out:
                    shutil.copyfileobj(archive.extractfile(info), out)
        report = json.loads((Path(tmp) / "audit.json").read_bytes())
        if audit(staged) != report:
            raise ValueError("Backup não confere")
        for service, dest in roots.items():
            shutil.copytree(staged[service], dest, dirs_exist_ok=True)
            for path in [dest, *dest.rglob("*")]:
                if os.getuid() == 0:
                    os.chown(path, 1000, 1000)
        if audit(roots) != report:
            raise ValueError("Restauração não confere")
        return report


if __name__ == "__main__":
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["audit", "backup", "restore"])
    parser.add_argument("--prefix", default="")
    args = parser.parse_args()
    roots = mounts(args.prefix, args.action == "restore")
    if args.action == "backup":
        if sys.stdout.isatty():
            raise SystemExit("Envie para um canal privado")
        backup(roots, sys.stdout.buffer)
    else:
        summary = restore(roots, sys.stdin.buffer) if args.action == "restore" else audit(roots)
        # Compare this single value between hosts without logging player data.
        print("SQLite OK", len(summary["tables"]), hashlib.sha256(json.dumps(summary, sort_keys=True).encode()).hexdigest())
