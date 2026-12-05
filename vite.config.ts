import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, normalizePath } from 'vite';
import { webAvatarRuntimeFiles } from './src/portraits/avatarRuntimeFiles.ts';

const avatarSourcesId = 'virtual:mortal-avatar-sources';
const resolvedAvatarSourcesId = '\0' + avatarSourcesId;
let serveAvatarFiles = false;

export default defineConfig({
  root: 'web',
  base: './',
  server: { host: '127.0.0.1', port: 5173, strictPort: true },
  preview: { host: '127.0.0.1', port: 5173, strictPort: true },
  build: {
    outDir: '../dist/web',
    emptyOutDir: true,
    rolldownOptions: {
      output: { codeSplitting: { groups: [
        { name: 'vendor', test: /[\\/]node_modules[\\/]/ },
        { name: 'gift-catalog', test: /[\\/]src[\\/]data[\\/]gifts\.ts$/ },
        { name: 'avatar-sources', test: /virtual:mortal-avatar-sources/ },
      ] } },
    },
  },
  plugins: [{
    name: 'mortal-avatar-sources',
    configResolved(config) {
      serveAvatarFiles = config.command === 'serve';
    },
    resolveId(id) {
      if (id === avatarSourcesId) return resolvedAvatarSourcesId;
    },
    load(id) {
      if (id !== resolvedAvatarSourcesId) return;
      const files = webAvatarRuntimeFiles();
      const paths = files.map((file) => normalizePath(fileURLToPath(new URL(`./assets/avatars/${file}`, import.meta.url))));
      if (serveAvatarFiles) return `export default ${JSON.stringify(Object.fromEntries(files.flatMap((file, index) =>
        existsSync(paths[index]!) ? [[file, '/@fs/' + paths[index]]] : [])))};`;
      const imports = paths.map((path, index) => `import asset${index} from ${JSON.stringify(path + '?url&no-inline')};`);
      return `${imports.join('\n')}\nexport default {${files.map((file, index) => `${JSON.stringify(file)}: asset${index}`).join(',')}};`;
    },
  }, {
    name: 'mortal-retire-offline-worker-in-dev',
    configureServer(server) {
      // A production preview may have registered /sw.js on the same save origin.
      server.middlewares.use((request, response, next) => {
        if (request.method !== 'GET' || request.url?.split('?')[0] !== '/sw.js') return next();
        response.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        response.setHeader('Cache-Control', 'no-store');
        response.end(`
          self.addEventListener('install', (event) => event.waitUntil(self.skipWaiting()));
          self.addEventListener('activate', (event) => event.waitUntil(self.registration.unregister()));
        `);
      });
    },
  }, {
    name: 'mortal-offline',
    apply: 'build',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const files = [...new Set(['index.html', ...Object.keys(bundle)])].sort();
        const deferredImages = Object.entries(bundle).flatMap(([file, output]) =>
          output.type === 'asset' && output.originalFileNames.some((path) => /(?:^|[\\/])assets[\\/]pets[\\/]/.test(path))
            ? [`./${file}`] : []).sort();
        const worker = readFileSync(new URL('./web/offline.js', import.meta.url), 'utf8');
        const version = createHash('sha256').update(worker).update(JSON.stringify(files))
          .update(JSON.stringify(deferredImages))
          .update(String(bundle['index.html']?.type === 'asset' ? bundle['index.html'].source : '')).digest('hex').slice(0, 12);
        this.emitFile({
          type: 'asset', fileName: 'sw.js',
          source: worker.replace('__VERSION__', version)
            .replace('const files = __FILES__;', `const files = ${JSON.stringify(files.map((file) => `./${file}`))};`)
            .replace('new Set(__DEFERRED_IMAGES__)', `new Set(${JSON.stringify(deferredImages)})`),
        });
      },
    },
  }],
});
