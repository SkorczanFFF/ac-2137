import { ice as rules } from '../config/ice.js';
import { broken, reach } from './ice.js';

const decimal = value => value.toFixed(3);

const reading = size => `
  vec2 readIce(vec2 p) {
    vec2 mark = texture2D(sheet, p / ${decimal(size)} + 0.5).rg;
    return vec2((mark.r * 2.0 - 1.0) * ${decimal(reach)}, mark.g);
  }
`;

const floes = `
  vec3 floes(vec2 p) {
    vec2 cell = floor(p);
    vec3 near = vec3(9.0, 9.0, 0.0);
    for (int i = 0; i < 9; i++) {
      vec2 spot = cell + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0);
      vec2 from = spot + vec2(hash(spot), hash(spot + 17.3)) - p;
      float gap = dot(from, from);
      if (gap < near.x) near = vec3(gap, near.x, hash(spot + 5.1));
      else near.y = min(near.y, gap);
    }
    return vec3(sqrt(near.x), sqrt(near.y) - sqrt(near.x), near.z);
  }
`;

export const cutByHoles = (paint, { ice, size }) => ice ? {
  ...paint,
  uniforms: { ...paint.uniforms, sheet: { value: ice.texture } },
  helpers: `${paint.helpers ?? ''}${reading(size)}`,
  prepare: `${paint.prepare ?? ''}\nvec2 under = readIce(at);`,
  alpha: `(${paint.alpha}) * (1.0 - step(${decimal(broken)}, under.y) * smoothstep(0.3, -0.3, under.x))`,
} : paint;

// The sea and the ice on it are one surface: each pixel is drawn as water, as ice or as both.
export const freeze = (water, { ground, water: wet, contrast, albedo }, { ice, size }) => {
  const [snow, cold] = [Math.max(albedo.land, rules.look.least), ground + (wet - ground) * rules.look.warmth];
  return {
    uniforms: { ...water.uniforms, sheet: { value: ice.texture } },
    helpers: `${water.helpers ?? ''}${reading(size)}${floes}`,
    prepare: `
      vec2 under = readIce(at);
      float blur = length(fwidth(at)) * 0.7 + 0.05;
      float edge = under.x;
      float weak = under.y;
      if (abs(edge) < 6.0) edge += grain(at / 4.1) * 1.5 + grain(at / 1.3) * 0.8 + grain(at / 15.0) * 7.0 * smoothstep(0.5, 0.1, weak);
      float frozen = clamp(edge / blur + 0.5, 0.0, 1.0);
      float warmth = 0.0;
      float tone = 0.0;
      vec2 relief = vec2(0.0);
      float clear = 1.0;
      if (frozen < 1.0) {
        ${water.prepare ?? ''}
        warmth = ${water.celsius};
        tone = ${water.albedo};
        ${water.slope ? `relief = ${water.slope};` : ''}
        ${water.alpha ? `clear = mix(${water.alpha}, 1.0, step(${decimal(broken)}, weak));` : ''}
        if (weak > ${decimal(broken)} || edge > -5.0) {
          vec3 floe = floes(at / 2.1);
          float piece = step(floe.z, mix(step(${decimal(broken)}, weak) * (0.07 + smoothstep(-7.0, -7.9, under.x) * max(grain(at / 33.0), 0.0)), 0.55, smoothstep(-4.0, -0.3, edge))) * cover(1.0 - floe.y, 0.75, blur / 2.1);
          tone = mix(tone, ${decimal(snow)} * (0.45 + 0.4 * floe.z), piece);
          warmth = mix(warmth, ${decimal((cold + wet) / 2)}, piece);
        }
      }
      if (frozen > 0.0) {
        vec2 wind = mat2(0.86, 0.51, -0.51, 0.86) * at + vec2(sin(at.y / 71.0 + at.x / 190.0), sin(at.x / 47.0 - at.y / 130.0)) * 7.0;
        float drift = grain(wind / vec2(105.0, 13.0)) + grain(wind / vec2(27.0, 4.0)) * 0.7;
        float bare = smoothstep(0.12, 0.42, grain(wind / vec2(230.0, 105.0) + 5.0) + grain((wind.yx + at) / vec2(41.0, 74.0)) * 0.55 + drift * 0.4);
        float loose = weak * 0.55 + smoothstep(2.5, 0.0, edge) * 0.35;
        float crack = 0.0;
        if (weak > 0.1) {
          vec3 floe = floes(at / 3.4);
          crack = step(floe.z, weak * 1.4) * cover(floe.y, 0.02 + 0.07 * weak, blur / 3.4);
        }
        float iced = ${decimal(snow)} * (1.0 - 0.5 * bare + drift * 0.28 * (1.0 - bare) + fine * 0.05) * (1.0 - 0.75 * loose) * (1.0 - 0.8 * crack);
        float chill = mix(${decimal(cold)}, ${decimal(wet)}, clamp(loose * 0.55 + crack * 0.8 + bare * 0.2, 0.0, 1.0)) - ${decimal(contrast)} * (drift * 1.5 * (1.0 - bare) - fine * 0.3);
        tone = mix(tone, iced, frozen);
        warmth = mix(warmth, chill, frozen);
        relief *= 1.0 - frozen;
        clear = mix(clear, 1.0, frozen);
      }
    `,
    celsius: 'warmth',
    albedo: 'tone',
    slope: water.slope && 'relief',
    alpha: water.alpha && 'clear',
  };
};
