// Takes the screenshots of the design draft (UI-13) into docs/design. Run: node packages/web/design/shoot.mjs
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium } from 'playwright';
import { scenes } from './scenes.mjs';

const root = join(import.meta.dirname, '../../..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
};
// Module scripts do not load from file URLs, so the repository is served on a local port for the shots.
const computed = JSON.stringify(scenes());
const server = createServer(async (request, response) => {
  try {
    const path = join(root, decodeURIComponent(new URL(request.url, 'http://x').pathname));
    if (path.endsWith('scenes.json'))
      return response.writeHead(200, { 'content-type': types['.json'] }).end(computed);
    response.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    response.end(await readFile(path));
  } catch {
    response.writeHead(404).end();
  }
});
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
const base = `http://127.0.0.1:${server.address().port}/packages/web/design`;

const shots = [
  ['1-grundzustand', 'draft.html?state=default', 1440, 900],
  ['2-beide-sichten', 'draft.html?state=both', 1440, 900],
  ['3-reiter-ereignisse', 'draft.html?state=tab', 1440, 900],
  ['4-schmal', 'draft.html?state=narrow', 400, 800],
  ['5-idiome', 'idioms.html?', 1440, 900],
  ['6-sprache', 'draft.html?state=language', 1440, 900],
  ['7-sortierung', 'draft.html?state=sorting', 1440, 900],
  ['8-ressourcen', 'draft.html?state=resources', 1440, 900],
  ['9-bereich', 'draft.html?state=area', 1440, 900],
];
const browser = await chromium.launch();
for (const theme of ['hell', 'dunkel']) {
  for (const [name, page, width, height] of shots) {
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 2 });
    await tab.goto(`${base}/${page}&theme=${theme === 'hell' ? 'light' : 'dark'}`);
    await tab.waitForSelector('body[data-ready]');
    await tab.evaluate(() => document.fonts.ready);
    await tab.screenshot({
      path: join(root, 'docs/design', `${name}-${theme}.png`),
      fullPage: name.includes('idiome'),
    });
    await tab.close();
  }
}
await browser.close();
server.close();
