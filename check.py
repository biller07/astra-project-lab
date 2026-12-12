"""Run the component tests on local fixtures. No accounts or internet needed."""
import re
import subprocess
import tempfile
import hashlib
import sys
from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

ROOT = Path(__file__).resolve().parent
PROJECTS = ['receipt-lens','arch-studio','hack-window','deadline-lab',
            'interview-replay','queue-clinic','trace-studio','route-race']


class Markup(HTMLParser):
    def __init__(self, file):
        super().__init__()
        self.file = file
        self.feed(file.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        for k, v in attrs:
            if k not in ['href','src','poster'] or not v:
                continue
            u = urlsplit(v)
            if not u.path or u.scheme or u.netloc:
                continue
            f = (self.file.parent / unquote(u.path)).resolve()
            if ROOT not in f.parents or not f.exists():
                raise ValueError(f'{self.file.name} has a missing local target: {v}')


def run(name):
    folder = ROOT if name == 'integration' else ROOT / name
    Markup(folder / 'index.html')
    for subpage in sorted(folder.glob('*.html')):
        if subpage.name != 'index.html':
            Markup(subpage)
    if name == 'receipt-lens':
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "Recovery.html"
            cmd = [sys.executable, "-B", "build-recovery.py"]
            for flags in ([], ["--check"]):
                subprocess.run(cmd+flags+[str(out)], cwd=folder, check=True, stdout=subprocess.PIPE, timeout=15)
            if hashlib.sha256(out.read_bytes()).hexdigest() != "3e44879be37220d7015c5dfe396c5d6ae3bea2ab763a434ad2b1f91171a716c1":
                raise ValueError("Recovery bundle differs from the reviewed release")
    if name == 'hack-window':
        Markup(folder / 'watch' / 'index.html')
        subprocess.run(['node','--test','watch/model.test.cjs','watch/trend.test.cjs','watch/bids.test.cjs'],cwd=folder,check=True,timeout=20)
        for script in ['build_demo.py', 'eligibility.py']:
            subprocess.run([sys.executable, '-B', script, '--check'], cwd=folder, check=True, timeout=20)
    if name == 'deadline-lab':
        subprocess.run([sys.executable,'-B','build_demo.py','--check'],cwd=folder,check=True,timeout=20)
        subprocess.run(['node','test_ics.cjs'],cwd=folder,check=True,timeout=20)
    if name == 'queue-clinic':
        logs = subprocess.check_output(['node','race.js','--all'],cwd=folder,timeout=20)
        subprocess.run([sys.executable,'-B','race_check.py','--compare'],cwd=folder,input=logs,check=True,timeout=30)
        sample = (folder/'race-example.json').read_bytes()
        subprocess.run([sys.executable,'-B','race_check.py','--verify'],cwd=folder,input=sample,check=True,timeout=20)
    if name == 'integration':
        for name_in_film in ['index.html', 'peony.html']:
            Markup(ROOT / 'showcase/v10' / name_in_film)
        args = ['node', '--test', 'integration.test.cjs']
    elif name in ('hack-window','deadline-lab'):
        args = [sys.executable, '-B', '-m', 'unittest', 'discover']
    elif name == 'arch-studio':
        args = ['node', 'test.cjs']
    else:
        tests = sorted([*folder.glob('*.test.cjs'), *folder.glob('tests/*.test.cjs')])
        if (folder / 'test.cjs').exists():
            tests.append(folder / 'test.cjs')
        if not tests:
            raise ValueError('No test files')
        args = ['node', '--test'] + [str(p.relative_to(folder)) for p in tests]
    p = subprocess.run(args, cwd=folder, text=True, stdout=subprocess.PIPE,
                       stderr=subprocess.STDOUT, timeout=90)
    result = re.search(r'(?:Ran (\d+) tests?|(?:ℹ|#) tests (\d+))', p.stdout)
    if p.returncode or result and int(result[1] or result[2]) == 0:
        print(p.stdout[-1300:])
        raise RuntimeError('component tests failed')
    print(name, 'OK', result[0] if result else p.stdout.strip().replace('\n', ' / '))


if __name__ == '__main__':
    failures = []
    for project in [*PROJECTS, 'integration']:
        try:
            run(project)
        except Exception as error:
            failures.append(project)
            print(project, 'FAIL', error)
    if failures:
        sys.exit('Failed: ' + ', '.join(failures))
    print('8 project checks and cross-project tests passed')
