#!/usr/bin/env python3
"""Create a portable server zip containing the checked static files only."""
import json
from zipfile import ZipFile, ZIP_DEFLATED
from check import DOCS, main

ROOT = DOCS.parent
if __name__ == "__main__":
    main()
    items = json.loads((ROOT / 'content/news.json').read_text(encoding='utf-8'))
    include = {
        'index.html', 'archive.html', 'method.html',
        'assets/main.css', 'assets/main.js', 'assets/images/emblem.png',
        'assets/fonts/NotoKufiArabic-Bold.ttf', 'assets/fonts/OFL.txt',
        'assets/fonts/NotoSansArabic-Bold.ttf', 'assets/fonts/NotoSansArabic-Regular.ttf'
    }
    for item in items:
        include.add('stories/' + item['id'] + '.html')
        include.add('assets/images/' + item['image'])
    actual = {p.relative_to(DOCS).as_posix() for p in DOCS.rglob('*') if p.is_file()}
    if include != actual:
        raise SystemExit('Review extra or missing files in docs/: ' + str(sorted(include ^ actual)))
    out = ROOT / 'dist' / 'Tamayuz10X-Server.zip'
    out.parent.mkdir(exist_ok=True)
    with ZipFile(out, 'w', ZIP_DEFLATED, compresslevel=9) as z:
        for path in sorted(include):
            z.write(DOCS / path, path)
    with ZipFile(out) as z:
        assert z.testzip() is None and set(z.namelist()) == include
    print(f'Packaged {len(include)} files in {out.name}')
