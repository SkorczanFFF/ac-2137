export const stagesOf = ({ stages = [] }) => stages.flat();
export const escortsOf = mission => [mission, ...stagesOf(mission)].flatMap(({ escort }) => escort ?? []);
