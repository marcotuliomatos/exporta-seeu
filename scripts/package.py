"""Empacota somente os arquivos distribuíveis, sem dependências Python externas."""
import hashlib
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
extension = root / 'extension'
version = json.loads((extension / 'manifest.json').read_text())['version']
folder = f'exporta-seeu-{version}'
files = {name: extension / name for name in ['manifest.json', 'content.js', 'background.js']}
files.update({f'vendor/{p.name}': p for p in (extension / 'vendor').iterdir() if p.is_file()})
files['README.md'] = root / 'docs' / 'instalacao.md'
files['LICENCAS.md'] = root / 'docs' / 'licencas.md'
dist = root / 'dist'
dist.mkdir(exist_ok=True)
archive = dist / f'{folder}.zip'
checksums = []
with ZipFile(archive, 'w', compression=ZIP_DEFLATED) as package:
    def add(name, data):
        info = ZipInfo(f'{folder}/{name}', date_time=(1980, 1, 1, 0, 0, 0))
        info.compress_type = ZIP_DEFLATED
        info.external_attr = 0o100644 << 16
        package.writestr(info, data)

    for name, path in sorted(files.items()):
        data = path.read_bytes()
        add(name, data)
        checksums.append(f'{hashlib.sha256(data).hexdigest()}  {name}\n')
    add('SHA256SUMS', ''.join(checksums).encode())
digest = hashlib.sha256(archive.read_bytes()).hexdigest()
(dist / 'SHA256SUMS').write_text(f'{digest}  {archive.name}\n')
print(json.dumps({'archive': str(archive), 'files': len(files) + 1, 'bytes': archive.stat().st_size, 'sha256': digest}))
