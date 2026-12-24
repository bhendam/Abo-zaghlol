export const rootOf = r => r.root || r.id;
export const isFeed = r => r.type.startsWith('feed_') || r.type === 'opening_feed';
