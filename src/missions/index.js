const files = import.meta.glob('./*.json', { eager: true, import: 'default' });

export const missions = Object.fromEntries(Object.entries(files).map(([path, mission]) => [path.slice(2, -5), mission]));
