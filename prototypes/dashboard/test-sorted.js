// وارد بكش: «اتفرز وكله سليم» من نفس الشاشة، والفاضي لسه مستني فرز
require('./lib2').run('EH',async({p,shot,L,C,K,op,save,ok,last})=>{let r;
await op('in');await C(/النورس/,'#ppl');await K(['5','0']);await shot('n');await L('.kn');await C('الكل سليم','.qk');await shot('ok');await save();r=(await last(1))[0];ok(r.ok==50&&!r.bad&&!r.w,'sound '+JSON.stringify(r));
await op('in');await C(/النورس/,'#ppl');await K(['4','0']);await save();r=(await last(1))[0];ok(r.w==40&&!r.ok,'waiting');});
