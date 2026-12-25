import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { createRequire } from 'node:module';
export const { chromium } = createRequire(import.meta.url)('playwright');
export async function serve(){ const s=http.createServer((q,r)=>{ if(q.url==='/'){r.writeHead(200,{'content-type':'text/html'});return r.end('<!doctype html><title>t</title>');}
 const b=path.basename(q.url), f=(b.endsWith('.json')?'/home/user/t/':'/home/user/pr1/src/')+b; if(!fs.existsSync(f)){r.writeHead(404);return r.end();}
 r.writeHead(200,{'content-type':b.endsWith('.json')?'application/json':'text/javascript'}); r.end(fs.readFileSync(f));}); await new Promise(d=>s.listen(0,'127.0.0.1',d)); return {s,url:`http://127.0.0.1:${s.address().port}/`}; }
export const open=async(c,url)=>{const p=await c.newPage();await p.goto(url);await p.evaluate(async()=>{window.st=await(await import('/store.js')).openStore()});return p;};
