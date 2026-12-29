from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3
import unittest

from tools.migrate import migrate


class Migration(unittest.TestCase):
    def test_round_trip(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            for name in ("shared/frisbee", "hugatto", "tabelinha", "bot"):
                (root / name).mkdir(parents=True)
            shared = root / "shared"

            def query(file, sql):
                with closing(sqlite3.connect(file)) as db:
                    result = db.execute(sql).fetchall()
                    db.commit()
                    return result

            query(shared / "scores.sqlite", "CREATE TABLE scores(id, run, name, score)")
            query(shared / "frisbee/scores.sqlite", "CREATE TABLE scores(player, name, best)")
            old = shared / "telegram.sqlite"
            query(old, "CREATE TABLE updates(bot, id, expires, PRIMARY KEY(bot, id))")
            query(old, "CREATE TABLE tickets(hash PRIMARY KEY, bot, kind, user_id, name, expires)")
            query(old, "INSERT INTO updates VALUES ('999',1,5)")
            query(old, """INSERT INTO tickets VALUES ('a','999','session',1,'Teste',5),
                         ('b','999:frisbee','code',1,'Teste',5)""")
            migrate(root, "split")
            with self.assertRaises(ValueError):
                migrate(root, "split")
            for service, expected in (("bot", []), ("hugatto", [("a",)]), ("tabelinha", [("b",)])):
                dest = root / service / "telegram.sqlite"
                self.assertEqual(query(dest, "SELECT hash FROM tickets"), expected)
                self.assertEqual(query(dest, "SELECT id FROM updates"), [(1,)])
            query(root / "tabelinha/telegram.sqlite", "DELETE FROM tickets")
            query(root / "hugatto/telegram.sqlite", "INSERT INTO updates VALUES ('999',2,6)")
            query(root / "tabelinha/frisbee/scores.sqlite", "INSERT INTO scores VALUES (1,'Teste',350)")
            query(root / "hugatto/scores.sqlite", "INSERT INTO scores VALUES (1,'run','Teste',4)")
            shared.rename(root / "original")
            shared.mkdir()
            migrate(root, "merge")
            self.assertEqual(query(old, "SELECT hash FROM tickets"), [("a",)])
            self.assertEqual(query(old, "SELECT id FROM updates ORDER BY id"), [(1,), (2,)])
            self.assertEqual(query(shared / "scores.sqlite", "SELECT score FROM scores"), [(4,)])
            self.assertEqual(query(shared / "frisbee/scores.sqlite", "SELECT best FROM scores"), [(350,)])


if __name__ == "__main__":
    unittest.main()
