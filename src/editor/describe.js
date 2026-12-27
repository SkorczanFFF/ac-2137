export const fill = (text, values = {}) => text.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
export const describe = ({ path, code, ...values }, problems) => `${path}: ${fill(problems[code], values)}`;
