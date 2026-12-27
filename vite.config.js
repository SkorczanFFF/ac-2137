import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const machine = ['127.0.0.1', '::1', '::ffff:127.0.0.1'];
const hosts = ['localhost', '127.0.0.1', '[::1]'];
const quietTime = 3000;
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
        const [{ idPattern, limits, radioKeysOf, validatePair }, { pretty }, { default: texts }] = await Promise.all(
          ['/src/editor/validate.js', '/src/editor/format.js', '/src/locales/pl.json'].map(path => server.ssrLoadModule(path)),
        );
        const { name, map, mission } = await readBody(request, limits.bytes);
        const problems = validatePair({ map, mission }, radioKeysOf(texts));
        if (typeof name !== 'string' || !idPattern.test(name)) problems.push({ code: 'id', path: 'name', value: '' });
        if (problems.length) return answer(422, { problems });
        const files = { [`src/maps/${mission.map}.json`]: map, [`src/missions/${name}.json`]: mission };
        for (const [path, data] of Object.entries(files)) {
          const target = resolve(server.config.root, path);
          written.set(target.replaceAll('\\', '/'), Date.now());
          writeFileSync(target, pretty(data) + '\n');
        }
        return answer(200, { files: Object.keys(files) });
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

export default defineConfig({
  plugins: [saveMaps],
  build: { rolldownOptions: { input: ['index.html', 'editor.html'] } },
});
