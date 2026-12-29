import { buildings } from './destruction.js';

export const vehicles = {
  truck: { model: 'truck', side: 'friendly', health: 260, speed: 7, strobe: 1.1 },
  firetruck: { model: 'firetruck', side: 'friendly', health: 320, speed: 7, strobe: 1.1 },
  ambulance: { model: 'ambulance', side: 'friendly', health: 220, speed: 9, strobe: 1.1 },
  van: { model: 'van', side: 'friendly', health: 180, speed: 9, strobe: 1.1 },
  technical: {
    model: 'flatbed', side: 'hostile', health: 90, speed: 9, alarm: 'radioTechnical',
    arms: { range: 130, interval: 0.14, burst: 9, pause: 2.4, damage: 2.2, muzzle: 2.2, accuracy: { person: 0.02, vehicle: 0.4 } },
  },
  hauler: { model: 'lorry', side: 'hostile', health: 150, speed: 8 },
  prison: { model: 'prisonLorry', side: 'neutral', health: 150, speed: 8 },
  speedboat: {
    model: 'speedboat', side: 'hostile', health: 80, speed: 14, alarm: 'radioBoats', afloat: true, draft: 0.5,
    arms: { range: 140, interval: 0.14, burst: 8, pause: 2.8, damage: 2.2, muzzle: 2.4, accuracy: { person: 0.014, vehicle: 0.35 } },
  },
  ferry: { model: 'ferry', side: 'friendly', health: buildings.ferry.health, speed: 5, strobe: 1.1, lamp: 20, afloat: true, draft: 3 },
  tug: { model: 'tug', side: 'friendly', health: 450, speed: 4, strobe: 1.1, lamp: 12.4, afloat: true, draft: 1.8 },
  freighter: { model: 'freighter', side: 'hostile', health: 1800, speed: 2.5, afloat: true, draft: 3 },
  powderBarge: { model: 'powderBarge', side: 'hostile', health: 260, speed: 3.4, afloat: true, draft: 1, charge: { blast: 30, push: 12, damage: 600 } },
  lifeboat: { model: 'lifeboat', side: 'friendly', health: 90, speed: 5, strobe: 1.1, afloat: true, draft: 0.35, seats: 8 },
  stolenBoat: {
    model: 'lifeboat', side: 'hostile', health: 90, speed: 5, strobe: 1.1, afloat: true, draft: 0.35, poses: true,
    arms: { range: 110, interval: 0.14, burst: 8, pause: 2.6, damage: 2.2, muzzle: 1.8, accuracy: { person: 0.02, vehicle: 0.4 } },
  },
  barge: { model: 'barge', side: 'neutral', health: 300, speed: 2, afloat: true, draft: 1 },
};

export const transports = { hostile: 'hauler', friendly: 'truck' };

export const tracks = { count: 1600, step: 2.5, heat: 5, cooling: 30, paved: 0.45, verge: 5, margin: 0.4, inset: 0.35 };

export const trains = { gap: 1.3, bogie: 0.32, drive: 0.4, brake: 1, emergency: 2.5, margin: 10, crossing: 4, warning: 6, ram: { blast: 2.2, damage: 200, margin: 0.5 }, strobe: 1.1 };

export const vehicleCharge = { blast: 8, push: 6, damage: 45 };
export const wreck = { glow: 2.4, cooling: 35, burning: 40, albedo: 0.3, density: 300, hop: [5, 8], stirs: 1.5, torn: 0.3, reach: 6, sinking: { delay: 7, speed: 0.3, lean: 0.8 } };
