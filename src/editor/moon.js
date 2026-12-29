import { limits } from '../config/limits.js';

const circle = Math.PI * 2;
const least = 0.01;

export const compass = [0, circle];
export const moonHeight = limits.moonHeight.map(Math.asin);

const point = (light, heading, height) => {
  const flat = Math.max(Math.cos(height), least);
  light.from = [Math.sin(heading) * flat, Math.sin(height), -Math.cos(heading) * flat].map(value => Number(value.toFixed(3)));
};

export const moonOf = light => ({
  get heading() { return (Math.atan2(light.from[0], -light.from[2]) + circle) % circle; },
  set heading(value) { point(light, value, this.height); },
  get height() { return Math.atan2(light.from[1], Math.hypot(light.from[0], light.from[2])); },
  set height(value) { point(light, this.heading, value); },
});
