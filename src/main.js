import { createLoader } from './ui/loader.js';

const loader = createLoader(document.querySelector('#loader'));

try {
  await loader.show('loadEngine', 0.05);
  const { loadGame } = await import('./game.js');
  const game = await loadGame({ canvas: document.querySelector('#view'), hud: document.querySelector('#hud'), report: loader.show, missionId: new URLSearchParams(location.search).get('mission') ?? 'pass' });
  await loader.ready();
  game.start();
} catch (error) {
  loader.fail(error);
  throw error;
}
