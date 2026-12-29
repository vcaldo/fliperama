from contextlib import closing
from io import BytesIO
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3
import tarfile
import unittest
from unittest.mock import patch

from tools import volumes


class Volumes(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        root = Path(tmp.name)
        self.src = {name: root / "src" / name for name in volumes.NAMES}
        self.dst = {name: root / "dst" / name for name in volumes.NAMES}
        for path in self.dst.values():
            path.mkdir(parents=True)
        for key, tables in volumes.DATABASES.items():
            path = root / "src" / key
            path.parent.mkdir(parents=True, exist_ok=True)
            with closing(sqlite3.connect(path)) as db:
                for table in tables:
                    db.execute(f"CREATE TABLE {table}(id INTEGER)")
                    db.execute(f"INSERT INTO {table} VALUES (1)")
                db.commit()

    def test_round_trip_and_reverse_after_write(self):
        for count in (1, 2):
            archive = BytesIO()
            volumes.backup(self.src, archive)
            archive.seek(0)
            report = volumes.restore(self.dst, archive)
            self.assertEqual(report, volumes.audit(self.src))
            self.assertEqual(report["tables"]["bot/telegram.sqlite"]["updates"], count)
            with self.assertRaisesRegex(ValueError, "sobrescrita"):
                volumes.restore(self.dst, archive)
            self.src, self.dst = self.dst, self.src
            for _, path in list(volumes.files(self.dst)):
                path.unlink()
            for directory in self.dst.values():
                for path in directory.iterdir():
                    path.rmdir()
            with closing(sqlite3.connect(self.src["bot"] / "telegram.sqlite")) as db:
                db.execute("INSERT INTO updates VALUES (2)")
                db.commit()

    def test_corruption_missing_file_and_escape(self):
        archive = BytesIO()
        with tarfile.open(fileobj=archive, mode="w:gz") as backup:
            backup.addfile(tarfile.TarInfo("../outside"))
        archive.seek(0)
        with self.assertRaisesRegex(ValueError, "inválida"):
            volumes.restore(self.dst, archive)
        db = self.src["piruckle"] / "piruckle.sqlite"
        db.write_text("broken")
        with self.assertRaises(sqlite3.DatabaseError):
            volumes.audit(self.src)
        db.unlink()
        with self.assertRaisesRegex(ValueError, "incompleto"):
            volumes.audit(self.src)

    @patch.object(volumes, "docker")
    def test_stop_writers_first(self, docker):
        docker.side_effect = ["fliperama_bot", "container"]
        with self.assertRaisesRegex(ValueError, "em uso"):
            volumes.mounts("")
