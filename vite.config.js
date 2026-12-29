import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const machine = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const hosts = ['localhost', '127.0.0.1', '[::1]'];
const quietTime = 3000;
const orderFile = 'src/config/order.json';
const missionFolders = ['src/missions', 'src/missions/contracts'];
const written = new Map();

const isTrusted = ({ method, headers, socket }) => {
  const { hostname } = new URL(`http://${headers.host}`);
  return method === 'POST' && machine.includes(socket.remoteAddress) && hosts.includes(hostname)
    && headers.origin === `http://${headers.host}` && headers['content-type'] === 'application/json';
};

const readBody = async (request, limit) => {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > limit) throw new Error('too big');
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
};

const saveMaps = {
  name: 'save-maps',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use('/editor/save', async (request, response) => {
      const answer = (status, body) => {
        response.writeHead(status, { 'content-type': 'application/json' });
        response.end(JSON.stringify(body));
      };
      try {
        if (!isTrusted(request)) return answer(403, {});
        const [{ languages }, { limits }, { validateMission, validateTexts }, { arrange, fileOf, isContract }, { withTexts }, { pretty, prettyTexts }] = await Promise.all(
          ['config/languages', 'config/limits', 'missions/validate', 'missions/order', 'missions/texts', 'editor/format'].map(path => server.ssrLoadModule(`/src/${path}.js`)),
        );
        const fileAt = path => resolve(server.config.root, path);
        const read = path => existsSync(fileAt(path)) ? readFileSync(fileAt(path), 'utf8').replaceAll('\r', '') : '';
        const { name, map: sent, mission, texts, after } = await readBody(request, limits.bytes);
        const isOrder = isContract(mission);
        const mapFile = `src/maps/${mission.map}.json`;
        const map = isOrder ? JSON.parse(read(mapFile) || 'null') : sent;
        const data = { name, map, mission, texts, after };
        const locales = languages.map(language => ({ language, path: `src/locales/${language}.json`, locale: JSON.parse(read(`src/locales/${language}.json`)) }));
        const problems = validateMission(data, locales[0].locale);
        if (!problems.length) problems.push(...validateTexts(data), ...read(fileOf(name, !isOrder)) ? [{ code: 'sameName', path: 'name' }] : []);
        if (problems.length) return answer(422, { problems });
        const files = {
          ...!isOrder && { [mapFile]: pretty(map) },
          [fileOf(name, isOrder)]: pretty(mission),
          ...Object.fromEntries(locales.map(({ language, path, locale }) => [path, prettyTexts(withTexts(locale, language, data))])),
          [orderFile]: pretty(arrange(JSON.parse(read(orderFile)), data)),
        };
        const changed = Object.keys(files).filter(path => read(path) !== `${files[path]}\n`);
        const missionsIn = folder => readdirSync(fileAt(folder)).filter(file => file.endsWith('.json')).map(file => ({ name: file.slice(0, -5), map, mission: JSON.parse(read(`${folder}/${file}`)) }));
        const others = (changed.includes(mapFile) ? missionFolders.flatMap(missionsIn) : [])
          .filter(other => other.name !== name && other.mission.map === mission.map)
          .map(other => ({ name: other.name, problems: validateMission(other, locales[0].locale) }))
          .filter(other => other.problems.length);
        if (others.length) return answer(422, { others });
        for (const path of changed) {
          written.set(fileAt(path).replaceAll('\\', '/'), Date.now());
          writeFileSync(fileAt(path), `${files[path]}\n`);
        }
        return answer(200, { files: changed });
      } catch (error) {
        return answer(400, { message: error.message });
      }
    });
  },
  hotUpdate: {
    order: 'post',
    handler({ file, modules }) {
      if (Date.now() - (written.get(file) ?? 0) > quietTime) return undefined;
      modules.forEach(module => this.environment.moduleGraph.invalidateModule(module));
      return [];
    },
  },
};

const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;

const { description } = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

const siteAddress = {
  name: 'site-address',
  transformIndexHtml: { order: 'pre', handler: html => html.replaceAll('%SITE%', host ? `https://${host}` : '').replaceAll('%ABOUT%', description) },
};

export default defineConfig({
  plugins: [saveMaps, siteAddress],
  build: { rolldownOptions: { input: ['index.html', 'editor.html'] } },
});
