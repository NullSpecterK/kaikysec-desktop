import json,struct,pathlib,hashlib,sys
p=pathlib.Path(sys.argv[1]);a=p.read_bytes();_,hdr,_,n=struct.unpack('<4I',a[:16]);tree=json.loads(a[16:16+n]);base=pathlib.Path('offline-test')
def out(files,prefix=''):
 for k,v in files.items():
  assert '/' not in k and k not in ('.','..')
  if 'files'in v:out(v['files'],prefix+k+'/')
  else:
   i=8+hdr+int(v['offset']);b=a[i:i+v['size']]
   assert hashlib.sha256(b).hexdigest()==v['integrity']['hash'],prefix+k
   p=base/(prefix+k);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
out(tree['files'])
