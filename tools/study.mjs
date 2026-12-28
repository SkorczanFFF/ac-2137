import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { promisify } from 'node:util';

const run = promisify(execFile);
const everyMission = readdirSync('src/missions').filter(name => name.endsWith('.json')).map(name => name.slice(0, -5)).join();
const [, , missions = everyMission, players = 'good,ace', count = 5, mode = 'arcade'] = process.argv;
const jobs = missions.split(',').flatMap(mission => players.split(',').flatMap(player => Array.from({ length: Number(count) }, () => ({ mission, player }))));
const games = [];

const work = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { stdout } = await run(process.execPath, ['tools/simulate.mjs', job.mission, job.player, mode], { env: { ...process.env, ...job.mission === 'crossing' && { SIM_BRIDGE: process.env.SIM_BRIDGE ?? '250' } } });
    games.push({ ...job, ...JSON.parse(stdout.trim().split('\n').at(-1)) });
  }
};
await Promise.all(Array.from({ length: Math.max(availableParallelism() - 1, 1) }, work));

console.table(Object.entries(Object.groupBy(games, ({ mission, player }) => `${mission} ${player}`)).sort().map(([name, list]) => {
  const mean = value => Math.round(list.reduce((sum, game) => sum + value(game), 0) / list.length);
  return {
    name, won: `${list.filter(({ won }) => won).length}/${list.length}`, seconds: mean(({ time }) => time), halfDead: mean(({ m, time }) => m.half ?? time),
    nothingToShoot: mean(({ m }) => m.empty), longestGap: mean(({ m }) => m.longest), left: mean(({ m }) => m.left), reasons: [...new Set(list.map(({ reason }) => reason))].join(' '),
  };
}));
