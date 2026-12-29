// What a contract adds to the map of a mission and what it keeps from breaking there.
export const furnish = (map, { objects = [], goal: { unbreakable = [] } }) => ({
  ...map, objects: [...map.objects, ...objects].map(object => unbreakable.includes(object.model) ? { ...object, unbreakable: true } : object),
});
