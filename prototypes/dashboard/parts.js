const IC={out:'M4 14h16v14H4zM4 20h16M9 14v14M15 14v14M23 21h7M27 17l4 4-4 4',in:'M12 14h16v14H12zM12 20h16M17 14v14M23 14v14M1 21h8M5 17l4 4-4 4',
 fish:'M3 17c6-9 17-9 23 0-6 9-17 9-23 0zM26 17l6-5v10zM9 15.5v.1M14 12c2 3 2 7 0 10',ice:'M16 4l11 6v12l-11 6-11-6V10zM5 10l11 6 11-6M16 16v12',emp:'M5 12h22l-2 15H7zM5 12l3-6h16l3 6M12 17v5M20 17v5',
 home:'M5 15L16 5l11 10v12H5zM13 27v-8h6v8',box:'M4 9h24v18H4zM4 18h24M12 9v18M20 9v18',acc:'M6 4h16l4 4v20H6zM11 13h10M11 19h10',x:'M8 8l16 16M24 8L8 24',del:'M12 8h16v16H12l-8-8zM17 13l6 6M23 13l-6 6',back:'M12 6l10 10-10 10',fw:'M20 6L10 16l10 10',plus:'M16 6v20M6 16h20'};
const I=n=>`<svg class="i" viewBox="0 0 32 32" aria-hidden="true"><path d="${IC[n]}"/></svg>`;
const B=(a,v,t,c='',x='')=>`<button type="button" class="${c}" data-a="${a}" data-v="${esc(v)}" ${x}>${t}</button>`;
const seg=(a,cur,o)=>`<div class="seg">${o.map(([v,t])=>B(a,v,t,v==cur?'on':'',`aria-pressed="${v==cur}"`)).join('')}</div>`;
const KN={merch:'المبايع',farm:'المزارع',driver:'السائقين',ice:'الثلج'};
const hold=v=>v<0?`له عندنا ${m$(-v)}`:`عنده ${m$(v)}`;
const col=id=>id=='WH'?'wh':id=='#ICE'||X.E[id]?.kind=='ice'?'ic':X.E[id]?.kind||'ex';
const short=id=>{const e=X.E[id];return e?.kind=='farm'&&farms(e.c).length>1?`${X.E[e.c].name.split(' ')[0]} · ${e.name}`:nm(id)};
const fv=(d,k,l,v,c='',al='')=>`<button type="button" class="fd ${d.act==k?'on':''} ${c}" data-a="act" data-v="${k}" ${al?`aria-label="${al}${v?` ${v}`:' فاضي'}"`:''}><small>${l}</small><b class="n">${v||v==='0'?m$(+v):d.act==k?'<i></i>':al&&c?'<s>—</s>':'<s>0</s>'}</b></button>`;
const cancel=d=>d.rep?`<div class="cn">${d.sure?`<span>تُلغى من الحساب وتبقى في السجل.</span>${B('void',d.rep,'تأكيد الإلغاء')}`:B('sure','','إلغاء الحركة')}</div>`:'';
