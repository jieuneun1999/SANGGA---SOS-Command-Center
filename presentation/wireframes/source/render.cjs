const fs = require('node:fs/promises');
const path = require('node:path');
const {pathToFileURL} = require('node:url');
const {createRequire} = require('node:module');
const runtimeRequire = createRequire('C:/Users/Papa/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/package.json');
const {chromium} = runtimeRequire('playwright');

(async () => {
  const folder = path.resolve(__dirname, '..');
  const out = path.resolve(__dirname, '../../final/ResQCity_Wireframes');
  await fs.mkdir(out, {recursive:true});
  const candidates = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'];
  let executablePath;
  for (const candidate of candidates) {
    if (await fs.stat(candidate).catch(()=>null)) {executablePath=candidate;break;}
  }
  if (!executablePath) throw new Error('Installed Edge was not found.');
  console.log('Launching isolated local render browser.');
  const browser = await chromium.launch({executablePath,headless:true,timeout:90000});
  try {
    const page = await browser.newPage({viewport:{width:3200,height:2200},deviceScaleFactor:1});
    const observations=[];
    for (const [board,name] of [['mobile','ResQCity_Mobile_Wireframe'],['command','ResQCity_CommandCenter_Wireframe']]) {
      await page.goto(pathToFileURL(path.join(__dirname,'ResQCity_Wireframes.html')).href+'?board='+board+'&export=1');
      await page.evaluate(()=>window.wireframeReady);
      const observed=await page.evaluate(()=>({
        wired:!!customElements.get('wired-card'),
        font:document.fonts.check('22px "Segoe UI"'),
        height:document.querySelector('.board:not(.hidden)').scrollHeight,
        phones:[...document.querySelectorAll('.board:not(.hidden) .phone-content')].map(el=>({id:el.closest('.phone').id,height:el.clientHeight,content:el.scrollHeight})),
        texts:[...document.querySelectorAll('.board:not(.hidden) h1,.board:not(.hidden) h2,.board:not(.hidden) h3')].map(el=>el.textContent),
      }));
      console.log(board,JSON.stringify(observed));
      if(!observed.wired||!observed.font) throw new Error('Wireframe assets did not load.');
      if(board==='mobile'){for(const id of ['home','details','review'])await page.locator('#'+id).screenshot({path:path.join(folder,id+'-detail.png')});}
      await page.screenshot({path:path.join(folder,name+'.png'),fullPage:true});
      await fs.copyFile(path.join(folder,name+'.png'),path.join(out,name+'.png'));
      await page.pdf({path:path.join(folder,name+'.pdf'),width:'3200px',height:observed.height+'px',printBackground:true,preferCSSPageSize:false});
      observations.push({board,...observed});
    }
    await fs.writeFile(path.join(folder,'render-observations.json'),JSON.stringify(observations,null,2));
    await fs.cp(__dirname,path.join(out,'source'),{recursive:true});
    await fs.copyFile(path.join(__dirname,'ResQCity_Wireframes.html'),path.join(out,'ResQCity_Wireframes.html'));
    await fs.cp(path.join(__dirname,'vendor'),path.join(out,'vendor'),{recursive:true});
  } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
