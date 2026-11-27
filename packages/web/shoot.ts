// Screenshots of the built application into docs/screens, for the look at it that every report needs.
// Run: npm run build && node packages/web/shoot.ts
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium, type Page } from 'playwright';

const dist = join(import.meta.dirname, 'dist');
const out = join(import.meta.dirname, '../../docs/screens');
const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};

/** Serves the static package on a local port. */
export async function serve() {
  const server = createServer(async (request, response) => {
    try {
      const path = new URL(request.url ?? '/', 'http://x').pathname;
      const file = join(dist, path === '/' ? 'index.html' : decodeURIComponent(path));
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
      response.end(await readFile(file));
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}

/** The states to look at: a name, the size of the window, and what to do before the shot. */
const shots: [name: string, width: number, height: number, act: (page: Page) => Promise<void>][] = [
  ['1-grundzustand', 1440, 900, async () => {}],
  [
    '2-lauf',
    1440,
    900,
    async (page) => {
      for (let i = 0; i < 12; i++)
        await page.getByRole('button', { name: /Schritt vor|Step forward/ }).click();
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: /Schritt vor|Step forward/ }).click();
      await page.waitForTimeout(120);
    },
  ],
  [
    '3-reiter-ereignisse',
    1440,
    900,
    async (page) => {
      for (let i = 0; i < 12; i++)
        await page.getByRole('button', { name: /Schritt vor|Step forward/ }).click();
      await page.getByRole('tab', { name: /Ereignisse|Events/ }).click();
      await page.waitForTimeout(600);
    },
  ],
  [
    '4-schmal',
    400,
    800,
    async (page) => {
      for (let i = 0; i < 5; i++)
        await page.getByRole('button', { name: /Schritt vor|Step forward/ }).click();
      await page.waitForTimeout(600);
    },
  ],
  [
    '5-pruefungen',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Beispiele' }).click();
      await page.getByRole('button', { name: /B5/ }).click();
      await page.getByRole('tab', { name: 'Prüfungen' }).click();
      await page.getByText('Beschränktheit').waitFor();
      await page.waitForTimeout(800);
      await page.locator('.row.finding').first().click();
    },
  ],
  [
    '6-struktur',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Beispiele' }).click();
      await page.getByRole('button', { name: /B7/ }).click();
      await page.getByRole('tab', { name: 'Struktur' }).click();
    },
  ],
  [
    '7-szenario',
    1440,
    900,
    async (page) => {
      await page.getByRole('tab', { name: 'Szenario' }).click();
    },
  ],
  [
    '8-aenderung',
    1440,
    900,
    async (page) => {
      await page.getByRole('tab', { name: /Änderungen/ }).click();
      await page
        .getByLabel('Änderung am Netz')
        .fill(
          'ADD end p_lager "Teil im Lager"\nMOD place p_gut "Auftrag versandfertig"\nADD t_lager "Einlagern" : p_gut -> p_lager\nDEL t_fehl',
        );
      await page.getByLabel('Notiz').fill('Lager statt Fehldruck');
      await page.getByRole('button', { name: 'Vorschlagen' }).click();
      await page.getByText('Das Netz ist sound').waitFor();
    },
  ],
  [
    '9-meldung',
    1440,
    900,
    async (page) => {
      await page.locator('input[type=file]').setInputFiles({
        name: 'kaputt.pnml',
        mimeType: 'text/xml',
        buffer: Buffer.from(
          '<pnml><net id="n"><place id="p_1"/>\n<transition id="t_1" guard="x"/></net></pnml>',
        ),
      });
      await page.getByRole('alert').waitFor();
    },
  ],
  [
    '11-beispiele-ende',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Beispiele' }).click();
      await page.getByRole('button', { name: /B5/ }).click();
      await page.getByRole('button', { name: 'Schritt vor' }).click();
      await page.waitForTimeout(600);
      await page.getByRole('button', { name: 'Beispiele' }).click();
    },
  ],
  [
    '10-englisch-schmal',
    400,
    800,
    async (page) => {
      await page.getByRole('button', { name: 'EN', exact: true }).click();
      await page.getByRole('tab', { name: 'Checks' }).click();
      await page.getByText('The net is sound').waitFor();
    },
  ],
];

if (import.meta.filename === process.argv[1]) {
  const { url, close } = await serve();
  const browser = await chromium.launch();
  const only = process.argv[2];
  for (const theme of ['hell', 'dunkel'])
    for (const [name, width, height, act] of shots.filter(([n]) => !only || n.includes(only))) {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: 2,
        colorScheme: theme === 'hell' ? 'light' : 'dark',
      });
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready);
      await act(page);
      await page.screenshot({ path: join(out, `${name}-${theme}.png`) });
      await page.close();
    }
  await browser.close();
  close();
}
