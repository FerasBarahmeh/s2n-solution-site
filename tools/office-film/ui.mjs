import fs from 'node:fs';
import { chromium } from 'playwright';

const mir=process.argv.includes('--mirror'),D=mir?'f-rtl':'f',ar=process.argv.slice(2).filter(a=>a!='--mirror');const ts=ar[0]=='all'?[...Array(450).keys()]:ar.map(t=>Math.round(t*30));fs.mkdirSync(D,{recursive:true});
const b=await chromium.launch();await Promise.all([0,1,2,3].map(async k=>{const g=await b.newPage({viewport:{width:2000,height:2120}});await g.goto(new URL('ui.html', import.meta.url).href+(mir?'#mirror':''));
for(let i=k;i<ts.length;i+=4){const n=ts[i],t=n/30;await g.evaluate(t=>draw(t),t);await g.screenshot({path:`${D}/s${n}.jpg`,type:'jpeg',quality:95,clip:{x:0,y:0,width:1600,height:960}});await g.screenshot({path:`${D}/o${n}.png`,omitBackground:true,clip:{x:880,y:1040,width:1104,height:270}});
await g.evaluate(t=>lap(t),t);await g.screenshot({path:`${D}/l${n}.jpg`,type:'jpeg',quality:92,clip:{x:0,y:0,width:1000,height:960}})}}));await b.close()
