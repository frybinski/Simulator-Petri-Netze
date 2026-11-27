import { join } from 'node:path';
import { type Browser, chromium, type Page } from 'playwright';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serve } from '../../packages/web/shoot.ts';

/**
 * Acceptance of AP4: the built application in a real browser. It is served from a local port; every
 * request the page makes is recorded.
 */
describe('the application in the browser', () => {
  let browser: Browser;
  let site: Awaited<ReturnType<typeof serve>>;
  const requests: string[] = [];

  beforeAll(async () => {
    await build({ root: join(import.meta.dirname, '../../packages/web'), logLevel: 'silent' });
    site = await serve();
    browser = await chromium.launch();
  }, 120_000);
  afterAll(async () => {
    await browser?.close();
    site?.close();
  });

  async function open(options: Parameters<Browser['newPage']>[0] = {}): Promise<Page> {
    const page = await browser.newPage(options);
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(site.url);
    await page.getByRole('group', { name: /Netzsicht/ }).waitFor();
    return page;
  }
  const step = (page: Page) => page.locator('.runbar output');
  const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: true });
  const lines = (page: Page) => page.locator('.view .sr-only li').allTextContents();
  const file = (name: string, text: string) => ({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });

  it('opens with B1, and step, back, play, pause, adding a case and firing by hand work', async () => {
    const page = await open();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    expect(await lines(page)).toContain('Stelle Auftrag eingegangen: 3 Marken');

    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toBe('1');
    expect(await lines(page)).toContain('Stelle Auftrag eingegangen: 2 Marken');
    await button(page, 'Schritt zurück').click();
    await expect.poll(() => step(page).textContent()).toBe('0 / 1');
    expect(await lines(page)).toContain('Stelle Auftrag eingegangen: 3 Marken');

    await page.getByLabel('Tempo').selectOption('8');
    await button(page, 'Lauf').click();
    await expect
      .poll(async () => Number.parseInt((await step(page).textContent()) ?? '', 10))
      .toBeGreaterThan(3);
    await button(page, 'Pause').click();
    const paused = await step(page).textContent();
    await page.waitForTimeout(400);
    expect(await step(page).textContent()).toBe(paused);

    // A case is put in: one more bundle, an arrival.
    await button(page, 'Anfang').click();
    await button(page, 'Fall einlegen').click();
    await expect.poll(() => step(page).textContent()).toBe('1');
    expect(await lines(page)).toContain('Stelle Auftrag eingegangen: 4 Marken');

    // An enabled transition fires on a click, and by the keyboard.
    await page.getByRole('button', { name: /Auftrag annehmen schalten/ }).click();
    await expect.poll(() => step(page).textContent()).toBe('2');
    await page.getByRole('button', { name: /Auftrag annehmen schalten/ }).press('Enter');
    await expect.poll(() => step(page).textContent()).toBe('3');
    expect(await lines(page)).toContain('Stelle Auftrag eingegangen: 2 Marken');
    await page.close();
  }, 60_000);

  it('loads a wfn file and a PNML file of its own, and says why a broken file is not loaded', async () => {
    const page = await open();
    const input = page.locator('input[type=file]');
    await input.setInputFiles(
      file('eigenes.wfn', 'start p_a "Anfang"\nend p_b "Ende"\nt_x "Tun" : p_a -> p_b\n'),
    );
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('eigenes');
    expect(await lines(page)).toEqual([
      'Stelle Anfang: 1 Marke',
      'Stelle Ende: 0 Marken',
      'Transition Tun: aktiviert',
    ]);

    await input.setInputFiles(
      file(
        'eigenes.pnml',
        '<pnml><net id="aus-pnml" type="http://www.pnml.org/version-2009/grammar/pnmlcoremodel"><page id="p">' +
          '<place id="p_1"><initialMarking><text>2</text></initialMarking></place><place id="p_2"/>' +
          '<transition id="t_1"><name><text>Weiter</text></name></transition>' +
          '<arc id="a" source="p_1" target="t_1"/><arc id="b" source="t_1" target="p_2"/></page></net></pnml>',
      ),
    );
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('aus-pnml');

    await input.setInputFiles(file('kaputt.wfn', 'start p_a "Anfang"\nt_x "Tun" : p_a -> p_fehlt\n'));
    await expect
      .poll(() => page.getByRole('alert').textContent())
      .toMatch(/kaputt\.wfn wurde nicht geladen:.*line 2/);
    // The net that was loaded stays.
    expect(await page.locator('.netname b').textContent()).toBe('aus-pnml');
    await page.close();
  }, 60_000);

  it('shows a change to the net as a preview and applies it only when it is confirmed', async () => {
    const page = await open();
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.getByLabel('Änderung am Netz').fill('DEL p_gibt_es_nicht');
    await button(page, 'Vorschlagen').click();
    // A change that does not apply is not taken and says why.
    await expect.poll(() => page.getByRole('alert').textContent()).toMatch(/Nicht ausgeführt:/);
    expect(await page.locator('.row.change').count()).toBe(0);

    await page
      .getByLabel('Änderung am Netz')
      .fill(
        'MOD place p_gut "Auftrag versandfertig"\nADD end p_lager "Teil im Lager"\nADD t_lager "Einlagern" : p_gut -> p_lager',
      );
    await button(page, 'Vorschlagen').click();
    await page.locator('.net .added').first().waitFor();
    expect(await page.locator('.net .place.added, .net .transition.added').count()).toBe(2);
    expect(await page.locator('.panel').textContent()).toMatch(/\+ hinzugefügt: p_lager, t_lager/);
    // The net itself is still the old one.
    expect((await lines(page)).some((line) => line.includes('Einlagern'))).toBe(false);

    await button(page, 'Bestätigen').click();
    await expect.poll(async () => (await lines(page)).some((line) => line.includes('Einlagern'))).toBe(true);
    expect(await page.locator('.net .added').count()).toBe(0);
    expect(await page.locator('.row.change').textContent()).toMatch(/bestätigt/);
    await page.close();
  }, 60_000);

  it('runs the checks off the main thread and cancels them', async () => {
    const page = await open();
    await page.getByRole('tab', { name: /Prüfungen/ }).click();
    await expect
      .poll(() => page.locator('.panel').textContent(), { timeout: 20_000 })
      .toMatch(/Das Netz ist sound/);

    // B8 is not decided within the limits and takes a while: time enough to cancel.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /B8/ }).click();
    await button(page, 'Abbrechen').click();
    await expect.poll(() => page.locator('.panel').textContent()).toMatch(/abgebrochen/);
    // The page stayed usable meanwhile.
    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toBe('1');

    // A run that has ended says why (UI-10): B5 gets stuck after one step.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /B5/ }).click();
    await button(page, 'Schritt vor').click();
    await expect
      .poll(() => page.locator('.runbar .status').textContent())
      .toBe('beendet: nichts ist aktiviert, Marken liegen noch im Netz');
    expect(await button(page, 'Schritt vor').isDisabled()).toBe(true);
    await page.close();
  }, 60_000);

  it('is usable at a width of 400 pixels and in the dark colour scheme', async () => {
    const page = await open({ viewport: { width: 400, height: 800 }, colorScheme: 'dark' });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(400);
    expect(await page.evaluate(() => getComputedStyle(document.body).colorScheme)).toBe('dark');
    for (const name of [
      'Schritt vor',
      'Schritt zurück',
      'Lauf',
      'Fall einlegen',
      'Laden',
      'Beispiele',
      'Einpassen',
    ])
      await expect.poll(() => button(page, name).isVisible(), { message: name }).toBe(true);
    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toBe('1');
    await page.getByRole('tab', { name: /Ereignisse/ }).click();
    await expect.poll(() => page.locator('.panel .row').count()).toBe(1);
    await page.close();
  }, 60_000);

  it('remembers language, colour scheme and views on this computer, and sets no cookie (NF-06, R-3)', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(site.url);
    await button(page, 'EN').click();
    await button(page, 'Switch colour scheme').click();
    const theme = await page.evaluate(() => document.documentElement.dataset.theme);
    await page.reload();
    await button(page, 'Step forward').waitFor();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme);
    expect(await page.evaluate(() => Object.keys(localStorage))).toEqual(['petri-simulator']);
    // What is stored names no net.
    expect(await page.evaluate(() => localStorage.getItem('petri-simulator'))).not.toMatch(
      /druckfertigung|p_/,
    );
    expect(await context.cookies()).toEqual([]);
    await context.close();
  }, 60_000);

  it('asks no other server for anything (R-3)', () => {
    expect(requests.length).toBeGreaterThan(5);
    for (const url of requests) expect(url.startsWith(site.url) || url.startsWith('data:'), url).toBe(true);
  });
});
