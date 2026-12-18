const assert=require('node:assert/strict');
const fs=require('node:fs');
const mode=process.argv[2]; const out=process.argv[3];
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

    await evaluate(()=>{location.hash='fase-01';});
    await until(()=>evaluate(()=>!!document.querySelector('#fase-01>.it button[data-s="2"]')));
    const result=await evaluate((mode)=>{
      const button= document.querySelector('#fase-01>.it button[data-s="2"]');
      const group=document.querySelector('.challenge-phase-group');
      const card=group.querySelector('.challenge-card');
      const panel=card.querySelector('.task-panel');
      const reflection=card.querySelector('.challenge-reflection');
      group.open=true;
      panel.open=true;
      reflection.open=true;
      const field=reflection.querySelector('textarea');
      const before={progress:button.getAttribute('aria-pressed'),reflection:field.value};
      if(mode==='save'){
        button.click();
        field.value='QA 1.0.4: reflexão fictícia, somente perfil de teste.';
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      return {before,progress:document.querySelector('#fase-01>.it button[data-s="2"]').getAttribute('aria-pressed'),reflection:document.querySelector('.challenge-phase-group .challenge-card .challenge-reflection textarea').value};
    },mode);
    const expected='QA 1.0.4: reflexão fictícia, somente perfil de teste.';
    if(mode==='save') assert.deepEqual(result.before,{progress:'false',reflection:''});
    assert.equal(result.progress,'true');
    assert.equal(result.reflection,expected);
    fs.writeFileSync(out+'/Ubuntu-persistence-'+mode+'.json',JSON.stringify({mode,documentTitle:title,progress:result.progress=== 'true',reflection:result.reflection===expected},null,2));
    if(mode==='verify'){
      const screenshot=await call('Page.captureScreenshot',{format:'png'});
      fs.writeFileSync(out+'/Ubuntu-Reaberto.png',Buffer.from(screenshot.data,'base64'));
    }
    await delay(650);
    await Promise.race([call('Page.close'),delay(1500)]);
    console.log(mode+': course progress and reflection verified in Electron');
  } finally{ws.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
