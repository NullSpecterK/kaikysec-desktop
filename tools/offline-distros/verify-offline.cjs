const assert = require('node:assert/strict'), fs=require('node:fs'), vm=require('node:vm'), path=require('node:path');
let handle, ready;
const electron={app:{on(){},whenReady:()=>Promise.resolve(),requestSingleInstanceLock:()=>true},
protocol:{registerSchemesAsPrivileged(){},handle(s,h){assert.equal(s,'kaikysec');handle=h}},
shell:{openExternal(){throw Error('Unexpected external request')}},
session:{defaultSession:{setPermissionRequestHandler(){},setPermissionCheckHandler(){}}},
Menu:{buildFromTemplate(){},setApplicationMenu(){}},
BrowserWindow:class{constructor(){this.webContents={setWindowOpenHandler(){},on(){}}}once(){}loadURL(){ready=true}}};
const root=path.resolve('offline-test');
vm.runInNewContext(fs.readFileSync(path.join(root,'main.cjs'),'utf8'),{URL,Response,require:(name)=>name==='electron'?electron:require(name),__dirname:root,process});
setImmediate(async()=>{
assert.ok(handle&&ready);
const checks=[...require('./distros.json').map(x=>[x.icon, {'png':'image/png','ico':'image/vnd.microsoft.icon','svg':'image/svg+xml'}[x.icon.split('.').pop()]]),...fs.readdirSync('covers').map(x=>['/livros/'+x,'image/jpeg'])];
for(const [u,mime] of checks){
 const r=await handle({method:'GET',url:'kaikysec://app'+u});
 assert.equal(r.status,200,u);
 assert.equal(r.headers.get('Content-Type'),mime,u);
 assert.equal(r.headers.get('X-Content-Type-Options'),'nosniff',u);
 const b=Buffer.from(await r.arrayBuffer());
 assert.deepEqual(b,fs.readFileSync(path.join(root,'trilha',u)));
}
assert.equal(checks.length,92);
console.log('Verified package: 40 logos + 52 covers via app protocol handler with no network');
});
