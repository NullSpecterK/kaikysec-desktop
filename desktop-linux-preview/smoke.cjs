const assert=require('node:assert/strict');
const fs=require('node:fs');
const manifest=JSON.parse(fs.readFileSync(process.argv[2],'utf8'));
const out=process.argv[3];
const delay=(ms)=>new Promise(resolve=>setTimeout(resolve,ms));
const until=async(fn)=>{let why;for(let i=0;i<70;i++){try{const found=await fn();if(found)return found;}catch(err){why=err;}await delay(450);}throw new Error('Waiting for Electron: '+why);};
(async()=>{
  const target=await until(async()=>{
    const choices=await (await fetch('http://127.0.0.1:9387/json/list')).json();
    return choices.find(item=>item.type==='page'&&item.url.startsWith('kaikysec://app/trilha.html'));
  });
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  const pending=new Map();let id=0;
  ws.onmessage=(event)=>{
    const resp=JSON.parse(event.data),p=pending.get(resp.id);
    if(!p)return;
    pending.delete(resp.id);
    if(resp.error)p.reject(new Error(JSON.stringify(resp.error)));else p.resolve(resp.result);
  };
  const call=(method,params={})=>new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}));});
  const evaluate=async (fn,...args)=>{
    const resp=await call('Runtime.evaluate',{expression:'('+fn.toString()+')(...'+JSON.stringify(args)+')',awaitPromise:true,returnByValue:true});
    if(resp.exceptionDetails)throw new Error(resp.exceptionDetails.exception?.description||resp.exceptionDetails.text);
    return resp.result.value;
  };
  try {
    await call('Network.enable');
    await call('Network.setBlockedURLs',{urls:['http://*','https://*']});
    await call('Page.enable');
    await until(()=>evaluate(()=>document.querySelectorAll('.challenge-card').length===56 && !!document.querySelector('#fase-01')));
    const title=await evaluate(()=>document.title);
    assert.match(title,/KaikySec|Trilha de Cibersegurança/i);
    const data=await evaluate(async (paths)=>{
      const res={phaseCards:document.querySelectorAll('#rail .cd').length,
        challenges:document.querySelectorAll('.challenge-card').length,
        groups:document.querySelectorAll('.challenge-phase-group').length,
        node:typeof window.require,process:typeof window.process,address:location.href,
        covers:0,linux:0,assets:0,total:paths.length};
      for(const file of paths){
        const response=await fetch('/'+file);
        if(!response.ok)throw new Error('Approved asset not served: '+file+' '+response.status);
        if(/\.(svg|png|jpg|jpeg|webp|avif|ico)$/i.test(file)){
          const image=new Image();image.src='/'+file;
          await image.decode();
          if(!image.naturalWidth||!image.naturalHeight)throw new Error('Image invalid: '+file);
          if(file.startsWith('livros/'))res.covers++;
          if(file.startsWith('distros/'))res.linux++;
        }
        res.assets++;
      }
      return res;
    },Object.keys(manifest.files));
    assert.equal(data.challenges,56);assert.equal(data.groups,14);
    assert.equal(data.phaseCards,13);
    assert.equal(data.node,'undefined');assert.equal(data.process,'undefined');
    assert.equal(data.total,105);assert.equal(data.assets,105);assert.equal(data.covers,52);assert.equal(data.linux,40);
    const ui=await evaluate(()=>{
      const theme=document.querySelector('#site-theme');
      const options=theme.options.length;const first=theme.value;
      theme.value=first==='red'?'default':'red';theme.dispatchEvent(new Event('change',{bubbles:true}));
      const changed=(document.documentElement.dataset.theme||'default')===theme.value;
      theme.value=first;theme.dispatchEvent(new Event('change',{bubbles:true}));
      const notes=!!document.querySelector('#study-notes');
      document.querySelector('#pom-open').click();
      const pomodoro=!!document.querySelector('#pom-title')?.closest('dialog')?.open;
      document.querySelector('#pom-close').click();
      document.querySelector('#comece-aqui').scrollIntoView({block:'start'});
      return {options,changed,notes,pomodoro};
    });
    assert.deepEqual(ui,{options:8,changed:true,notes:true,pomodoro:true});
    const screenshot=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(out+'/Ubuntu-Comece.png',Buffer.from(screenshot.data,'base64'));
    await evaluate(()=>document.querySelector('#fase-01').scrollIntoView({block:'start'}));
    const phase=await call('Page.captureScreenshot',{format:'png'});
    fs.writeFileSync(out+'/Ubuntu-Fase01.png',Buffer.from(phase.data,'base64'));
    const results={native:process.platform,title,local: data,features:ui,network:'DNS externo desabilitado no teste; HTTP/HTTPS também bloqueados por CDP'};
    fs.writeFileSync(out+'/Ubuntu-native-smoke.json',JSON.stringify(results,null,2));
    console.log(JSON.stringify(results));
  } finally{ws.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
