import json
from pathlib import Path

items = json.loads(Path('downloads.json').read_text(encoding='utf8'))
table = ['| Sistema | Canal | Arquivo | Bytes | SHA-256 |','|---|---|---|---:|---|']
for item in sorted(items, key=lambda x: x['status'] != 'Teste'):
    url = item['url']
    table.append(f"| {item['system']} | {item['status']} | [{url.split('/')[-1]}]({url}) | {item['bytes']} | {item['sha256']} |")
path = Path('README.md')
intro = path.read_text(encoding='utf8').split('## Pacotes')[0]
path.write_text(intro.rstrip() + '\n\n## Pacotes\n\n' + '\n'.join(table) + '\n', encoding='utf8', newline='\n')

# Com os três projetos na mesma pasta, confira os links antes da publicação.
import sys
if '--check' in sys.argv:
    site = Path('../cybersecurity-learning-path/trilha.html').read_text(encoding='utf8')
    profile = Path('../NullSpecterK/README.md').read_text(encoding='utf8')
    for item in items:
        if item['status'] != 'Teste' or item['system'] == 'Android':
            continue
        assert item['url'] in site, item['url']
        if item['system'] == 'Windows':
            assert item['url'] in profile and item['sha256'] in site
            assert f"{item['bytes']/1048576:.1f}".replace('.', ',') + ' MiB' in site
