بديل كتلة علف العميل في setX (app/frames/screens.js). اتراجع syntax بس، ماتجربش على التطبيق المركّب.
```js
// بديل كتلة «علف العميل في تصفية السمك» في app/frames/screens.js، دالة setX بس (ملاحظة التصميم 4).
// العلف للعلم تحت «باقي له». الخصم لو اتكتب يطلع سطر فوق الباقي، فمجموع العمود بالعين = الباقي.
const x0=setX;setX=d=>{const h=x0(d),f=d.a&&fdOf(d),v=f&&fdV(d);if(!f||!(f.t>0||v))return h;
 const l=(t,x)=>x?`<tr class="fdi"><td>${t}</td><td><b class="n">${m$(x)}</b></td></tr>`:'',cut=v?`<tr><td>خصم علف</td><td><b class="n">${m$(-v)}</b></td></tr>`:'',
  info=`<tr class="fdi fdh"><td colspan="2">علف العميل، للعلم</td></tr>${l('من السابق',f.p)}${l('جديد',f.n)}<tr class="fdi"><td>خصم من التصفية <small>اختياري، الباقي ${m$(f.t-v)}</small></td><td><button type="button" class="fd ${d.act=='fe'?'on':''}" data-a="act" data-v="fe" aria-label="خصم علف ${m$(v)}"><b class="n">${m$(v)}</b></button></td></tr>`;
 const s=h.indexOf('class="stt"'),e=h.indexOf('</table>',s),at=h.indexOf('<tr class="tt lft">',s),i=at<0?e:at;return s<0?h:h.slice(0,i)+cut+h.slice(i,e)+info+h.slice(e)};
```
