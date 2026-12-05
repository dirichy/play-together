#!/usr/bin/env python3
"""Check publication boundaries and links at root and nested hosting paths."""
from html.parser import HTMLParser
from pathlib import Path
from hashlib import sha256
from urllib.parse import parse_qs, unquote, urljoin, urlsplit
import re
import os

from build import OUTPUT, PUBLIC_FILES


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []

    def handle_starttag(self, tag, attrs):
        for name, value in attrs:
            if name in ("src", "href") and value:
                self.urls.append(value)


def check():
    expected = set(PUBLIC_FILES) | {".nojekyll"}
    actual = {str(path.relative_to(OUTPUT)) for path in OUTPUT.rglob("*") if path.is_file()}
    if actual != expected:
        raise SystemExit(f"Unexpected deployment files: {actual ^ expected}. Run scripts/build.py first.")
    if os.name == "posix":
        for path in (OUTPUT, *OUTPUT.rglob("*")):
            expected_mode = 0o755 if path.is_dir() else 0o644
            if path.stat().st_mode & 0o777 != expected_mode:
                raise SystemExit(f"Incorrect public permissions: {path}")
    references = []
    for relative in PUBLIC_FILES:
        path = OUTPUT / relative
        if path.suffix == ".html":
            parser = References()
            parser.feed(path.read_text(encoding="utf-8"))
            references.extend((relative, url) for url in parser.urls)
        elif path.suffix == ".css":
            references.extend((relative, url.strip("\"' ")) for url in re.findall(r"url\(([^)]+)\)", path.read_text(encoding="utf-8")))
    for prefix in ("/", "/games-repo/", "/friends/games/"):
        for relative, reference in references:
            if urlsplit(reference).scheme or reference.startswith(("//", "#")):
                continue
            resolved = urlsplit(urljoin(f"https://example.test{prefix}{relative}", reference)).path
            if not resolved.startswith(prefix):
                raise SystemExit(f"Link escapes hosting prefix {prefix}: {relative}: {reference}")
            target = OUTPUT / unquote(resolved[len(prefix):])
            if not target.resolve().is_relative_to(OUTPUT.resolve()):
                raise SystemExit(f"Link escapes output: {reference}")
            if target.is_dir():
                target /= "index.html"
            if not target.is_file():
                raise SystemExit(f"Missing link target: {relative}: {reference}")
            if target.suffix in ('.css', '.js'):
                version = sha256(target.read_bytes()).hexdigest()[:12]
                if parse_qs(urlsplit(reference).query).get('v') != [version]:
                    raise SystemExit(f"Missing or stale asset version: {relative}: {reference}")
    print(f"Passed: {len(actual)} public files; {len(references)} references resolve at 3 hosting prefixes")


if __name__ == "__main__":
    check()
