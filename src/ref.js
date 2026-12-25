export const rootOf = r => r.root || r.id;
export const isFeed = r => r.type.startsWith('feed_') || r.type === 'opening_feed';

/* رصيد البداية بالفلوس قبل أول حركة، مهما كان يوم كتابته: داخل في رصيد أي يوم، وأول سطر في أي كشف.
   بداية البكش لأ، بتاريخها، عشان جرد قديم مايتغيّرش. وstate.live نفسها بالتاريخ */
export const isStart = r => r.type === 'opening_cash' || r.type === 'opening_feed';
export const startFirst = live => [...live.filter(isStart), ...live.filter(r => !isStart(r))];
