import {createRequire} from 'module';const {chromium}=createRequire('/opt/')('playwright');
import {serve} from './srv.mjs';import fs from 'fs';
export {chromium,serve,fs};
export const PORT=+process.env.PORT||8123,U='http://localhost:'+PORT+'/Abo-zaghlol/';
export async function open(dir,o={}){const c=await chromium.launchPersistentContext(dir,{viewport:{width:412,height:880},locale:'ar-EG',timezoneId:'Africa/Cairo',acceptDownloads:true,args:o.args});c.setDefaultTimeout(5000);const p=c.pages()[0]||await c.newPage();p.on('pageerror',e=>console.log('PAGEERR',e.message));await p.goto(o.url||U);await p.waitForFunction(()=>window.HOST?.book&&!document.getElementById('splash'),null,{timeout:o.t||60000});return{c,p}}
export const sf=p=>p.frames().find(f=>f.url().includes('screens.html'));
export const run=(p,steps)=>p.evaluate(async s=>{const ids=(await HOST.run(s)).map(r=>({id:r.id,type:r.type}));return ids},steps);
export const D=n=>{const d=new Date(Date.now()+n*864e5);return d.toLocaleDateString('en-CA',{timeZone:'Africa/Cairo'})};
export const seedSteps=()=>[{op:'setEntity',input:{entityId:'c1',kind:'client',name:'عميل ألف',farmId:'f1',farmName:'عميل ألف'}},{op:'setEntity',input:{entityId:'m1',kind:'merchant',name:'مبيع ألف'}},{op:'setEntity',input:{entityId:'m2',kind:'merchant',name:'مبيع باء'}},{op:'setEntity',input:{entityId:'d1',kind:'driver',name:'سواق ألف'}},{op:'setEntity',input:{entityId:'i1',kind:'factory',name:'مصنع ألف',price:5000,farmPrice:5500}}];
