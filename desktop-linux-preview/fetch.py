import concurrent.futures
import hashlib
import json
import pathlib
import re
import sys
import time
import urllib.request

manifest=json.loads(pathlib.Path(sys.argv[1]).read_text())
target=pathlib.Path(sys.argv[2])
approved='https://kaikysec-gfmw3it1e-trilha-ciberseguranca.vercel.app'
deploy='dpl_mQoCGwqLQAxNeUVVpZ4WMb77bpc1'
assert manifest['origin']==approved and manifest['deployment']==deploy
assert len(manifest['files'])==105
assert not any(name.endswith('.env') for name in manifest['files'])

def download(entry):
    name,digest=entry
    parts=pathlib.PurePosixPath(name)
    if parts.is_absolute() or any(part in ('.','..') for part in parts.parts) or not re.fullmatch('[a-zA-Z0-9_./-]+',name):
        raise ValueError(name)
    for attempt in range(4):
        try:
            req=urllib.request.Request(approved+'/'+name, headers={'User-Agent':'KaikySecDesktopBuild/1.0'})
            with urllib.request.urlopen(req, timeout=30) as h:
                if h.geturl()!=approved+'/'+name: raise ValueError('unexpected redirect: '+name)
                raw=h.read(4_000_001)
            if len(raw)>4_000_000: raise ValueError('oversized: '+name)
            if name=='trilha.html':
                # Remove only Vercel Preview Toolbar; preserve the approved product HTML.
                marker=('<script async data-explicit-opt-in="true" data-deployment-id="'+deploy+'" src="https://vercel.live/_next-live/feedback/feedback.js"></script>').encode()
                if raw.count(marker)>1: raise ValueError('Unexpected preview toolbar markup')
                raw=raw.replace(marker,b'',1)
                digest='706bc79e91938728b01195af55e066e4502f9c02c610d8cb3749a6f98ce5ae2f'
            if hashlib.sha256(raw).hexdigest()!=digest: raise ValueError('mismatch: '+name)
            path=target/name
            path.parent.mkdir(parents=True,exist_ok=True)
            path.write_bytes(raw)
            return
        except Exception:
            if attempt==3: raise
            time.sleep(2+attempt)

with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
    list(pool.map(download,manifest['files'].items()))
print('Verified approved deployment: 105 public files')
