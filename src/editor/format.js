const line = value => Array.isArray(value)
  ? `[${value.map(line).join(', ')}]`
  : value && typeof value === 'object'
    ? `{ ${Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${line(item)}`).join(', ')} }`
    : JSON.stringify(value);

const layout = isShort => {
  const print = (value, indent = '') => {
    if (!value || typeof value !== 'object' || isShort(value, indent)) return line(value);
    const deeper = indent + '  ';
    const [open, close, rows] = Array.isArray(value)
      ? ['[', ']', value.map(item => print(item, deeper))]
      : ['{', '}', Object.entries(value).map(([key, item]) => `${JSON.stringify(key)}: ${print(item, deeper)}`)];
    return `${open}\n${rows.map(row => deeper + row).join(',\n')}\n${indent}${close}`;
  };
  return print;
};

export const pretty = layout((value, indent) => indent && line(value).length < 150);
export const prettyTexts = layout(value => Array.isArray(value) && value.every(item => typeof item === 'string'));
