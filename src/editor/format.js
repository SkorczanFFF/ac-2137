const line = value => Array.isArray(value)
  ? `[${value.map(line).join(', ')}]`
  : value && typeof value === 'object'
    ? `{ ${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${line(item)}`).join(', ')} }`
    : JSON.stringify(value);

export const pretty = (value, indent = '') => {
  if (!value || typeof value !== 'object' || (indent && line(value).length < 150)) return line(value);
  const deeper = indent + '  ';
  const [open, close, rows] = Array.isArray(value)
    ? ['[', ']', value.map(item => pretty(item, deeper))]
    : ['{', '}', Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${pretty(item, deeper)}`)];
  return `${open}\n${rows.map(row => deeper + row).join(',\n')}\n${indent}${close}`;
};
