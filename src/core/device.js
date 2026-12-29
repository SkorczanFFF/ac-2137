export const touch = matchMedia('(pointer: coarse)').matches;
// People bothered by moving and flashing pictures set this in their system. It can change during the game, so read `matches` each time.
export const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
