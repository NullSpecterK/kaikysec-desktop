const {app, BrowserWindow, protocol, shell, session, Menu} = require('electron');
const {join, resolve, sep, extname} = require('node:path');
const {readFile} = require('node:fs/promises');
const ROOT = resolve(__dirname, 'trilha');
const HOME = 'kaikysec://app/trilha.html#comece-aqui';
const WEB = 'https://kaikysec.vercel.app/trilha.html';
const RELEASE = 'https://github.com/NullSpecterK/kaikysec-desktop/releases';
const SUPABASE = 'https://gddzayseivmeqaeuojfr.supabase.co';
const CSP = "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' " + SUPABASE + "; worker-src 'none'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'; script-src-attr 'none'";
const TYPES = {'.txt':'text/plain; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.webmanifest':'application/manifest+json'};
protocol.registerSchemesAsPrivileged([{scheme:'kaikysec',privileges:{standard:true,secure:true,supportFetchAPI:true,corsEnabled:true,stream:true}}]);

function external(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) void shell.openExternal(url.href).catch(() => {});
  } catch {}
}
function local(value) {
  try { const url = new URL(value); return url.protocol==='kaikysec:' && url.hostname==='app' && !url.username && !url.password && !url.port; }
  catch { return false; }
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { const win=BrowserWindow.getAllWindows()[0]; if (win?.isMinimized()) win.restore(); win?.focus(); });
  app.on('window-all-closed',()=>app.quit());
  app.whenReady().then(launch).catch(error => {console.error(error);app.exit(1);});
}

async function launch() {
  session.defaultSession.setPermissionRequestHandler((_web,_permission,answer)=>answer(false));
  session.defaultSession.setPermissionCheckHandler(()=>false);
  session.defaultSession.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(details,reply)=>{
    let allow=false;
    try {
      const target=new URL(details.url);
      allow=target.origin===SUPABASE && !target.username && !target.password
         && (details.resourceType==='xhr' || details.resourceType==='other' || details.method==='OPTIONS');
    } catch {}
    reply({cancel:!allow});
  });
  protocol.handle('kaikysec',async (request)=>{
    if (!local(request.url) || request.method !== 'GET') return new Response(null,{status:403});
    try {
      const name = decodeURIComponent(new URL(request.url).pathname);
      if (name.includes('\\') || name.includes('\0')) return new Response(null,{status:400});
      const path = resolve(ROOT,'.'+name);
      const mime = TYPES[extname(path)];
      if (!path.startsWith(ROOT+sep) || !mime) return new Response(null,{status:404});
      return new Response(await readFile(path),{headers:{'Content-Type':mime,'Content-Security-Policy':CSP,'X-Content-Type-Options':'nosniff'}});
    } catch { return new Response(null,{status:404}); }
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    {label:'Trilha',submenu:[{label:'Comece aqui',click:()=>void BrowserWindow.getFocusedWindow()?.loadURL(HOME)},
      {label:'Abrir versão web',click:()=>external(WEB+'#comece-aqui')},
      {label:'Anotações no navegador',click:()=>external(WEB+'#study-notes')},
      {label:'Ver novas versões',click:()=>external(RELEASE)},
      {type:'separator'},{role:'quit',label:'Sair'}]},
    {label:'Visualização',submenu:[{role:'resetZoom',label:'Zoom padrão'},{role:'zoomIn',label:'Aumentar zoom'},{role:'zoomOut',label:'Diminuir zoom'},{role:'togglefullscreen',label:'Tela cheia'}]},
  ]));
  const win=new BrowserWindow({
    title:'KaikySec Trilha',width:1200,height:820,minWidth:360,minHeight:520,backgroundColor:'#0a090c',show:false,
    icon:join(__dirname,'icons','icon.png'),
    webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true,devTools:false},
  });
  win.webContents.setWindowOpenHandler(({url})=>{external(url);return {action:'deny'};});
  win.webContents.on('will-navigate',(e,url)=>{if (!local(url)) {e.preventDefault();external(url);}});
  win.webContents.on('will-redirect',(e,url)=>{if (!local(url)) e.preventDefault();});
  win.webContents.on('will-attach-webview',e=>e.preventDefault());
  win.webContents.on('page-title-updated',e=>e.preventDefault());
  win.once('ready-to-show',()=>win.show());
  await win.loadURL(HOME);
}
