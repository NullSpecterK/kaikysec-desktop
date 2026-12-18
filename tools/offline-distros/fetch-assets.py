from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import urlopen
from hashlib import sha256
import re,json
work=[]
for local,remote,manifest in [('assets','distros','distro-sha256.json'),('covers','livros','cover-sha256.json')]:
 Path(local).mkdir(exist_ok=True)
 for n,h in json.loads(Path(manifest).read_text()).items():
  assert re.fullmatch(r'[a-z0-9-]+\.(jpg|png|ico|svg)',n)
  work.append((local,remote,n,h))
def get(x):
 l,r,n,h=x
 with urlopen(f'https://kaikysec.vercel.app/{r}/{n}',timeout=25) as c:b=c.read(2500000)
 assert sha256(b).hexdigest()==h,n
 (Path(l)/n).write_bytes(b)
with ThreadPoolExecutor(max_workers=10) as pool:list(pool.map(get,work))
assert len(work)==92
