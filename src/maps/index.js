const files = import.meta.glob('./*.json', { eager: true, import: 'default' });

export const maps = Object.fromEntries(Object.entries(files).map(([path, map]) => [path.slice(2, -5), map]));
