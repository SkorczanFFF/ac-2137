import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';

const spacing = 4;

export const createPath = points => {
  const curve = new CatmullRomCurve3(points.map(([x, z]) => new Vector3(x, 0, z)));
  curve.arcLengthDivisions = points.length * 24;
  const length = curve.getLength();
  const samples = curve.getSpacedPoints(Math.max(Math.ceil(length / spacing), 1));
  const step = length / (samples.length - 1) || 1;

  const at = (along, side = 0) => {
    const i = MathUtils.clamp(Math.floor(along / step), 0, samples.length - 2);
    const [a, b] = [samples[i], samples[i + 1]];
    const k = along / step - i;
    const heading = Math.atan2(b.x - a.x, b.z - a.z);
    return { x: a.x + (b.x - a.x) * k + Math.cos(heading) * side, z: a.z + (b.z - a.z) * k - Math.sin(heading) * side, heading };
  };

  const nearest = ({ x, z }) => {
    let best = 0;
    let lowest = Infinity;
    samples.forEach((sample, i) => {
      const gap = (sample.x - x) ** 2 + (sample.z - z) ** 2;
      if (gap >= lowest) return;
      lowest = gap;
      best = i;
    });
    return { along: best * step, gap: Math.sqrt(lowest) };
  };

  return { length, samples, step, at, nearest };
};
