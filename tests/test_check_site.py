"""Tests of the smoke gate .smoke/check-site.py: a broken landing must fail it.

Run: python3 -B -m unittest discover -s tests   (standard library only, no Chrome, no network)
"""
import contextlib
import importlib.util
import io
import json
import os
import struct
import sys
import tempfile
import unittest
from unittest import mock

sys.dont_write_bytecode = True
SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".smoke", "check-site.py")
spec = importlib.util.spec_from_file_location("check_site", SCRIPT)
cs = importlib.util.module_from_spec(spec)
spec.loader.exec_module(cs)

HOST = "https://x.example"
PAGE = """<!doctype html><html lang="en"><head><title>t</title>
<link rel="canonical" href="https://x.example/">
<link rel="icon" href="/favicon.svg">
<meta property="og:image" content="https://x.example/og.png"></head>
<body><button>繁中 / EN</button><h2>END GOAL</h2><h2>Roadmap</h2><p>%s</p></body></html>""" % ("word " * 200)


def png(w, h):
    return b"\x89PNG\r\n\x1a\n" + struct.pack(">I", 13) + b"IHDR" + struct.pack(">II", w, h)


class Gate(unittest.TestCase):
    """main() end to end on a throwaway repo tree."""

    def setUp(self):
        d = tempfile.TemporaryDirectory()
        self.addCleanup(d.cleanup)
        self.repo = d.name
        self.write("index.html", PAGE.encode())
        self.write("favicon.svg", b"<svg/>")
        self.write("og.png", png(1200, 630))

    def write(self, name, data):
        with open(os.path.join(self.repo, name), "wb") as f:
            f.write(data)

    def run_main(self, *args, http=None):
        out = io.StringIO()
        with mock.patch.dict(os.environ, {"CHECK_SITE_CHROME": "none"}), \
                mock.patch.object(cs, "http_get", http or mock.Mock(side_effect=AssertionError("network"))), \
                contextlib.redirect_stdout(out):
            code = cs.main(["--json", *args])
        report = json.loads(out.getvalue())
        failed = {c["check"] for t in report["targets"] for c in t["checks"] if not c["pass"]}
        return code, failed, report

    def repo_only(self):
        return self.run_main("--repo", self.repo, "--no-live")[:2]

    def test_good_page_passes(self):
        self.assertEqual(self.repo_only(), (0, set()))

    def test_each_break_fails_its_own_check(self):
        breaks = {
            "goal": ("END GOAL", "Aim"),
            "roadmap": ("Roadmap", "Plan"),
            "lang": ("繁中 / EN", "Menu"),
            "text": ("word ", ""),
            "assets": ("/favicon.svg", "/gone.svg"),
            "og": ("og:image", "og:nothing"),
        }
        for check, (old, new) in breaks.items():
            with self.subTest(check):
                self.write("index.html", PAGE.replace(old, new).encode())
                self.assertEqual(self.repo_only(), (1, {check}))

    def test_wrong_size_or_foreign_og_image_fails(self):
        self.write("og.png", png(600, 315))
        self.assertEqual(self.repo_only(), (1, {"og"}))
        self.write("og.png", png(1200, 630))
        self.write("index.html", PAGE.replace(HOST + "/og.png", "https://cdn.example/og.png").encode())
        self.assertEqual(self.repo_only(), (1, {"og"}))

    def test_missing_index_exits_2(self):
        os.remove(os.path.join(self.repo, "index.html"))
        self.assertEqual(self.repo_only(), (2, {"load"}))

    def test_live_url_comes_from_canonical(self):
        files = {"/": PAGE.encode(), "/og.png": png(1200, 630), "/favicon.svg": b"<svg/>"}

        def http(url, want_body=True):
            body = files.get(url[len(HOST):])
            return (200, body) if body is not None else (404, b"")
        code, failed, report = self.run_main("--repo", self.repo, http=http)
        self.assertEqual((code, failed), (0, set()))
        self.assertEqual(report["targets"][1]["target"], "live:" + HOST + "/")

        del files["/favicon.svg"]
        self.assertEqual(self.run_main("--repo", self.repo, http=http)[:2], (1, {"assets"}))

    def test_live_down_exits_2(self):
        for status in (0, 500):
            code, failed, _ = self.run_main("--live", HOST, http=lambda *a, **k: (status, b""))
            self.assertEqual((code, failed), (2, {"load"}))


class Parsing(unittest.TestCase):
    def test_visible_text_skips_code_and_comments(self):
        doc = "<head><title>no</title></head><!-- no --><script>no</script><style>no</style><p>A &amp;\n B</p>"
        self.assertEqual(cs.visible_text(doc), "A & B")

    def test_asset_refs(self):
        doc = """<!-- <img src="/old.png"> --><img src="/a.png" srcset="/a.png 1x, /b.png 2x">
        <img src="data:image/png;base64,x"><link rel="canonical" href="/c"><link rel="stylesheet" href="/s.css">
        <video poster='/p.jpg'></video><a href="/page">x</a><script src=/x.js></script>"""
        self.assertEqual(cs.asset_refs(doc), ["/a.png", "/b.png", "/s.css", "/p.jpg", "/x.js"])

    def test_canonical_falls_back_to_og_url(self):
        self.assertEqual(cs.canonical('<meta property="og:url" content="https://o/">'), "https://o/")
        self.assertIsNone(cs.canonical("<p>none</p>"))

    def test_lang_needs_both_languages(self):
        self.assertEqual(cs.lang_markers("<button>繁中</button>")[:2], (False, True))
        self.assertEqual(cs.lang_markers("<button>EN</button>")[:2], (True, False))
        self.assertEqual(cs.lang_markers('<button>繁中</button><p data-en>hi</p>')[:2], (True, True))

    def test_image_size(self):
        jpeg = (b"\xff\xd8\xff\xe0" + struct.pack(">H", 4) + b"\0\0"
                + b"\xff\xc0" + struct.pack(">HBHH", 11, 8, 630, 1200) + b"\0" * 8)
        vp8x = (b"RIFF\0\0\0\0WEBPVP8X" + b"\0" * 8
                + (1199).to_bytes(3, "little") + (629).to_bytes(3, "little"))
        for data in (png(1200, 630), jpeg, vp8x):
            self.assertEqual(cs.image_size(data), (1200, 630))
        for data in (b"", b"<html>404</html>", b"\xff\xd8\xff"):
            self.assertIsNone(cs.image_size(data))


if __name__ == "__main__":
    unittest.main()
