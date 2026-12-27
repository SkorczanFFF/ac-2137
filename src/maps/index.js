const files = import.meta.glob('./*.json', { import: 'default' });

export const loadMap = id => files[`./${id}.json`]();
