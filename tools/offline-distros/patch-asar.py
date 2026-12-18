#!/usr/bin/env python3
"""Patch only KaikySec desktop resources. Run on a checksum-verified package."""
import argparse, hashlib, json, re, struct
from pathlib import Path

p=argparse.ArgumentParser()
p.add_argument("input",type=Path)
p.add_argument("output",type=Path)
p.add_argument("--source",type=Path,default=Path(__file__).resolve().parent)
p.add_argument("--version",default="1.0.2-preview.1")
a=p.parse_args()

def digest(b): return hashlib.sha256(b).hexdigest()
def integrity(b):
    n=4194304
    return {"algorithm":"SHA256","hash":digest(b),"blockSize":n,
            "blocks":[digest(b[i:i+n]) for i in range(0,len(b),n)] or [digest(b"")]}

raw=a.input.read_bytes()
assert len(raw)>16
sz0,hdr_size,hdr_payload,hdr_len=struct.unpack("<4I",raw[:16])
assert sz0==4 and hdr_size==hdr_payload+4 and 16+hdr_len<=8+hdr_size<=len(raw)
header=json.loads(raw[16:16+hdr_len])
def entries(node, prefix=""):
    for k,v in node["files"].items():
        if "files" in v: yield from entries(v,prefix+k+"/")
        else: yield prefix+k,v
files={}
for name,v in entries(header):
    if "offset" not in v or "unpacked" in v or "link" in v:
        raise ValueError("Unsupported file entry: "+name)
    start=8+hdr_size+int(v["offset"])
    b=raw[start:start+v["size"]]
    assert len(b)==v["size"]
    if v.get("integrity",{}).get("hash"):
        assert digest(b)==v["integrity"]["hash"], name
    files[name]=b
assert "main.cjs" in files and "trilha/trilha.html" in files
pattern=re.compile(r"^trilha/assets/trilha-[^/]+\.js$")
renderers=[name for name in files if pattern.fullmatch(name) and b'"/distros/ubuntu.png"' in files[name]]
assert len(renderers)==1, renderers
renderer=renderers[0]
s=files[renderer].decode()
catalog=json.loads((a.source/"distros.json").read_text())
manifest=json.loads((a.source/"distro-sha256.json").read_text())
assert len(catalog)==len(manifest)==40
for item in catalog:
    name=item["name"]
    path=item["icon"]
    assert re.fullmatch(r"/distros/[a-z0-9-]+\.(png|svg|ico)",path)
    prefix=re.escape('"name":'+json.dumps(name,ensure_ascii=False))+r'(?:(?!"name":)[^{}])*?"icon":'
    rx=re.compile("("+prefix+r')(null|"[^"]*")')
    hit=list(rx.finditer(s))
    assert len(hit)==1, name
    assert hit[0][2] in ("null",json.dumps(path)), (name,hit[0][2],path)
    s=rx.sub(lambda m:m[1]+json.dumps(path),s,count=1)
    basename=path.split("/")[-1]
    payload=(a.source/"assets"/basename).read_bytes()
    assert digest(payload)==manifest[basename], name
    files["trilha"+path]=payload
assert len(set(re.findall(r'"/distros/[^"]+\.(?:png|svg|ico)"',s)))==40
files[renderer]=s.encode()
main=files["main.cjs"].decode()
if "'.ico':" not in main:
    needle="'.png':'image/png'"
    assert main.count(needle)==1
    main=main.replace(needle,needle+",'.ico':'image/vnd.microsoft.icon'",1)
files["main.cjs"]=main.encode()
package=json.loads(files["package.json"])
assert package["name"]=="kaikysec-trilha"
package["version"]=a.version
files["package.json"]=(json.dumps(package,ensure_ascii=False,indent=2)+"\n").encode()
if (a.source/"covers").is_dir():
    for f in sorted((a.source/"covers").glob("*.jpg")):
        b=f.read_bytes()
        assert b.startswith(b"\xff\xd8\xff"),f.name
        files["trilha/livros/"+f.name]=b
assert len([k for k in files if k.startswith("trilha/distros/")])==40
m0=dict(entries(header))
hnew={"files":{}}
acc=0
for path,b in files.items():
    parts=path.split("/")
    dest=hnew["files"]
    for x in parts[:-1]: dest=dest.setdefault(x,{"files":{}})["files"]
    entry={"size":len(b),"offset":str(acc),"integrity":integrity(b)}
    if m0.get(path,{}).get("executable"): entry["executable"]=True
    dest[parts[-1]]=entry
    acc+=len(b)
j=json.dumps(hnew,separators=(",",":"),ensure_ascii=False).encode()
padding=b"\0"*((-len(j))%4)
out=struct.pack("<4I",4,8+len(j)+len(padding),4+len(j)+len(padding),len(j))+j+padding+b"".join(files.values())
a.output.write_bytes(out)
print(f"40 logos packaged; {sum(k.startswith('trilha/livros/') for k in files)} covers; {len(out)} bytes; sha256={digest(out)}")

