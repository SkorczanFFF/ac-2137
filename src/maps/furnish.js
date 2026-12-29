export const furnish = (map, { objects = [] }) => ({ ...map, objects: [...map.objects, ...objects] });
