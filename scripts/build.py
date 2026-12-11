#!/usr/bin/env python3
"""Package only public static assets; no third-party Python packages required."""
from pathlib import Path
from hashlib import sha256
from html import escape
from urllib.parse import parse_qsl, unquote, urlencode, urlsplit, urlunsplit
import re
import json
import shutil
import tempfile

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "dist"
# Add new games and their assets here when expanding the collection.
PUBLIC_FILES = (
    "demos/index.html", "demos/style.css", "demos/frame.js", "demos/scenarios.js", "demos/player.js", "demos/narration.js",
    "index.html", "assets/home.css", "lib/random.js", "lib/sha256.js", "lib/session-link.js", "lib/confirm.js", "lib/players.js", "lib/players.css", "lib/secret.js",
    "fakeartist/index.html", "fakeartist/style.css", "fakeartist/core.js", "fakeartist/canvas.js", "fakeartist/app.js",
    "topten/index.html", "topten/style.css",
    "topten/game.js", "topten/dom.js", "topten/sort.js", "topten/app.js",
    "decrypto/index.html", "decrypto/machine.html", "decrypto/board.html",
    "decrypto/style.css", "decrypto/core.js",
    "decrypto/machine.js", "decrypto/board.js",
    "codenames/index.html", "codenames/style.css", "codenames/core.js", "codenames/app.js",
    "data/catalog.js", "data/questions/scale/general.js", "data/questions/scale/acting.js",
    "data/questions/scale/adult.js", "data/questions/scale/improv.js", "data/words/common-zh.js", "data/words/drawing-zh.js",
)


def generate_demo_narration():
    """Publish only chapter titles/narration extracted from the editable game scripts."""
    captions = {}
    for game in ("fakeartist", "topten", "decrypto", "codenames"):
        script = (ROOT / game / "demo.md").read_text(encoding="utf-8")
        chapters = list(re.finditer(r"^## ([A-Z]?\d+)\. (.+)$", script, re.MULTILINE))
        entries = {}
        for position, chapter in enumerate(chapters):
            end = chapters[position + 1].start() if position + 1 < len(chapters) else len(script)
            section = script[chapter.end():end].split("\n## ", 1)[0]
            narration = re.search(r"^旁白：(.+)$", section, re.MULTILINE)
            if not narration:
                raise SystemExit(f"Missing demo narration: {game} {chapter[1]}")
            entries[chapter[1]] = {"title": chapter[2], "narration": narration[1]}
        if not entries:
            raise SystemExit(f"Missing demo chapters: {game}")
        captions[game] = entries
    target = ROOT / "demos/narration.js"
    if target.is_symlink():
        raise SystemExit("Demo narration must be a normal file")
    target.write_text("/* Generated from game demo.md files by scripts/build.py. */\n"
                      + "globalThis.PartyDemoNarration = " + json.dumps(captions, ensure_ascii=False, indent=2) + ";\n", encoding="utf-8")


def version_assets(markup, source):
    """Change local asset URLs when their bytes change, preserving hosting prefixes."""
    def replace(match):
        url = urlsplit(match['url'])
        if url.scheme or url.netloc or not url.path:
            return match[0]
        asset = (source.parent / unquote(url.path)).resolve()
        if not asset.is_relative_to(ROOT) or str(asset.relative_to(ROOT)) not in PUBLIC_FILES or asset.suffix not in ('.css', '.js'):
            return match[0]
        version = sha256(asset.read_bytes()).hexdigest()[:12]
        query = [(key, value) for key, value in parse_qsl(url.query) if key != 'v']
        query.append(('v', version))
        versioned = urlunsplit(url._replace(query=urlencode(query)))
        return f"{match['attr']}={match['quote']}{escape(versioned, quote=True)}{match['quote']}"
    return re.sub(r"(?P<attr>\b(?:src|href))=(?P<quote>[\"'])(?P<url>[^\"']+)(?P=quote)", replace, markup)


def build():
    generate_demo_narration()
    if OUTPUT.is_symlink() or (OUTPUT.exists() and not OUTPUT.is_dir()):
        raise SystemExit("dist must be a normal directory")
    for relative in PUBLIC_FILES:
        source = ROOT / relative
        if not source.is_file() or source.is_symlink() or not source.resolve().is_relative_to(ROOT):
            raise SystemExit(f"Missing or invalid public file: {relative}")
    with tempfile.TemporaryDirectory(prefix=".site-build-", dir=ROOT) as temporary:
        staging = Path(temporary) / "site"
        staging.mkdir(mode=0o755)
        staging.chmod(0o755)
        for relative in PUBLIC_FILES:
            target = staging / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            if target.suffix == '.html':
                target.write_text(version_assets(source=(ROOT / relative), markup=(ROOT / relative).read_text(encoding='utf-8')), encoding='utf-8')
            else:
                shutil.copyfile(ROOT / relative, target)
            target.chmod(0o644)
        marker = staging / ".nojekyll"
        marker.touch()
        marker.chmod(0o644)
        for directory in staging.rglob("*"):
            if directory.is_dir():
                directory.chmod(0o755)
        if OUTPUT.exists():
            shutil.rmtree(OUTPUT)
        staging.rename(OUTPUT)
    print(f"Built {len(PUBLIC_FILES) + 1} public files in {OUTPUT}")


if __name__ == "__main__":
    build()
