import unittest


import live


class MonitorTests(unittest.TestCase):
    def test_synthetic_hosts(self):
        for platform in ("Windows", "Linux"):
            frames = live.frames(platform)
            self.assertEqual(len(frames), 8)
            self.assertTrue(all(r["synthetic"] and r["adapter"] == platform for r in frames))

    def test_unknown_platform(self):
        with self.assertRaises(ValueError):
            live.frames("other")

    def test_local_routes(self):
        with live.serve(0) as server:
            self.assertEqual(server.server_address[0], "127.0.0.1")
            self.assertTrue({"/", "/monitor", "/assessment"}.issubset(server.pages))
            self.assertNotIn("/.env", server.pages)
