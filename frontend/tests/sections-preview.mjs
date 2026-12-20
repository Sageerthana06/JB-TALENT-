import { chromium } from 'playwright';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const page = await browser.newPage({reducedMotion: 'reduce'});
page.on('pageerror', (error) => console.log(error));
page.on('console', (msg) => { if (msg.type()==='error') console.log(msg.text()) });
page.setDefaultTimeout(4000);
try {
  await page.goto(new URL('../public/index.html',import.meta.url).href);
  for(const width of [1440, 360, 1024, 768, 480, 320, 1280]){
    await page.setViewportSize({width,height:width === 1440 ? 880 : 800});
    await page.evaluate(()=>document.fonts.ready);
    await page.waitForTimeout(120);
    console.log(width,await page.evaluate(()=> [document.documentElement.scrollWidth,...[...document.querySelectorAll('header *, main *')].filter(e=>e.clientWidth && e.scrollWidth>e.clientWidth+2).map(el=>el.tagName+'.'+el.className)]));
    if (![1440,360,1024,768].includes(width)) continue;
    for(const section of ['process','why-choose','apply','home']){
      await page.evaluate(id=> document.getElementById(id).scrollIntoView(),section);
      await page.waitForTimeout(130);
      console.log(section, await page.evaluate(id=>[document.querySelector('.links [aria-current]')?.dataset.section, document.getElementById(id).getBoundingClientRect().top, document.querySelector('header').offsetHeight],section));
      if(width===1440 && section==='why-choose') await page.evaluate(()=>window.scrollBy(0,document.querySelector('#benefits').getBoundingClientRect().top - document.querySelector('header').offsetHeight - 40));
      if(width===1440||width===360||section!=='home') await page.screenshot({path:'../previews/'+section+'-'+width+'.png'});
    }
  }
}finally{await browser.close()}
