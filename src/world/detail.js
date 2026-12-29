import { groundOf, grounds } from '../config/ground.js';
import { slab } from '../config/scene.js';
import { soilTexture } from './soil.js';

const helpers = `
  const mat2 aside = mat2(0.8, 0.6, -0.6, 0.8);

  vec4 grit(sampler2D soil, vec2 p) { return (texture2D(soil, p) - 0.502) * 6.375; }
  vec4 wave(sampler2D soil, vec2 p) { return (texture2D(soil, p, 1.5) - 0.502) * 6.375; }

  vec4 stone(vec2 p, float cell, float share, vec2 lean, float pixel) {
    vec2 spot = floor(p / cell);
    float luck = hash(spot + 3.7);
    if (luck > share) return vec4(0.0);
    float radius = cell * mix(0.07, 0.17, hash(spot + 9.1));
    vec2 from = p - (spot + 0.5 + 0.5 * (vec2(hash(spot + 1.3), hash(spot + 5.9)) - 0.5)) * cell;
    from.x *= mix(0.75, 1.2, hash(spot + 2.2));
    from += 0.3 * radius * vec2(sin(from.y / radius * 2.6 + luck * 40.0), cos(from.x / radius * 2.3 + luck * 70.0));
    float seen = 1.0 - smoothstep(0.4, 1.0, pixel / radius);
    float body = seen * (1.0 - smoothstep(0.75, 1.0, length(from) / radius));
    float shade = seen * (1.0 - smoothstep(0.6, 1.2, length(from + lean * radius * 0.7) / radius)) * (1.0 - body);
    return vec4(from / radius * body, body, shade);
  }
`;

const decimal = value => value.toFixed(3);

export const shallows = 4;

const leanOf = ({ from: [x, y, z] }) => `vec2(${decimal(x / y)}, ${decimal(z / y)})`;

export const landDetail = (climate, sea) => {
  const { ground, contrast, albedo, light, water } = climate;
  const kind = groundOf(climate);
  const { tile, bumps, swells, patches, warmth, stones, plants } = grounds[kind];
  return {
    helpers,
    uniforms: { soil: { value: soilTexture(kind) } },
    prepare: `
      float pixel = length(fwidth(at)) * 0.7;
      vec2 turned = aside * at;
      vec4 close = grit(soil, at / ${decimal(tile)});
      vec4 middle = grit(soil, turned / ${decimal(tile * 4.7)});
      vec4 broad = grit(soil, turned.yx / ${decimal(tile * 26)});
      float bare = smoothstep(-1.0, 1.0, broad.a + grit(soil, at.yx / ${decimal(tile * 10.3)}).a * 0.7 + middle.a * 0.25 + close.a * 0.2) - 0.5;
      float rocky = ${decimal(stones)} * smoothstep(0.2, 1.4, middle.a + broad.r * 0.5);
      vec4 pebble = stone(at, 1.1, rocky, ${leanOf(light)}, pixel);
      vec4 boulder = stone(turned, 3.7, rocky * 0.5, aside * ${leanOf(light)}, pixel);
      vec4 plant = stone(turned.yx + close.gb * 0.08, 2.3, ${decimal(plants)} * smoothstep(0.1, -0.35, bare), (aside * ${leanOf(light)}).yx, pixel);
      float body = max(pebble.z, boulder.z);
      float shade = max(max(pebble.w, boulder.w), plant.w * 0.7);
      float wet = ${sea ? 'smoothstep(1.5, 0.3, cameraPosition.y - (vViewPosition * mat3(viewMatrix)).y + middle.a * 0.3 + close.r * 0.15)' : '0.0'};
    `,
    celsius: `mix(${decimal(ground)}, ${decimal((ground + water) / 2)}, wet) + ${decimal(contrast * warmth)} * (broad.r + bare * 2.4 + middle.r * 0.35 + close.r * 0.4 + (body + plant.z) * 2.5 - shade * 0.5)`,
    albedo: `${decimal(albedo.land)} * (1.0 + bare * ${decimal(patches)} + broad.r * 0.05 + middle.r * 0.03 + close.r * 0.04 + body * 0.25 - plant.z * 0.22) * (1.0 - 0.55 * shade) * (1.0 - 0.5 * wet)`,
    slope: `close.gb * ${decimal(bumps)} + middle.gb * aside * ${decimal(swells)} + pebble.xy + boulder.xy * aside`,
  };
};

export const fieldDetail = climate => {
  const { ground, contrast, albedo } = climate;
  return {
    helpers,
    uniforms: { soil: { value: soilTexture(groundOf(climate)) } },
    prepare: `
      vec4 close = grit(soil, rows / vec2(5.0, 17.0));
      vec4 middle = grit(soil, aside * at / 52.0);
      vec4 broad = grit(soil, at.yx / 290.0);
    `,
    celsius: `${decimal(ground)} + ${decimal(contrast)} * (warmth + broad.a * 0.6 + middle.a * 0.4 + close.r * 0.3 + streak * 3.0 + track)`,
    albedo: `${decimal(albedo.land)} * shade * (1.0 + broad.a * 0.06 + middle.a * 0.05 + close.r * 0.05 + streak - track * 0.25)`,
    slope: 'close.gb * 0.08',
  };
};

