#!/usr/bin/env python3
"""Verify portable static output without accessing the network. Python 3.9+."""
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import quote, unquote, urljoin, urlsplit

DOCS = Path(__file__).resolve().parents[1] / "docs"
MOUNTS = ("/", "/news/", "/Tamayuz10x_news/")
CSS_URL = re.compile(r"""\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*))\s*\)""", re.I)
GITHUB = re.compile(
    r"(?i)//(?:[\w-]+\.)*(?:github\.com|github\.io|githubusercontent\.com|"
    r"githubassets\.com|rawgit\.com|githack\.com)(?=[:/?#\s\"'`]|$)|"
    r"//(?:[\w-]+\.)*jsdelivr\.net/gh/"
)
errors = []


def fail(source, message):
    errors.append(f"{source.relative_to(DOCS.parent)}: {message}")


def reference(source, value, resource=True):
    value = value.strip()
    if value.lower().startswith("data:"):
        return
    try:
        url = urlsplit(value)
    except ValueError:
        return fail(source, f"invalid URL: {value}")
    if url.scheme in ("http", "https", "mailto"):
        if resource and GITHUB.search(value):
            fail(source, f"GitHub content dependency: {value}")
        return
    path = unquote(url.path)
    if url.scheme or value.startswith("/") or path.startswith("/") or "\\" in path or "\x00" in path:
        return fail(source, f"expected a relative URL: {value}")
    if not path:  # Same-document view or query string.
        return
    for mount in MOUNTS:
        page = mount + quote(source.relative_to(DOCS).as_posix())
        resolved = unquote(urljoin(page, quote(path)))
        if not resolved.startswith(mount):
            return fail(source, f"escapes {mount}: {value}")
        target = DOCS / resolved[len(mount):]
        if target.is_dir():
            target /= "index.html"
        elif resolved.endswith("/"):
            return fail(source, f"missing directory: {value}")
        if not target.is_file():
            return fail(source, f"missing file at {mount}: {value}")


def css(source, text):
    text = re.sub(r"/\*.*?\*/", "", text, flags=re.S)
    for match in CSS_URL.finditer(text):
        reference(source, next(v for v in match.groups() if v is not None))
    for path in re.findall(r"""@import\s+['"]([^'"]+)['"]""", text, re.I):
        reference(source, path)


def script(source, text):
    # Static literals only. No execution of application code.
    if GITHUB.search(text.replace(r"\/", "/")):
        fail(source, "GitHub content URL in JavaScript")


class Page(HTMLParser):
    def __init__(self, source):
        super().__init__()
        self.source = source
        self.block = None

    def handle_starttag(self, tag, attrs):
        if tag in ("style", "script"):
            self.block = tag
        for key, value in attrs:
            if key in ("href", "src"):
                if tag == "base":
                    fail(self.source, "base href overrides relative URLs")
                reference(self.source, value or "", tag not in ("a", "area"))
            elif key == "style":
                css(self.source, value or "")

    def handle_endtag(self, tag):
        if tag == self.block:
            self.block = None

    def handle_data(self, data):
        if self.block == "style":
            css(self.source, data)
        elif self.block == "script":
            script(self.source, data)


def main():
    if DOCS.is_symlink() or not DOCS.is_dir():
        raise SystemExit("Expected a real docs/ directory")
    files = list(DOCS.rglob("*"))
    for file in files:
        if file.is_symlink():
            fail(file, "symlinks are not portable")
        elif file.name.startswith(".") and not (file == DOCS / ".nojekyll" and file.is_file()):
            fail(file, "unexpected hidden file or directory")
    if errors:
        raise SystemExit("\n".join(errors))
    if not (DOCS / "index.html").is_file():
        raise SystemExit("Missing docs/index.html")
    pages = 0
    for file in files:
        if not file.is_file():
            continue
        ext = file.suffix.lower()
        if ext in (".html", ".htm"):
            parser = Page(file)
            parser.feed(file.read_text(encoding="utf-8"))
            parser.close()
            pages += 1
        elif ext == ".css":
            css(file, file.read_text(encoding="utf-8"))
        elif ext in (".js", ".mjs"):
            script(file, file.read_text(encoding="utf-8"))
    if errors:
        raise SystemExit("\n".join(errors))
    print(f"Checked {pages} HTML page(s) at {', '.join(MOUNTS)}")


if __name__ == "__main__":
    main()
