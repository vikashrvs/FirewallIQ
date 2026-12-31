import json
import unittest
from pathlib import Path
from main import simulate


class Tests(unittest.TestCase):
    def setUp(self):
        self.data = json.loads(Path("config.example.json").read_text())

    def test_order(self):
        self.assertEqual(simulate(**self.data)[0], "allow")
        self.data["policy"]["rules"].insert(0, {"match": {}, "action": "deny"})
        self.assertEqual(simulate(**self.data)[0], "deny")

    def test_fallback(self):
        self.data["packet"]["port"] = 80
        self.assertEqual(simulate(**self.data)[0], "deny")
        self.data["policy"]["rules"][0]["match"]["other"] = 1
        self.assertEqual(simulate(**self.data)[0], "unknown")

    def test_invalid(self):
        self.data["packet"]["port"] = -1
        with self.assertRaises(ValueError):
            simulate(**self.data)
