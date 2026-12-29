import { rooms } from '../config/destruction.js';
import { createRandom } from '../core/random.js';
import { adriftIn, assess } from './loads.js';

const { from, to } = rooms.scars;

export const chooseScars = (state, { x, z, turn, scars: { side, rooms: count } }) => {
  const { plan } = state;
  const random = createRandom(Math.round(x * 31 + z));
  const [towardX, towardZ] = [Math.sin(side - turn), Math.cos(side - turn)];
  const worn = plan.rooms.flatMap(({ weight, storey, box: { min, max } }, i) => weight && storey >= from && storey <= to
    ? [{ i, rank: (min.x + max.x) / 2 * towardX + (min.z + max.z) / 2 * towardZ + random() * rooms.width }]
    : []).sort((a, b) => b.rank - a.rank).slice(0, count * 2).map(({ i }) => i);
  const gone = Uint8Array.from(state.gone);
  const broken = [];
  for (const i of worn) {
    if (broken.length >= count) break;
    const lost = [...plan.rooms[i].together];
    if (lost.some(j => gone[j])) continue;
    for (const j of lost) gone[j] = 1;
    lost.push(...adriftIn({ ...state, gone }));
    for (const j of lost) gone[j] = 1;
    if (state.bodies.some(body => assess({ ...state, gone }, body))) for (const j of lost) gone[j] = 0;
    else broken.push(...lost);
  }
  return { broken, worn };
};