export const concrete = ({ road, contrast, albedo }, place) => ({
  prepare: `
    vec2 lying = ${place};
    vec2 bay = lying / ${decimal(slab.size)};
    vec2 seam = (0.5 - abs(fract(bay) - 0.5)) * ${decimal(slab.size)};
    vec2 blur = fwidth(lying);
    float joint = max(cover(seam.x, ${decimal(slab.joint)}, blur.x), cover(seam.y, ${decimal(slab.joint)}, blur.y));
    float tone = hash(floor(bay) + 5.0) - 0.5;
    float patched = step(0.97, hash(floor(bay) + 41.0));
    float worn = grain(at / 47.0) + grain(at / 19.0) * 0.6;
    float stain = smoothstep(0.1, 0.5, grain(at / 11.0) + grain(at / 3.7) * 0.5 + worn * 0.4);
  `,
  celsius: `${decimal(road)} + ${decimal(contrast)} * (tone * 0.8 + worn * 1.2 + stain * 0.8 - patched - joint * 1.6 + fine * 0.3)`,
  albedo: `${decimal(albedo.road)} * 1.15 * (1.0 + tone * 0.15 + worn * 0.16 - patched * 0.12 - stain * 0.2 - joint * 0.35 + fine * 0.05)`,
});

export const roadDetail = (climate, edge) => {
  const { road, contrast, albedo } = climate;
  return {
    helpers,
    uniforms: { soil: { value: soilTexture(groundOf(climate)) }, edge: { value: edge } },
    inputs: { side: 'float', along: 'float' },
    prepare: `
      vec4 close = grit(soil, at / 9.0);
      vec4 middle = grit(soil, at.yx / 37.0);
      vec4 worn = grit(soil, vec2(side / 14.0, along / 110.0));
      float lane = abs(side + worn.a * 0.12 + middle.a * 0.1);
      float rut = smoothstep(0.65, 0.15, abs(lane - 1.35) + close.r * 0.07) * (0.8 + 0.2 * worn.r);
      float crown = smoothstep(0.9, 0.2, lane) * smoothstep(-0.6, 0.8, middle.a + close.a * 0.5);
    `,
    celsius: `${decimal(road)} + ${decimal(contrast)} * (close.r * 0.4 + worn.r * 0.4 + 1.6 * rut - 1.2 * crown)`,
    albedo: `${decimal(albedo.road)} * (1.0 + close.r * 0.06 + worn.r * 0.05 + middle.r * 0.04 - 0.28 * rut - 0.15 * crown)`,
    slope: 'close.gb * 0.12',
    alpha: 'smoothstep(edge, edge - 0.9, abs(side) + 0.7 + middle.a * 0.18 + close.r * 0.12 + close.a * 0.1)',
  };
};

export const depthsOf = (depths, scale) => ({
  uniforms: { depths: { value: depths } },
  measure: `float depth = ${decimal(shallows)} - ${decimal(shallows * 2)} * texture2D(depths, at * ${scale.toFixed(8)} + 0.5).r;`,
});

export const seaDetail = ({ water, contrast, albedo, light }, sea, clock, { uniforms, measure }) => ({
  helpers,
  uniforms: { time: clock, soil: { value: soilTexture('soil') }, ...uniforms },
  prepare: `
    ${measure}
    vec4 swell = wave(soil, at / 41.0 + time * vec2(0.012, 0.02));
    vec4 chop = wave(soil, aside * at / 13.0 + time * vec2(-0.05, 0.035));
    vec4 calm = grit(soil, aside * at.yx / 170.0 + time * 0.002);
    vec2 waves = swell.gb * 0.08 + chop.gb * aside * 0.1;
    float reach = depth / ${decimal(sea.depth)} - 0.16 - 0.09 * grit(soil, at / 53.0).a - 0.05 * chop.a;
    vec3 look = normalize(vViewPosition * mat3(viewMatrix));
    vec3 gleam = normalize(look + normalize(vec3(${light.from.map(decimal)})));
    float glint = pow(max(dot(normalize(vec3(-waves.x, 1.0, -waves.y)), gleam), 0.0), 700.0);
  `,
  celsius: `${decimal(water)} + ${decimal(contrast)} * (calm.a * 0.4 + swell.a * 0.1 + chop.r * 0.12)`,
  albedo: `${decimal(albedo.water)} * max(1.0 + calm.a * 0.2 + 5.0 * dot(waves, look.xz), 0.4) + 0.25 * glint * smoothstep(-1.0, 2.0, calm.a + swell.a * 0.5)`,
  slope: 'waves',
  alpha: 'smoothstep(-0.05, 0.05, reach)',
});
