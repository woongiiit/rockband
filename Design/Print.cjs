const { chromium } = require('../../../shared/tools/node_modules/playwright-core');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { mkdirSync } = require('node:fs');
const exe = process.env.CHROME_PATH || path.join(require('node:os').homedir(),'AppData/Local/ms-playwright/chromium_headless_shell-1228/chrome-headless-shell-win64/chrome-headless-shell.exe');
(async()=>{
  const browser = await chromium.launch({executablePath:exe,headless:true});
  try {
    const page = await browser.newPage({viewport:{width:800,height:1132},locale:'ko-KR'});
    await page.emulateMedia({media:'print'});
    await page.goto(pathToFileURL(path.join(__dirname,'Plan.html')).href);
    const info = await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].map(el=>el.decode()));
      return [...document.querySelectorAll('.page')].map((el,i)=>{
        const footer = el.querySelector('footer');
        const box = el.getBoundingClientRect();
        const main = el.querySelectorAll(':scope > *:not(footer)');
        const contents = Math.max(...[...main].map(c=>c.getBoundingClientRect().bottom));
        const gap = Math.round(footer.getBoundingClientRect().top - contents);
        return {page:i+1,gap,width:el.scrollWidth,height:box.height};
      });
    });
    console.table(info);
    const dir = path.join(__dirname,'../output/pdf');
    mkdirSync(dir,{recursive:true});
    await page.pdf({path:path.join(dir,'RockBand-GameDesign.pdf'),printBackground:true,preferCSSPageSize:true,tagged:true});
    if (info.length!==6 || info.some(p=>p.gap<10 || p.width>800)) process.exitCode=1;
  } finally {await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1});
