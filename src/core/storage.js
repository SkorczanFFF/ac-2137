export const read = (key, store = 'localStorage') => {
  try {
    return { ...JSON.parse(globalThis[store].getItem(key)) };
  } catch {
    return {};
  }
};

export const write = (key, value, store = 'localStorage') => {
  try {
    globalThis[store].setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
