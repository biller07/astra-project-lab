"""Build, or check, a self-contained offline copy of Receipt Lens recovery.html."""
import base64
import hashlib
from pathlib import Path

import argparse

src = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path, help="Name for a new standalone HTML file")
parser.add_argument("--check", action="store_true", help="Compare an existing HTML file without writing")
args = parser.parse_args()
out = args.output

def b64(data):
    return base64.b64encode(data).decode('ascii')

def integrity(code):
    return "'sha256-" + b64(hashlib.sha256(code.encode()).digest()) + "'"

page = (src / 'recovery.html').read_text(encoding="utf-8")
page = page.replace('="mark.svg"', '="data:image/svg+xml;base64,' + b64((src / 'mark.svg').read_bytes()) + '"')
page = page.replace("img-src 'self' data:", "img-src data:")
css = (src / 'recovery.css').read_text(encoding="utf-8")
page = page.replace('<link rel="stylesheet" href="recovery.css">','<style>' + css + '</style>')
page = page.replace("style-src 'self'", 'style-src ' + integrity(css))
scripts, hashes = [], []
for name in ('core.js','recovery-sample.js','recovery.js'):
    tag = '<script src="' + name + '" defer></script>'
    assert page.count(tag) == 1
    page = page.replace(tag, '')
    source = (src / name).read_text(encoding="utf-8")
    assert '</script' not in source.lower()
    scripts.append('<script>' + source + '</script>')
    hashes.append(integrity(source))
page = page.replace("script-src 'self'",'script-src ' + ' '.join(hashes))
page = page.replace('</body>', '\n'.join(scripts) + '\n</body>')
assert "'self'" not in page and 'connect-src \'none\'' in page
license_text = (src / 'LICENSE').read_text(encoding="utf-8")
assert '-->' not in license_text
page = page.replace('</html>', '<!--\n' + license_text + '\n-->\n</html>')
data = page.encode("utf-8")
if args.check:
    if out.read_bytes() != data:
        raise SystemExit("Standalone copy differs from current source")
else:
    with out.open("xb") as dest:
        dest.write(data)
print(out.name, len(data), hashlib.sha256(data).hexdigest())
