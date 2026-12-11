import '@petri/kernel-pt';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createRun, runToEnd, serializeStream } from '@petri/engine';
import { defaultScenario } from '@petri/scenario';
import { type Browser, chromium, type Page } from 'playwright';
import { build } from 'vite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { serve } from '../../packages/web/shoot.ts';
import { complaintsInterview } from '../complaints.ts';
import { PRINT_SHOP } from '../data-answers.ts';
import { loadExample, readExample, readFixture } from '../examples.ts';

/**
 * Acceptance of AP4 and of the domain view of AP6: the built application in a real browser. It is served
 * from a local port; every request the page makes is recorded.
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

  /**
   * A page with the application. It opens with the print shop, whose run counts time; most tests work on
   * B1, whose run counts steps, and choose it from the examples. `example: false` keeps what the page opens.
   */
  async function open(
    options: Parameters<Browser['newPage']>[0] = {},
    example: RegExp | false = /^B1 /,
  ): Promise<Page> {
    const page = await browser.newPage(options);
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(`${site.url}?examples=all`);
    // The page opens with the domain view (UI-02); the tests of the net view switch that on as well.
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    if (example) {
      await page.getByRole('button', { name: 'Beispiele' }).click();
      await page.getByRole('button', { name: example }).click();
      await expect.poll(() => page.locator('.netname b').textContent()).not.toBe('druckerei');
    }
    const more = page.getByRole('button', { name: 'Netzsicht einblenden' });
    if (await more.isVisible()) await more.click();
    return page;
  }
  /** A tile of the band with the outcome of the run, and its value. */
  const tile = (page: Page, name: string) => page.locator('.result .tile', { hasText: name }).first();
  const figure = (page: Page, name: string) => tile(page, name).locator('.value').textContent();
  const step = (page: Page) => page.locator('.runbar output').first();
  // A control of the page itself: the guide strip under the header repeats the names of some of them.
  const button = (page: Page, name: string | RegExp) =>
    page.getByRole('button', { name, exact: true }).and(page.locator(':not(.guide *)'));
  /** The text alternative of a view: its elements, one line each. */
  const lines = (page: Page, view = 'Netzsicht') =>
    page.locator(`section[aria-label="${view}"] .sr-only li`).allTextContents();
  const guide = (page: Page) => page.getByRole('navigation', { name: 'Weg durch das Werkzeug' });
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
    // The domain view shows the changed net, with what is new and what has changed marked (FA-105).
    expect(await page.locator('.plan .added').count()).toBe(2);
    expect(await page.locator('.plan .changed').count()).toBe(1);
    expect(await lines(page, 'Fachsicht')).toContain('Station Einlagern: frei');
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
    // The views lie on top of each other as tabs (UI-11).
    expect(await page.locator('section.view').count()).toBe(1);
    await page.getByRole('tab', { name: 'Netzsicht' }).click();
    await page.getByRole('group', { name: /Netzsicht/ }).waitFor();
    await page.getByRole('tab', { name: 'Fachsicht' }).click();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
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
    await page.goto(`${site.url}?examples=all`);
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

  it('shows the same run in both views, and a selection in one marks the element in the other (FA-96)', async () => {
    const page = await open();
    for (let i = 0; i < 4; i++) await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toBe('4');
    // Once the last bundle has been shown: what one view counts as tokens, the other shows as objects.
    await expect.poll(() => page.locator('.travel').count()).toBe(0);
    const counts = async (view: string) =>
      Object.fromEntries(
        (await lines(page, view)).map((line) => {
          const [name, shows] = line.replace(/^\S+ /, '').split(': ');
          return [name, Number.parseInt(shows, 10)];
        }),
      );
    const [tokens, objects] = [await counts('Netzsicht'), await counts('Fachsicht')];
    // The language of the example names the place after the printer as its tray.
    const places = {
      'Auftrag eingegangen': 'Auftrag eingegangen',
      'Auftrag wartet auf Druck': 'Auftrag wartet auf Druck',
      'Teil gedruckt': 'Ablage am Drucker',
      'Teil entnommen': 'Teil entnommen',
    };
    for (const [place, belt] of Object.entries(places)) expect(objects[belt], place).toBe(tokens[place]);
    // Three cases are waiting, in work or at the end: a firing that takes time holds its object meanwhile.
    const inWork = objects['Auftrag annehmen'] || 0;
    expect(
      Object.values(places).reduce(
        (sum, belt) => sum + objects[belt],
        objects['Auftrag versandfertig'] + inWork,
      ),
    ).toBe(3);

    await page
      .getByRole('button', { name: /^Ablage Ablage am Drucker/ })
      .locator('.belt')
      .click();
    await expect.poll(() => page.locator('.net .place.selected').count()).toBe(1);
    expect(
      await page.getByRole('button', { name: /^Stelle Teil gedruckt/ }).getAttribute('aria-pressed'),
    ).toBe('true');
    // And the other way round: a place selected in the net view marks its belt.
    // The click goes to the shape: the middle of circle and label together may lie between them.
    await page
      .getByRole('button', { name: /^Stelle Auftrag wartet auf Druck/ })
      .locator('.shape')
      .click();
    await expect.poll(() => page.locator('.plan .queue.selected').count()).toBe(1);
    expect(
      await page
        .getByRole('button', { name: /^Zusammenführung Auftrag wartet auf Druck/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');
    await page.close();
  }, 60_000);

  it('loads a language and a mapping for B1 and replaces an entry with the wrong idiom, with a finding', async () => {
    const page = await open();
    // The page opens B1 with the language of the example: on every footprint stands a picture of faces,
    // five stations and the exit, each with its name below.
    expect(await lines(page, 'Fachsicht')).toContain('Annahme Auftrag annehmen: frei');
    expect(await page.locator('.plan .station .name').allTextContents()).toContain('Drucker');
    expect(await page.locator('.plan .faces').count()).toBe(6);

    // A language and a mapping of one's own take its place: they name the printer and its tray only.
    const input = page.locator('input[type=file]');
    await input.setInputFiles(
      ['druckfertigung.language.json', 'druckfertigung.mapping.json'].map((name) =>
        file(name, readFixture(name)),
      ),
    );
    await expect.poll(() => lines(page, 'Fachsicht')).toContain('Station Auftrag annehmen: frei');
    expect(await lines(page, 'Fachsicht')).toContain('Drucker Drucker: frei');
    expect(await lines(page, 'Fachsicht')).toContain('Ablage Ablage am Drucker: 0 Objekte');
    // The pictures of the types are drawn: the printer in its station, the tray over its belt, the orders.
    expect(await page.locator('.plan .type-picture').count()).toBe(2);
    expect(await page.locator('.plan .object-picture').count()).toBe(3);

    // The printer is a station; an entry that makes it a tray is dropped and replaced by the generic one.
    const mapping = JSON.parse(readFixture('druckfertigung.mapping.json'));
    mapping.entries = mapping.entries.map((entry: { key: string }) =>
      entry.key === 't_druck' ? { key: 't_druck', type: 'ablage', name: 'Falsch' } : entry,
    );
    await input.setInputFiles(file('falsch.mapping.json', JSON.stringify(mapping)));
    await expect
      .poll(() => page.getByRole('alert').textContent())
      .toMatch(/Sprache und Abbildung:.*Der Eintrag 't_druck' wurde verworfen und generisch ersetzt/);
    expect(await lines(page, 'Fachsicht')).toContain('Station Drucken: frei');
    await page.getByRole('tab', { name: 'Struktur' }).click();
    expect(await page.locator('.panel .row.finding').first().textContent()).toMatch(/Fehler.*t_druck/);
    await page.close();
  }, 60_000);

  it('shows a station as occupied while start and end of its firing lie in different bundles', async () => {
    // The run of B2 with every firing split: the start in one bundle, the end in the next.
    const net = loadExample('folge.wfn');
    const whole = runToEnd(createRun(net, defaultScenario(net, 'folge.wfn')));
    const bundles = whole.bundles.flatMap((bundle, i) =>
      bundle.events.map((event, j) => ({
        ...bundle,
        seq: 2 * i + j + 1,
        time: 2 * i + j + 1,
        events: [event],
      })),
    );
    const split = serializeStream({ ...whole, bundles, end: { ...whole.end, bundles: bundles.length } });

    const page = await open();
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /B2/ }).click();
    await page.locator('input[type=file]').setInputFiles(file('folge.events.jsonl', split));
    await expect.poll(() => page.locator('.runbar .status').textContent()).toBe('geladener Ereignisstrom');
    expect(await lines(page, 'Fachsicht')).toContain('Station Prüfen: frei');

    await button(page, 'Schritt vor').click();
    await expect.poll(() => lines(page, 'Fachsicht')).toContain('Station Prüfen: 1 in Arbeit');
    expect(await lines(page, 'Fachsicht')).toContain('Eintritt Antrag liegt vor: 0 Objekte');
    await expect.poll(() => page.locator('.plan .station.working').count()).toBe(1);
    // The object rests in the station once the bundle has been shown: one object of the case flow, at rest.
    await expect.poll(() => page.locator('.plan .item:not(.travel)').count()).toBe(1);

    // What the firing produced is on its way first: the station is free, then the object has come.
    await button(page, 'Schritt vor').click();
    await expect.poll(() => lines(page, 'Fachsicht')).toContain('Station Prüfen: frei');
    await expect.poll(() => lines(page, 'Fachsicht')).toContain('Warteplatz Antrag geprüft: 1 Objekt');
    await page.close();
  }, 60_000);

  it('animates a bundle, and jumps instead with reduced motion or in a crowded net (FA-93)', async () => {
    const flying = async (page: Page) => {
      await button(page, 'Schritt vor').click();
      const seen = await page
        .locator('.plan .travel')
        .first()
        .waitFor({ state: 'attached', timeout: 350 })
        .then(
          () => true,
          () => false,
        );
      await expect.poll(() => step(page).textContent()).toBe('1');
      await expect.poll(() => page.locator('.travel').count()).toBe(0);
      return seen;
    };
    const page = await open();
    expect(await flying(page)).toBe(true);
    // The picture after the bundle is the same in every mode: only the way there differs.
    const after = await lines(page, 'Fachsicht');
    await page.close();

    const still = await open({ reducedMotion: 'reduce' });
    expect(await flying(still)).toBe(false);
    expect(await lines(still, 'Fachsicht')).toEqual(after);
    await still.close();

    // More than 200 objects: the picture jumps.
    const crowded = await open();
    const scenario = { ...JSON.parse(readExample('druckfertigung.scenario.json')), cases: 201, arrivals: [] };
    await crowded
      .locator('input[type=file]')
      .setInputFiles(file('viele.scenario.json', JSON.stringify(scenario)));
    await expect
      .poll(() => lines(crowded, 'Fachsicht'))
      .toContain('Eintritt Auftrag eingegangen: 201 Objekte, Stau');
    expect(await flying(crowded)).toBe(false);
    expect(await lines(crowded, 'Fachsicht')).toContain('Eintritt Auftrag eingegangen: 200 Objekte, Stau');
    await crowded.close();
  }, 60_000);

  it('shows states by colour and sign, a language with an emoji and faces, and the scenery of a mapping', async () => {
    const page = await open();
    // B5 gets stuck after one step: the belt that holds the object and the join that waits for ever.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /B5/ }).click();
    await button(page, 'Schritt vor').click();
    await expect.poll(() => page.locator('.plan [role="button"].stuck').count()).toBe(2);
    expect(await page.locator('.plan .badge.stuck').count()).toBe(2);
    const stuck = (await lines(page, 'Fachsicht')).filter((line) => line.includes('steckt fest'));
    expect(stuck).toHaveLength(2);
    expect(stuck.join(' ')).toMatch(/Zusammenwarten Angebote zusammenführen: steckt fest/);

    // The sorting hall: parcels as an emoji, faces on its six footprints, shelves, a walkway and a scale.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: 'Sortierhalle' }).click();
    await expect.poll(() => page.locator('.plan .furniture').count()).toBe(6);
    expect(await page.locator('.plan .zone').count()).toBe(1);
    expect(await page.locator('.plan .scale').count()).toBe(1);
    expect(await page.locator('.plan .faces').count()).toBe(6);
    expect(await page.locator('.plan .emoji').allTextContents()).toEqual(['📦']);
    // Six parcels and more on one belt: it shows the number, and that this is a jam.
    for (let i = 0; i < 6; i++) await button(page, 'Fall einlegen').click();
    await expect.poll(() => lines(page, 'Fachsicht')).toContain('Eintritt Eingangspuffer: 7 Objekte, Stau');
    expect(await page.locator('.plan .queue.crowded .badge.crowded').count()).toBe(1);
    await page.close();
  }, 60_000);

  it('opens with the print shop: stations work at the same time, each firing with a bar, and a beat is a point in time', async () => {
    const page = await open({}, false);
    expect(await page.locator('.netname b').textContent()).toBe('druckerei');
    const time = page.getByLabel('Zeit', { exact: true });
    // The desk accepts one order after the other. At time 4 both printers print and the third order is
    // accepted: the place "Drucker frei" has two tokens, "Annahme frei" one.
    for (let i = 0; i < 7; i++) await button(page, 'Schritt vor').click();
    await expect.poll(() => page.locator('.plan .bar-fill').count()).toBe(3);
    expect(await time.textContent()).toBe('Tag 1, 4:00');
    expect(await lines(page)).toContain('Stelle Drucker frei: 0 Marken');
    expect(await lines(page, 'Fachsicht')).toContain('Belegung Drucker: 0 von 2 frei');
    expect(await lines(page, 'Fachsicht')).toContain('Belegung Annahme: 0 von 1 frei');
    // The net view, open beside it, shows the same firings as upright bars in the transition.
    expect(await page.locator('.net .bar-fill.up').count()).toBe(3);
    // A step is one bundle: the desk has finished at time 6, the two printers go on.
    await button(page, 'Schritt vor').click();
    await expect.poll(() => time.textContent()).toBe('Tag 1, 6:00');
    await expect.poll(() => page.locator('.plan .bar-fill').count()).toBe(2);
    expect(await step(page).textContent()).toBe('8');
    // While the run plays the time goes on, and a beat is a whole point in time: the run stands after
    // the last bundle of one, never between two bundles of the same time.
    await button(page, 'Lauf').click();
    // (The clock runs on towards the next beat meanwhile, so the step is what says where the run stands.)
    await expect
      .poll(async () => Number.parseInt((await step(page).textContent()) ?? '', 10), { timeout: 20_000 })
      .toBeGreaterThanOrEqual(11);
    await button(page, 'Pause').click();
    // The run is reckoned to its end when it plays (H183): the step is shown as one of all, "12 / 77".
    expect([12, 17, 20, 23]).toContain(Number.parseInt((await step(page).textContent()) ?? '', 10));
    // A net and a scenario without delays count steps: no time is shown.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /B2/ }).click();
    await expect.poll(() => time.count()).toBe(0);
    await page.close();
  }, 60_000);

  it('offers the print shop with data alone, unless the address asks for all examples (H176)', async () => {
    const page = await browser.newPage();
    await page.goto(site.url);
    // The bare address opens the start page, no longer the print shop (H144 before H176).
    await page.getByRole('heading', { level: 1 }).waitFor();
    expect(await page.locator('.netname').count()).toBe(0);
    await button(page, 'Druckerei mit Daten').click();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    expect(await page.locator('.netname b').textContent()).toBe('druckerei-daten');
    // Chosen from the menu, it is loaded anew.
    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toMatch(/^1/);
    await button(page, 'Beispiele').click();
    expect(await page.locator('#examples button').allTextContents()).toEqual([
      'J3 Druckerei mit Daten (JSON-Netz)',
    ]);
    await page.locator('#examples button').click();
    await expect.poll(() => step(page).textContent()).toMatch(/^0/);
    await page.close();
  }, 60_000);

  it('starts the interview on B1 from the interview page, not from the menu of the simulation (H149)', async () => {
    const page = await browser.newPage();
    await page.goto(site.url);
    // The bare address has no net now (H176): open the print shop with data from the start page first.
    await button(page, 'Druckerei mit Daten').click();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
    await page.getByRole('button', { name: 'Beispiel: Ist-Prozess der Druckerei' }).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    // B1 has no resources and no durations: they are asked, not shown as known from the net.
    await page.getByRole('tab', { name: /Ist-Prozess/ }).click();
    await page.getByRole('group', { name: 'Schritt Drucker' }).getByLabel('Name').waitFor();
    expect(await page.getByText(/^Im Netz:/).count()).toBe(0);
    // Once B1 is open, the page does not offer it again.
    expect(await page.getByRole('button', { name: 'Beispiel: Ist-Prozess der Druckerei' }).count()).toBe(0);
    await page.close();
  }, 60_000);

  it('offers a basic mode for a user of the domain view, and remembers it (NF-06)', async () => {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(`${site.url}?examples=all`);
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    const expert = page.getByRole('button', { name: /^Expertenansicht/ });
    const shown = () => page.locator('section.view').evaluateAll((all) => all.map((view) => view.ariaLabel));
    // The page opens with everything: the net view on request, the seed, the tabs below.
    expect(await expert.getAttribute('aria-pressed')).toBe('true');
    await button(page, 'Netzsicht einblenden').click();
    expect(await shown()).toEqual(['Fachsicht', 'Netzsicht']);
    expect(await page.locator('.runbar').getByLabel('Startwert').count()).toBe(1);
    expect(await page.locator('.drawer').count()).toBe(1);

    // Basic: the domain view alone, the run, and the assumptions with the outcome of the run.
    await expert.click();
    expect(await expert.getAttribute('aria-pressed')).toBe('false');
    expect(await shown()).toEqual(['Fachsicht']);
    expect(await button(page, 'Netzsicht einblenden').count()).toBe(0);
    expect(await page.locator('.runbar').getByLabel('Startwert').count()).toBe(0);
    expect(await page.locator('.drawer').count()).toBe(0);
    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toMatch(/^1/);
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    await column.getByLabel('Anzahl Drucker').fill('3');
    // The outcome stands above the views once the run is at its end (H163, H168): the button is in the run bar.
    expect(await page.locator('.result').count()).toBe(0);
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Zeit bis zum Ende')).toBe('2 Tage 1 h');
    // A net without a domain view still shows as a net. An element of a JSON net shows what happened
    // at it and no data; the expert mode shows them.
    await button(page, 'Beispiele').click();
    await button(page, /^J2 Teil einer Marke entfernen/).click();
    await expect.poll(shown).toEqual(['Netzsicht']);
    await page.locator('.net [role=button]').first().click();
    const parts = () => page.getByRole('complementary', { name: 'Das gewählte Element' }).locator('summary');
    await expect.poll(() => parts().allTextContents()).toEqual(['Im Lauf']);
    await expert.click();
    await expect.poll(() => parts().allTextContents()).toEqual(['Im Lauf', 'Daten']);
    await expert.click();
    await button(page, 'Beispiele').click();
    await button(page, 'Druckerei mit zwei Druckern').click();
    await expect.poll(shown).toEqual(['Fachsicht']);

    // Remembered on this computer.
    await page.reload();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    expect(await expert.getAttribute('aria-pressed')).toBe('false');
    expect(await shown()).toEqual(['Fachsicht']);
    // Back in the expert mode the views that were chosen before are there again.
    await expert.click();
    expect(await shown()).toEqual(['Fachsicht', 'Netzsicht']);
    expect(await page.locator('.drawer').count()).toBe(1);
    await context.close();
  }, 90_000);

  it('shows the net view and says why, if a net has no domain view (UI-02, UI-10)', async () => {
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(
        file('zwei-enden.wfn', 'start p_a "A"\nend p_b "B"\nend p_c "C"\nt_x "Teilen" : p_a -> p_b, p_c\n'),
      );
    await expect
      .poll(() => page.getByRole('alert').textContent())
      .toMatch(/Dieses Netz hat keine Fachsicht:/);
    expect(await page.locator('section.view').count()).toBe(1);
    expect(await lines(page)).toContain('Stelle A: 1 Marke');
    await page.close();
  }, 60_000);

  it('opens every example in both views and runs it without an error on the page', async () => {
    const page = await open();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.getByLabel('Tempo').selectOption('8');
    const titles = await page.locator('#examples button').allTextContents();
    expect(titles).toHaveLength(15);
    for (const title of titles) {
      // A JSON net has documents as cases, which come with its scenario; the two small ones end after
      // one firing, and one of them is no workflow net and has the net view alone.
      const json = title.includes('JSON-Netz');
      const before = await page.locator('.netname b').textContent();
      await button(page, 'Beispiele').click();
      await page.getByRole('button', { name: title, exact: true }).click();
      // The first JSON net waits for Jsonnet: the net is there when its name is.
      // B1 is open already, and the proposal from the interview comes with the same net.
      if (title !== titles[0] && !title.includes('Interview'))
        await expect
          .poll(() => page.locator('.netname b').textContent(), { message: title })
          .not.toBe(before);
      // Every example of the menu has a domain view (acceptance of AP6: B1 to B7 without further input).
      if (!json) await expect.poll(() => page.locator('section.view').count(), { message: title }).toBe(2);
      if (!json) await button(page, 'Fall einlegen').click();
      else expect(await button(page, 'Fall einlegen').count(), title).toBe(0);
      await button(page, 'Lauf').click();
      await expect
        .poll(async () => Number.parseInt((await step(page).textContent()) ?? '', 10), { message: title })
        .toBeGreaterThan(json ? 0 : 2);
      await button(page, 'Anfang').click();
    }
    expect(errors).toEqual([]);
    await page.close();
  }, 120_000);

  it('runs a JSON net: its data in the column, firing under a chosen binding, a changed definition (order B)', async () => {
    const page = await open({}, /^J1 /);
    expect(await page.locator('.netname b').textContent()).toBe('lieferung');
    // The text of the net view counts the tokens of a place: the children of its array.
    expect(await lines(page)).toContain('Stelle Lager: 3 Marken');
    // A place of the net view shows its tokens in the column, and what the net says about it.
    await page.locator('.net [role=button][aria-label^="Stelle Lager"]').click();
    await expect
      .poll(() => page.locator('.data pre[data-index]').allTextContents())
      .toEqual(['"PC Mouse"', '"PC Mouse"', '"USB Cable"']);
    const text = page.locator('.side textarea');
    expect(JSON.parse(await text.inputValue()).places[0].marking).toHaveLength(3);
    // A transition of a JSON net is selected by a click, enabled as it is: it fires under a binding of
    // the column. There are its inscription, the filter tuples of its arcs and the three bindings of
    // the source. By keyboard: the picture of a transition that can fire moves.
    await page.locator('.net [role=button][aria-label^="Transition Lieferung vorbereiten"]').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('.side h2').textContent()).toContain('Lieferung vorbereiten');
    expect(await step(page).textContent()).toBe('0');
    const written = JSON.parse(await text.inputValue());
    expect(written.transitions[0].guard).toContain('orderItemIn.qty >= 1');
    expect(written.arcs).toHaveLength(4);
    expect(await page.locator('.bindings li').count()).toBe(3);
    // Firing under the second binding takes a mouse from the storage, not the cable the first would take.
    await button(page, 'Unter Belegung 2 schalten').click();
    await expect.poll(() => step(page).textContent()).toBe('1');
    expect(await lines(page)).toContain('Stelle Lager: 2 Marken');
    await expect.poll(() => page.locator('.bindings li').count()).toBe(1);
    // The list of events names the binding and the values that were removed and inserted.
    await page.getByRole('tab', { name: /Ereignisse/ }).click();
    expect(await page.locator('.panel .row .moved').first().textContent()).toBe('s1 ~, s2 −1 → s1 ~, s3 ~');
    const detail = await page.locator('.values pre').first().textContent();
    expect(detail).toContain('packageItem = "PC Mouse"');
    expect(detail).toContain('− s2 /0 "PC Mouse"');
    expect(detail).toContain('+ s3 /0/package [-] "PC Mouse"');
    // A changed definition is applied as a change to the net, and the run starts anew: under a guard that
    // asks for nine pieces, no binding is left. The change stands in the list of change sets.
    const apply = button(page, 'Übernehmen');
    expect(await apply.isDisabled()).toBe(true);
    await text.fill((await text.inputValue()).replace('orderItemIn.qty >= 1', 'orderItemIn.qty >= 9'));
    await apply.click();
    await expect.poll(() => step(page).textContent()).toBe('0');
    await expect.poll(() => page.locator('.bindings li').count()).toBe(0);
    expect(await text.inputValue()).toContain('orderItemIn.qty >= 9');
    expect(await lines(page)).toContain('Stelle Lager: 3 Marken');
    // A text that the format does not take changes nothing and names the reason.
    await text.fill((await text.inputValue()).replace('"guard"', '"wächter"'));
    await apply.click();
    await expect.poll(() => page.locator('.message').textContent()).toContain('change: ');
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    expect(await page.locator('.row.change').count()).toBe(1);
    // Chosen in the net view, the column shows the data and keeps the run folded. The same element
    // clicked in the domain view stays selected and is seen from there: the run, and no data.
    expect(
      await page.locator('.side details').evaluateAll((parts) => parts.map((p) => p.hasAttribute('open'))),
    ).toEqual([false, true]);
    await page.locator('.plan [role=button][aria-label^="Station Lieferung vorbereiten"]').focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('.side .data').count()).toBe(0);
    expect(await page.locator('.side .figures dt').allTextContents()).toEqual(['Schaltungen']);
    await button(page, 'Auswahl aufheben').click();
    // The print shop with data counts time and plays; the delay of printing comes from the order.
    await button(page, 'Beispiele').click();
    await page.getByRole('button', { name: /^J3 / }).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    await expect.poll(() => page.locator('section.view').count()).toBe(2);
    await button(page, 'Lauf').click();
    const time = page.getByLabel('Zeit', { exact: true });
    await expect
      .poll(async () => await time.textContent(), { timeout: 20_000 })
      .toMatch(/^Tag 1, (?:[4-9]|\d\d):\d\d$|^Tag [2-9]/);
    await button(page, 'Pause').click();
    expect(await page.locator('.plan .bar-fill').count()).toBeGreaterThan(0);
    await page.close();
  }, 90_000);

  it('shows beside the views what happened at the selected element in the run', async () => {
    const page = await open({}, false);
    await page.getByLabel('Tempo').selectOption('8');
    await button(page, 'Lauf').click();
    await expect
      .poll(() => page.locator('.runbar .status').textContent(), { timeout: 30_000 })
      .toContain('beendet');
    // Nothing is selected: no column. A picture of the domain view selects its element.
    expect(await page.locator('.side').count()).toBe(0);
    await page.locator('.plan [role=button][aria-label^="Drucker Drucken"]').click();
    const column = page.getByRole('complementary', { name: 'Das gewählte Element' });
    await expect.poll(() => column.locator('h2').textContent()).toBe('Transition Drucken');
    expect(await column.locator('dd').allTextContents()).toEqual(['11', '3 Tage 16 h', '1,6', '2', '8 h']);
    expect(await column.locator('.row').count()).toBe(11);
    // A firing of the list leads to the state after it; the figures then look back from there.
    await column.locator('.row').nth(2).click();
    await expect.poll(() => step(page).textContent()).toBe('16 / 79');
    await expect.poll(() => column.locator('dd').first().textContent()).toBe('3');
    // A place of the net view: the tokens it held. Closing the column clears the selection.
    await page.locator('.net [role=button][aria-label*="Drucker frei"]').click();
    await expect.poll(() => column.locator('h2').textContent()).toBe('Stelle Drucker frei');
    expect(await column.locator('dt').allTextContents()).toEqual([
      'Marken jetzt',
      'Höchststand',
      'Im Mittel über die Zeit',
    ]);
    await button(page, 'Auswahl aufheben').click();
    await expect.poll(() => page.locator('.side').count()).toBe(0);
    await page.close();
  }, 90_000);

  it('lets a user of the domain view set what the run assumes, without a look at the net', async () => {
    const page = await open({}, false);
    const printers = () =>
      lines(page, 'Fachsicht').then((all) => all.find((line) => / Drucker: \d+ von/.test(line)));
    expect(await printers()).toContain('2 von 2 frei');
    // The button of the header lists the assumptions in the column; a number typed there applies at once.
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    expect(await column.locator('.setting').count()).toBe(15);
    await column.getByLabel('Anzahl Drucker').fill('3');
    await expect.poll(printers).toContain('3 von 3 frei');
    expect(await page.locator('.plan .slot').count()).toBe(7);
    // The run began anew with it and uses all three; the scenario says the number, the net is as it was.
    await page.getByLabel('Tempo').selectOption('8');
    await button(page, 'Lauf').click();
    await expect
      .poll(() => page.locator('.runbar .status').textContent(), { timeout: 30_000 })
      .toContain('beendet');
    await page.locator('.plan [role=button][aria-label^="Drucker Drucken"]').focus();
    await page.keyboard.press('Enter');
    const chosen = page.getByRole('complementary', { name: 'Das gewählte Element' });
    expect(await chosen.locator('dd').nth(3).textContent()).toBe('3');
    // At the station its own assumptions stand; half a number changes nothing, the way back takes it back.
    expect(await chosen.locator('.setting label').allTextContents()).toEqual([
      'Anzahl Drucker',
      'Dauer Drucken (h)',
    ]);
    await chosen.getByLabel('Dauer Drucken').fill('');
    expect(await step(page).textContent()).not.toBe('0');
    await chosen.getByLabel('Dauer Drucken').fill('2');
    await expect.poll(() => step(page).textContent()).toBe('0');
    await button(page, 'Zurück auf den Ausgangswert (2)').click();
    await expect.poll(printers).toContain('2 von 2 frei');
    expect(await chosen.locator('.setting.changed label').allTextContents()).toEqual(['Dauer Drucken (h)']);
    // Chosen in the net view, the element shows no assumptions. Closed, the list is there again.
    await page.locator('.net [role=button][aria-label*="Drucker frei"]').click();
    await expect.poll(() => chosen.locator('h2').textContent()).toBe('Stelle Drucker frei');
    expect(await chosen.locator('.setting').count()).toBe(0);
    await button(page, 'Auswahl aufheben').click();
    await expect.poll(() => column.locator('.setting').count()).toBe(15);
    await button(page, 'Annahmen schließen').click();
    await expect.poll(() => page.locator('.side').count()).toBe(0);
    await page.close();
  }, 90_000);

  it('lets a user say how many cases arrive per period, for how long, and whether at random', async () => {
    const page = await open({}, false);
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    const times = () =>
      column.locator('.setting', { hasText: 'Ankünfte je Zeitraum' }).locator('.origin').textContent();
    // What the scenario of the print shop says: two more orders, both at 6:00 of the first day.
    expect(await times()).toBe('2 im Lauf, zur Zeit Tag 1, 6:00; Tag 1, 6:00');
    // The rest of the test reads the bare numbers.
    const bare = () => column.getByLabel('Zeiteinheit').selectOption('');
    await bare();
    await expect.poll(times).toBe('2 im Lauf, zur Zeit 6, 6');
    // Six per period of 24 units of time arrive at even distances.
    await column.getByLabel('Ankünfte je Zeitraum').fill('6');
    await column.getByLabel('Länge des Zeitraums').fill('24');
    await expect.poll(times).toBe('6 im Lauf, zur Zeit 4, 8, 12, 16, 20, 24');
    // For two periods the rate stays: twelve arrive until time 48.
    await column.getByLabel('Zeiträume').fill('2');
    await expect.poll(times).toBe('12 im Lauf, zur Zeit 4, 8, 12, 16, 20, 24, 28, 32, 36, 40, 44, 48');
    expect(await column.getByLabel('Ankünfte je Zeitraum').inputValue()).toBe('6');
    await column.getByLabel('Zeiträume').fill('1');
    await expect.poll(times).toBe('6 im Lauf, zur Zeit 4, 8, 12, 16, 20, 24');
    // At random the last one still arrives at 24; another seed draws other times.
    await column.getByLabel('zufällig verteilt').check();
    await expect.poll(times).not.toBe('6 im Lauf, zur Zeit 4, 8, 12, 16, 20, 24');
    const drawn = await times();
    expect(drawn).toMatch(/^6 im Lauf, zur Zeit (\d+, ){5}24$/);
    await page.getByLabel('Startwert').fill('7');
    await expect.poll(times).not.toBe(drawn);
    expect(await times()).toMatch(/^6 im Lauf, zur Zeit (\d+, ){5}24$/);
    expect(await column.getByLabel('zufällig verteilt').isChecked()).toBe(true);
    // The run takes them: four orders at the start and six that arrive leave the process.
    await page.getByLabel('Tempo').selectOption('8');
    await button(page, 'Lauf').click();
    await expect
      .poll(() => page.locator('.runbar .status').textContent(), { timeout: 60_000 })
      .toContain('beendet');
    expect((await lines(page, 'Fachsicht')).join('\n')).toContain(': 10 haben den Ablauf verlassen');
    // No arrival: nothing is left to spread.
    await column.getByLabel('Ankünfte je Zeitraum').fill('0');
    await expect.poll(() => column.getByLabel('Länge des Zeitraums').count()).toBe(0);

    // The orders of a JSON net are documents: more of them are copies of those of the net. Three a
    // period for two periods of 24, at random: six orders arrive, ten leave.
    await button(page, 'Beispiele').click();
    await button(page, /^J3 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    await bare();
    await expect.poll(times).toBe('2 im Lauf, zur Zeit 6, 6');
    expect(await column.getByLabel('Fälle zu Beginn').inputValue()).toBe('4');
    await column.getByLabel('Länge des Zeitraums').fill('24');
    await column.getByLabel('Ankünfte je Zeitraum').fill('3');
    await column.getByLabel('Zeiträume').fill('2');
    await column.getByLabel('zufällig verteilt').check();
    await expect.poll(times).toMatch(/^6 im Lauf, zur Zeit (\d+, ){5}48$/);
    // The outcome of the run follows at its end, above the views.
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Fertige Fälle'), { timeout: 15_000 }).toBe('10 von 10');
    await page.close();
  }, 120_000);

  it('shows day and night in the hall of the print shop with data, and sunrise and sunset as assumptions', async () => {
    const page = await open({}, /^J3 /);
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    expect(await column.getByLabel('Sonnenaufgang').inputValue()).toBe('6');
    expect(await column.getByLabel('Sonnenuntergang').inputValue()).toBe('20');
    expect(await column.getByLabel('Anzahl Sonne').count()).toBe(0);
    // At time 0 it is night; after the sunrise at 6 it is day; after the sunset at 20 night again.
    expect(await page.locator('.plan.night .sky.night').count()).toBeGreaterThan(0);
    for (let i = 0; i < 8; i++) await button(page, 'Schritt vor').click();
    await expect.poll(() => page.locator('.plan.night').count()).toBe(0);
    expect(await page.locator('.plan .sky.day').count()).toBeGreaterThan(0);
    for (let i = 0; i < 27; i++) await button(page, 'Schritt vor').click();
    await expect.poll(() => page.locator('.plan.night').count()).toBe(1);
    await page.close();
    // Thirty-five steps by hand: close to the default limit of five seconds, and over it on a busy machine.
  }, 30_000);

  it('shows the timeline of the run with the sun: where it jams, shut spans, the bottleneck, and a range that steps (H182)', async () => {
    const page = await open({}, /^J3 /);
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    const line = page.locator('.lastline');
    expect(await line.textContent()).toBe('Der Lauf hat noch nicht begonnen.');
    expect(await line.getAttribute('aria-live')).toBe('off');
    await button(page, 'Schritt vor').click();
    await expect.poll(() => line.textContent()).toMatch(/^Tag 1, \d+:\d\d: \S/);
    await button(page, 'Bis zum Ende rechnen').click();
    const timeline = page.locator('section.timeline');
    // A window of 720 px is not tall: the timeline is folded there until it is opened.
    expect(await timeline.getByRole('button', { name: 'Zeitleiste' }).getAttribute('aria-expanded')).toBe(
      'false',
    );
    await timeline.getByRole('button', { name: 'Zeitleiste' }).click();
    await timeline.locator('.tl-sentence').waitFor({ timeout: 15_000 });
    expect(await timeline.locator('.tl-sentence').textContent()).toMatch(
      /^Am längsten warten Objekte an der Stelle/,
    );
    // The row of the place before printing has a shut span, with a hatch class and a text in its title.
    // The rows lie folded behind the sentence until someone asks for them.
    const queue = timeline.locator('.tl-row', { hasText: 'Auftrag wartet auf Druck' });
    expect(await queue.isVisible()).toBe(false);
    await timeline.locator('.tl-jams-head').click();
    await queue.waitFor();
    expect(await queue.locator('.tl-cell.shut').count()).toBeGreaterThan(0);
    expect(await queue.locator('.tl-cell.shut').first().getAttribute('title')).toContain('geschlossen');
    // The resource is the bottleneck here: the chip is at the place before printing.
    expect(await timeline.locator('.tl-chip').allTextContents()).toEqual(['Engpass']);
    expect(await queue.locator('.tl-chip').count()).toBe(1);
    // The sun is a row of its own, and says when it is empty.
    expect(
      await timeline.locator('.tl-row', { hasText: 'Sonne' }).locator('.tl-cell.unfilled').count(),
    ).toBeGreaterThan(0);
    // The keys of the range step like the buttons: Home is the beginning, an arrow one step on.
    const range = page.getByLabel('Zeit im Lauf');
    await range.focus();
    await range.press('Home');
    await expect.poll(() => step(page).textContent()).toBe('0 / 77');
    await range.press('ArrowRight');
    await expect.poll(() => step(page).textContent()).toBe('1 / 77');
    await range.press('End');
    await expect.poll(() => step(page).textContent()).toBe('77');
    // Folded away and open again, with the state announced.
    const head = timeline.getByRole('button', { name: 'Zeitleiste' });
    await head.click();
    expect(await head.getAttribute('aria-expanded')).toBe('false');
    expect(await timeline.locator('.timeline-body').isHidden()).toBe(true);
    await head.click();
    await page.close();
  }, 60_000);

  it('shows a shut place and a resting station in the hall, and the bar of resting work does not advance (H182)', async () => {
    const page = await open({}, /^J3 /);
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    const scenario = JSON.parse(readExample('druckerei-daten.scenario.json'));
    for (const provider of scenario.providers) provider.rests = true;
    await page
      .locator('input[type=file]')
      .setInputFiles(file('druckerei-daten.scenario.json', JSON.stringify(scenario)));
    await button(page, 'Bis zum Ende rechnen').click();
    await page.getByRole('button', { name: 'Zeitleiste' }).click();
    await page.locator('.tl-sentence').waitFor({ timeout: 15_000 });
    const range = page.getByLabel('Zeit im Lauf');
    await range.focus();
    await range.press('Home');
    // The place before printing is shut at night: sign and word.
    for (let i = 0; i < 80 && (await page.locator('.plan .badge.shut').count()) === 0; i++)
      await range.press('ArrowRight');
    expect(await page.locator('.plan .badge.shut title').first().textContent()).toBe('geschlossen');
    expect(await lines(page, 'Fachsicht')).toContainEqual(expect.stringMatching(/, geschlossen$/));
    // Printing begun in the evening rests at night: the state "ruht", and the bar stands while it does.
    for (let i = 0; i < 80 && (await page.locator('.plan .station.resting').count()) === 0; i++)
      await range.press('ArrowRight');
    const resting = page.locator('.plan .station.resting');
    expect(await resting.count()).toBe(1);
    expect(await lines(page, 'Fachsicht')).toContainEqual(expect.stringMatching(/Drucken: ruht$/));
    const bar = () => resting.locator('.bar-fill').first().getAttribute('style');
    const before = await bar();
    expect(before).toMatch(/--from: ([\d.]+); --to: \1;/);
    await range.press('ArrowRight');
    if ((await resting.count()) === 1) expect(await bar()).toBe(before);
    await page.close();
  }, 60_000);

  it('shows times with the unit of the scenario, as day and clock, and the bare numbers without one (H164)', async () => {
    const page = await open({}, /^J3 /);
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    const time = page.getByLabel('Zeit', { exact: true });
    expect(await time.textContent()).toBe('Tag 1, 0:00');
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    expect(await column.getByLabel('Zeiteinheit').inputValue()).toBe('hours');
    // Sunrise and sunset stay numbers in the unit, with the clock under the field.
    const clock = (name: string) =>
      column.locator('.setting', { hasText: name }).locator('.origin').textContent();
    expect(await clock('Sonnenaufgang')).toBe('6:00');
    expect(await clock('Sonnenuntergang')).toBe('20:00');
    expect(await column.getByLabel('Dauer Drucken (h)').count()).toBe(1);
    await button(page, 'Bis zum Ende rechnen').click();
    await expect
      .poll(() => figure(page, 'Zeit bis zum Ende'), { timeout: 15_000 })
      .toMatch(/^(\d+ Tage?)?( ?\d+(,\d)? h)?$/);
    expect(await figure(page, 'Fertige Fälle je Stunde')).toMatch(/^\d/);
    expect(await time.textContent()).toMatch(/^Tag \d+, \d+:\d\d$/);
    // Without a unit the numbers are what they were.
    await column.getByLabel('Zeiteinheit').selectOption('');
    await expect.poll(() => time.textContent()).toBe('0');
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Zeit bis zum Ende'), { timeout: 15_000 }).toMatch(/^\d+$/);
    expect(await figure(page, 'Fertige Fälle je Zeiteinheit')).toMatch(/^\d/);
    expect(await column.getByLabel('Dauer Drucken').count()).toBe(1);
    expect(await column.locator('.setting', { hasText: 'Sonnenaufgang' }).locator('.origin').count()).toBe(0);
    await page.close();
  }, 90_000);

  it('shows the energy of the print shop with data in kWh, and the change when the sunset moved', async () => {
    const page = await open({}, /^J3 /);
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    const finish = () => button(page, 'Bis zum Ende rechnen').click();
    // No band before the end, and the column of assumptions has no outcome.
    expect(await page.locator('.result').count()).toBe(0);
    await finish();
    await expect.poll(() => figure(page, 'Energie'), { timeout: 15_000 }).toBe('12,5 kWh');
    expect(await figure(page, 'davon Netzstrom')).toBe('0,8 kWh');
    expect(await column.locator('.figures').count()).toBe(0);
    // A first run has nothing to compare with.
    expect(await page.locator('.result .chip').count()).toBe(0);
    expect(await page.locator('.result table').count()).toBe(0);
    await column.getByLabel('Sonnenuntergang').fill('23');
    expect(await page.locator('.result').count()).toBe(0);
    await finish();
    // Later sunset, more grid power: worse, with the value of the run before.
    const grid = tile(page, 'davon Netzstrom');
    await expect.poll(() => grid.locator('.value').textContent()).toBe('1,8 kWh');
    expect(await grid.locator('.chip').textContent()).toBe('↑1,0 kWh schlechter');
    expect(await grid.locator('.chip.worse').count()).toBe(1);
    expect(await grid.locator('.was').textContent()).toBe('Vergleich: 0,8 kWh');
    // The same energy: no chip.
    expect(await tile(page, 'Energie').locator('.chip').count()).toBe(0);
    const rows = page.locator('.result table tbody tr');
    expect(await rows.allInnerTexts()).toEqual([
      expect.stringMatching(/^Lauf 1\s/),
      expect.stringMatching(/^Sonnenuntergang 23\s+dieser Lauf\s/),
    ]);
    // A third run is compared with the one before it; the first one is chosen instead.
    await column.getByLabel('Sonnenuntergang').fill('21');
    await finish();
    await expect.poll(() => rows.count()).toBe(3);
    await expect.poll(() => grid.locator('.was').textContent()).toBe('Vergleich: 1,8 kWh');
    await page.getByRole('radio', { name: 'Vergleich: Lauf 1' }).check();
    await expect.poll(() => grid.locator('.was').textContent()).toBe('Vergleich: 0,8 kWh');
    // Folded away, and remembered for the next visit.
    await button(page, 'Ergebnis zuklappen').click();
    expect(await page.locator('.result .tile').first().isVisible()).toBe(false);
    await page.reload();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => page.locator('.result').count()).toBe(1);
    expect(await page.locator('.result .tile').first().isVisible()).toBe(false);
    expect(await button(page, 'Ergebnis aufklappen').getAttribute('aria-expanded')).toBe('false');
    await page.close();
  }, 60_000);

  it('goes to the end of the run by a button of the run bar, and says the outcome above the views', async () => {
    const page = await open({}, false);
    const finish = button(page, 'Bis zum Ende rechnen');
    // Not ahead of the run (H163): at its beginning no outcome; at the end the button is of no use.
    expect(await step(page).textContent()).toBe('0');
    expect(await page.locator('.result').count()).toBe(0);
    await finish.click();
    await expect.poll(() => step(page).textContent()).not.toBe('0');
    expect(await figure(page, 'Zeit bis zum Ende')).toBe('2 Tage 7 h');
    expect(await figure(page, 'Durchlaufzeit im Mittel')).toBe('1 Tag 11,2 h');
    expect(await finish.isDisabled()).toBe(true);
    // A third printer: the figures that changed say how, and what they were with two.
    await button(page, 'Annahmen des Laufs zeigen').click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    await column.getByLabel('Anzahl Drucker').fill('3');
    expect(await page.locator('.result').count()).toBe(0);
    expect(await finish.isDisabled()).toBe(false);
    await finish.click();
    await expect.poll(() => figure(page, 'Zeit bis zum Ende')).toBe('2 Tage 1 h');
    const time = tile(page, 'Zeit bis zum Ende');
    expect(await time.locator('.chip').textContent()).toBe('↓6 h besser');
    expect(await time.locator('.was').textContent()).toBe('Vergleich: 2 Tage 7 h');
    expect(await tile(page, 'Auslastung Drucker').locator('.chip').textContent()).toMatch(
      /^↓20\s%\sniedriger$/,
    );
    // The same scenario finished again replaces its entry.
    await button(page, 'Anfang').click();
    await finish.click();
    await expect.poll(() => step(page).textContent()).not.toBe('0');
    expect(await page.locator('.result table tbody tr').count()).toBe(2);
    await page.close();
  });

  it('proposes what an interview adds to a simple net, and applies it when it is confirmed', async () => {
    const page = await open({}, /Vorschlag aus dem Interview/);
    // The simple net is loaded; what the interview says stands in the column, and the views show the
    // net it would give, with a field per resource.
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    expect(await proposal.locator('.setting').count()).toBe(11);
    expect(await proposal.locator('input').count()).toBe(0);
    expect(await page.locator('.plan .slot').count()).toBe(6);
    expect(await lines(page)).not.toContain('Stelle Drucker: 2 Marken');
    // Confirmed as a whole: the net has its resources, the mapping still fits, and the assumptions
    // can be set, each with its source.
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    await expect.poll(() => column.locator('.setting').count()).toBe(15);
    expect(await column.locator('.tag').allTextContents()).toEqual(['geschätzt', 'geschätzt', 'geschätzt']);
    expect(await column.locator('.origin q').first().textContent()).toContain('vier Aufträge');
    expect(await page.getByRole('alert').count()).toBe(0);
    await expect.poll(() => lines(page)).toContain('Stelle Drucker: 2 Marken');
    // The cases go back to what the interview said.
    await column.getByLabel('Fälle zu Beginn').fill('9');
    await button(page, 'Zurück auf den Ausgangswert (4)').click();
    await expect.poll(() => column.getByLabel('Fälle zu Beginn').inputValue()).toBe('4');
    // The run counts time now, and the six orders get through.
    await page.getByLabel('Tempo').selectOption('8');
    await button(page, 'Lauf').click();
    await expect
      .poll(() => page.locator('.runbar .status').textContent(), { timeout: 30_000 })
      .toContain('beendet');
    expect(await lines(page, 'Fachsicht')).toContain(
      'Versand Auftrag versandfertig: 6 haben den Ablauf verlassen',
    );
    await page.close();
  }, 90_000);

  it('asks the questions of the interview beside the net, keeps the answers, and proposes what they say', async () => {
    const page = await open();
    await button(page, 'Interview zum Netz öffnen').click();
    await page.getByRole('tab', { name: /Ist-Prozess/ }).click();
    // The element of a group is marked in the net view while one of its fields has the focus.
    const printing = page.getByRole('group', { name: /Schritt Drucker/ });
    await printing.getByLabel('Name').fill('Drucker');
    await expect
      .poll(() => page.locator('.iv-net .net .transition.selected').getAttribute('aria-label'))
      .toMatch(/Transition Drucken/);
    await printing.getByLabel('Anzahl').fill('2');
    await printing.getByLabel('Dauer in Zeiteinheiten').fill('8');
    await printing.getByLabel('geschätzt').check();
    const picking = page.getByRole('group', { name: /Schritt Teil entnehmen/ });
    await picking.getByLabel('Dauer in Zeiteinheiten').fill('3');
    // The field for the words is folded: a quiet button asks for it and puts the focus in it.
    expect(await picking.getByLabel('Wie lange dauert der Schritt?: Wortlaut').count()).toBe(0);
    await picking.getByRole('button', { name: 'Wie lange dauert der Schritt?: + Wortlaut dazu' }).click();
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label')))
      .toBe('Wie lange dauert der Schritt?: Wortlaut');
    await picking.getByLabel('Wie lange dauert der Schritt?: Wortlaut').fill('drei Stunden');
    await page.getByLabel('Wie viele Fälle sind zu Beginn im Prozess?', { exact: true }).fill('5');
    await page.getByRole('tab', { name: /Gewünschte Simulation/ }).click();
    await page.getByLabel('Ankünfte je Zeitraum').fill('3');
    await page.getByLabel(/Länge des Zeitraums/).fill('6');
    // An influence from outside, and the power of the printing step (CP1).
    await page.getByRole('tab', { name: /Kontext/ }).click();
    await page
      .getByRole('group', { name: /Wirkt etwas von außen/ })
      .getByRole('button', { name: 'Ja' })
      .click();
    const sun = page.getByRole('group', { name: 'Was, und wann?' });
    await sun.getByLabel('Name').fill('Sonne');
    await sun.getByLabel(/^von/).fill('6');
    await sun.getByLabel(/^bis/).fill('20');
    await sun.getByLabel(/^Periode/).fill('24');
    await sun.getByLabel('Drucker').check();
    await page.getByRole('tab', { name: /Gewünschte Simulation/ }).click();
    await page
      .getByRole('group', { name: /Braucht eine gewählte Kennzahl/ })
      .getByRole('button', { name: 'Ja' })
      .click();
    await page
      .getByRole('group', { name: /Schritt Drucker/ })
      .getByLabel('Welche Leistung hat der Schritt, in Watt?', { exact: true })
      .fill('250');

    // The answers are still there after a reload, for the same net.
    await page.reload();
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    await button(page, 'Beispiele').click();
    await button(page, /^B1 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await button(page, 'Interview zum Netz öffnen').click();
    await page.getByRole('tab', { name: /Ist-Prozess/ }).click();
    await expect
      .poll(() =>
        page
          .getByRole('group', { name: /Schritt Drucker/ })
          .first()
          .getByLabel('Name')
          .inputValue(),
      )
      .toBe('Drucker');
    expect(
      await page.getByLabel('Wie viele Fälle sind zu Beginn im Prozess?', { exact: true }).inputValue(),
    ).toBe('5');

    // A simple net has no "Vorschlag erzeugen" any more: "JSON-Netz bilden" proposes the same values inside the
    // conversion, with the words of the answers as sources.
    expect(await button(page, 'Vorschlag erzeugen').count()).toBe(0);
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.waitFor();
    expect(await proposal.locator('.setting').count()).toBe(9);
    expect(await proposal.textContent()).toContain('Sonne');
    expect(await proposal.textContent()).toContain('von 6:00 bis 20:00, Periode 1 Tag, Schritte: Drucker');
    expect(await proposal.textContent()).toContain('250 Watt');
    expect(await proposal.textContent()).toContain('drei Stunden');
    expect(await proposal.textContent()).toContain('Interview 2.3');
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    await expect.poll(() => lines(page)).toContain('Stelle Drucker: 2 Marken');
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    expect(await column.getByLabel('Sonnenaufgang').inputValue()).toBe('6');
    expect(await column.getByLabel(/^Leistung Drucker/).inputValue()).toBe('250');
    await page.close();
  }, 60_000);

  it('loads the interview C1, proposes the sun and the energy from it, and shows the energy of the run', async () => {
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    await button(page, 'Interview zum Netz öffnen').click();
    // The scenario of B1 says no influence: it is asked, with the answers of the file.
    expect(await page.getByLabel('Name').first().inputValue()).toBe('Sonne');
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('von 6:00 bis 20:00, Periode 1 Tag, Schritte: Drucker').waitFor();
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    // The net is a JSON net now, whose run draws the failed prints differently from the simple net's (14 prints, 28,0 kWh,
    // tests/influence.test.ts): 9 prints of 8 hours at 250 W are 18,0 kWh, and the part outside the sun is the grid's.
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Energie'), { timeout: 15_000 }).toBe('18,0 kWh');
    expect(await figure(page, 'davon Netzstrom')).toBe('1,5 kWh');
    await page.close();
  }, 60_000);

  /** The page of the result: a click on "Zum Ergebnis" in the strip, and the wait until the table stands. */
  async function resultPage(page: Page, timeout = 60_000, viaStep = false) {
    // A JSON net has the button; a simple net (the sorting hall) reaches the page by step 4 of the strip.
    await guide(page)
      .getByRole('button', { name: viaStep ? /Simulieren und vergleichen/ : 'Zum Ergebnis' })
      .click();
    const table = page.getByRole('table', { name: 'Szenarien im Vergleich' });
    await table.waitFor({ timeout });
    return table;
  }

  /** B1 with the interview C1, made a JSON net without a language model and confirmed: its scenarios have names. */
  async function jsonB1() {
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    await button(page, 'Interview zum Netz öffnen').click();
    await button(page, 'JSON-Netz bilden').click();
    await page
      .getByRole('complementary', { name: 'Vorschlag' })
      .getByRole('button', { name: 'Bestätigen' })
      .click();
    return page;
  }

  it('compares the scenarios of the interview C1 on the page of the result, shows one read-only, and returns to the base (H170, H177)', async () => {
    // The scenarios of C1 become part of the JSON net; "JSON-Netz bilden" is the way on from the interview.
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    await button(page, 'Interview zum Netz öffnen').click();
    await page.getByRole('tab', { name: /Gewünschte Simulation/ }).click();
    expect(await page.getByLabel('Name des Szenarios').first().inputValue()).toBe('Dritter Drucker');
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('Anzahl Drucker: 2 → 3').waitFor();
    expect(await proposal.textContent()).toContain('Fälle zu Beginn: 4 → 8');
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    // The band holds the way to the page, not the table: the comparison stands in one place.
    expect(await page.locator('.result .band-compare').textContent()).toContain('Zum Ergebnis');
    expect(await page.locator('.result table').count()).toBe(0);
    const table = await resultPage(page);
    expect(await page.getByRole('heading', { level: 1, name: 'Ergebnis' }).count()).toBe(1);
    expect(await table.locator('thead th b').allTextContents()).toEqual([
      'Basis',
      'Dritter Drucker',
      'Doppelte Last',
    ]);
    // The header stays; the assumptions and the copilot rest; the hall, the run bar and the drawer are gone.
    expect(await button(page, 'Annahmen des Laufs zeigen').isDisabled()).toBe(true);
    expect(await button(page, 'Copilot ein- oder ausblenden').isDisabled()).toBe(true);
    expect(await page.locator('.runbar').count()).toBe(0);
    expect(await page.locator('.views').count()).toBe(0);
    expect(await table.locator('tbody td').allTextContents()).not.toContain('–');
    // What a scenario changes, in the words of the tool.
    expect(await table.locator('thead').textContent()).toContain('Anzahl Drucker 2 → 3');
    expect(await table.locator('thead').textContent()).toContain('Fälle zu Beginn 4 → 8');
    // One scenario is shown on the simulation page: its values in the column, read only, with the way back.
    await button(page, 'Lauf ansehen: Dritter Drucker').click();
    await page.locator('.oc').waitFor({ state: 'detached' });
    // The column of the assumptions was opened by the confirmation of the proposal and is still there.
    const column = page.getByRole('complementary', { name: 'Annahmen' });
    await column.getByText('Szenario: Dritter Drucker').waitFor();
    expect(await column.getByLabel('Anzahl Drucker').inputValue()).toBe('3');
    expect(await column.getByLabel('Anzahl Drucker').isDisabled()).toBe(true);
    expect(await column.textContent()).toContain('lassen sich hier nicht ändern');
    await button(page, 'Zur Basis').click();
    await expect.poll(() => column.getByLabel('Anzahl Drucker').inputValue()).toBe('2');
    expect(await column.getByLabel('Anzahl Drucker').isDisabled()).toBe(false);
    await page.close();
  }, 120_000);

  it('makes a JSON net from B1 and the interview C1, shows its documents, and compares all scenarios (M-4)', async () => {
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    await button(page, 'Interview zum Netz öffnen').click();
    // One primary button stands in the footer; the net is a simple one, so it is not disabled.
    expect(await button(page, 'JSON-Netz bilden').isDisabled()).toBe(false);
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    expect(await proposal.textContent()).toContain(
      'Das Netz wird ein JSON-Netz: Jede Marke wird ein Dokument, jede Kante bewegt ein ganzes Dokument. Es läuft wie zuvor und kann danach Daten tragen.',
    );
    expect(await proposal.textContent()).toContain('von 6:00 bis 20:00, Periode 1 Tag, Schritte: Drucker');
    expect(await proposal.textContent()).toContain('Anzahl');
    expect(await proposal.textContent()).toContain('Dritter Drucker');
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    expect(await page.locator('.row.change').first().textContent()).toContain(
      'Umschreibung in ein JSON-Netz',
    );
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    // The net is a JSON net now: a place of the net view shows its documents in the column.
    const place = page.locator('.net [role=button][aria-label^="Stelle Drucker"]');
    await place.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('.data pre[data-index]').allTextContents()).toEqual(['{}', '{}']);
    await button(page, 'Auswahl aufheben').click();
    const table = await resultPage(page, 90_000);
    expect(await table.locator('tbody td').allTextContents()).not.toContain('–');
    // Every case was done in every run, so the cases need no row; the line under the table says so.
    expect(await table.locator('tbody th[scope=row]').allTextContents()).not.toContain('Fertige Fälle');
    expect(await page.locator('.oc-note').first().textContent()).toContain(
      'Alle Fälle wurden in allen Läufen fertig.',
    );
    await page.close();
  }, 150_000);

  it('computes 10 runs per scenario of the JSON net with progress, shows mean and span, and cancels a longer one (Q-2, H177)', async () => {
    const page = await jsonB1();
    // The page starts with 10 runs per scenario and computes at once, with the progress.
    await guide(page).getByRole('button', { name: 'Zum Ergebnis' }).click();
    const progress = page.locator('.oc progress');
    await progress.waitFor();
    expect(await progress.getAttribute('max')).toBe('30');
    expect(await page.locator('.oc-controls').textContent()).toMatch(/\d+ von 30 Läufen/);
    const table = page.getByRole('table', { name: 'Szenarien im Vergleich' });
    await table.waitFor({ timeout: 90_000 });
    expect(await progress.count()).toBe(0);
    expect(await page.locator('.oc-sub').textContent()).toBe(
      'Mittel aus 10 Läufen je Szenario. Unter jedem Wert steht die Spanne, in der 8 von 10 Läufen liegen.',
    );
    expect(await page.getByLabel('Läufe je Szenario').inputValue()).toBe('10');
    expect(await table.locator('tbody .oc-span', { hasText: ' – ' }).first().textContent()).toMatch(/ – /);
    expect(await table.locator('tbody td').allTextContents()).not.toContain('–');
    // 100 runs of 3 scenarios take a while: choosing them starts them, and cancelling says so and keeps nothing running.
    await page.getByLabel('Läufe je Szenario').selectOption('100');
    await progress.waitFor();
    expect(await progress.getAttribute('max')).toBe('300');
    await button(page, 'Abbrechen').click();
    await button(page, 'Neu rechnen').waitFor();
    expect(await progress.count()).toBe(0);
    expect(await page.getByText('Die Rechnung wurde abgebrochen.').count()).toBe(1);
    expect(await page.getByLabel('Läufe je Szenario').inputValue()).toBe('100');
    // 1 run: no span, and the line says so.
    await page.getByLabel('Läufe je Szenario').selectOption('1');
    await expect
      .poll(() => page.locator('.oc-sub').textContent(), { timeout: 60_000 })
      .toBe('Ein Lauf je Szenario.');
    expect(await page.locator('.oc-span').count()).toBe(0);
    await page.close();
  }, 240_000);

  it('makes a JSON net from the PNML example without an interview and runs it to the end (M-4)', async () => {
    const page = await open({}, /^B7 /);
    await button(page, 'Interview zum Netz öffnen').click();
    // No answer: nothing to propose from them, but the net can be rewritten alone. "Vorschlag erzeugen" is for a
    // JSON net only; a simple net has the one button.
    expect(await button(page, 'Vorschlag erzeugen').count()).toBe(0);
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    expect(await proposal.textContent()).toContain('Das Netz wird ein JSON-Netz');
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    await expect.poll(() => lines(page)).toContain('Stelle Paletten: 2 Marken');
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Fertige Fälle'), { timeout: 15_000 }).toBe('1 von 1');
    // A JSON net cannot be rewritten again: its footer has no such button, but the others, and "Vorschlag erzeugen"
    // is there, disabled without an answer.
    await button(page, 'Interview zum Netz öffnen').click();
    expect(await button(page, 'JSON-Netz bilden').count()).toBe(0);
    expect(await button(page, 'Vorschlag erzeugen').isDisabled()).toBe(true);
    await page.close();
  }, 60_000);

  it('compares the variant of the sorting hall on the page of the result (H170, H177)', async () => {
    const page = await open({}, /Sortierhalle/);
    // Before the page is opened the band holds the line with the way there.
    expect(await page.locator('.result .band-compare').count()).toBe(1);
    const table = await resultPage(page, 60_000, true);
    expect(await table.locator('thead th b').allTextContents()).toEqual(['Basis', 'Dritter Scanplatz']);
    expect(await page.locator('.oc-findings').textContent()).toContain('„Dritter Scanplatz“');
    expect(await table.locator('thead').textContent()).toContain('Anzahl Scanplätze 2 → 3');
    // The strip keeps the step the state is at (a simple net: the interview), without a hint and a button; "Interview" leaves the page.
    expect(await guide(page).locator('[aria-current=step]').textContent()).toContain('Interview');
    expect(await guide(page).locator('.button').count()).toBe(0);
    await button(page, 'Interview zum Netz öffnen').click();
    await page.locator('.interview').waitFor();
    expect(await page.locator('.oc').count()).toBe(0);
    await page.close();
  }, 120_000);

  it('keeps what was computed for the same scenarios, and computes again for "Neu rechnen" (H177)', async () => {
    const page = await open({}, /Sortierhalle/);
    const table = await resultPage(page, 60_000, true);
    const before = await table.locator('tbody').first().textContent();
    // To the simulation page and back by step 4 of the strip: the table is there at once, nothing computes.
    await button(page, 'Lauf ansehen: Dritter Scanplatz').click();
    await page.locator('.oc').waitFor({ state: 'detached' });
    await guide(page)
      .getByRole('button', { name: /Simulieren und vergleichen/ })
      .click();
    await page.getByRole('table', { name: 'Szenarien im Vergleich' }).waitFor({ timeout: 1000 });
    expect(await page.locator('.oc progress').count()).toBe(0);
    expect(await table.locator('tbody').first().textContent()).toBe(before);
    // "Neu rechnen" computes again.
    await button(page, 'Neu rechnen').click();
    await page.locator('.oc progress').waitFor();
    await expect.poll(() => page.locator('.oc progress').count(), { timeout: 60_000 }).toBe(0);
    await page.close();
  }, 120_000);

  it('proposes the unit of time that question 1.4 says, only where the scenario has none (H164)', async () => {
    const page = await open();
    await page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    await button(page, 'Annahmen des Laufs zeigen').click();
    await page.getByRole('complementary', { name: 'Annahmen' }).getByLabel('Zeiteinheit').selectOption('');
    await button(page, 'Annahmen schließen').click();
    await button(page, 'Interview zum Netz öffnen').click();
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('Dauer Drucker').waitFor();
    expect(await proposal.locator('.setting').first().textContent()).toContain(
      'ZeiteinheitStundenInterview 1.4',
    );
    // Confirmed, the column of the assumptions opens by itself.
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    expect(
      await page.getByRole('complementary', { name: 'Annahmen' }).getByLabel('Zeiteinheit').inputValue(),
    ).toBe('hours');
    await page.close();
  }, 60_000);

  it('shows what the net says already as known, and does not ask it', async () => {
    const page = await open({}, /^J3 /);
    await button(page, 'Interview zum Netz öffnen').click();
    await page.getByRole('tab', { name: /Ist-Prozess/ }).click();
    expect(await page.getByText('Im Netz: Drucker, 2').count()).toBe(1);
    expect(await page.getByText('Im Netz: aus den Daten').count()).toBe(1);
    expect(await page.getByLabel('Anzahl').count()).toBe(0);
    expect(await page.getByLabel(/Dauer in/).count()).toBe(0);
    // Nothing is proposed from an interview without an answer, and the button says why.
    expect(await button(page, 'Vorschlag erzeugen').isDisabled()).toBe(true);
    await page.close();
  }, 60_000);

  /**
   * A page for the copilot. Its requests are not recorded in `requests`: the cloud is another server on
   * purpose, and what reaches it is counted here. `server` fakes the models of the server of the page.
   */
  async function copilotPage(server: string[] | undefined) {
    const page = await browser.newPage();
    const cloud: { method: string; url: string; authorization?: string }[] = [];
    page.on('request', (request) => {
      if (request.url().startsWith('https://api.anthropic.com') && request.method() !== 'OPTIONS')
        cloud.push({
          method: request.method(),
          url: request.url(),
          authorization: request.headers().authorization,
        });
    });
    if (server)
      await page.route('**/llm/v1/models', (route) =>
        route.fulfill({ json: { data: server.map((id) => ({ id })) } }),
      );
    // The reply of the cloud: the models, or an error if the key is `bad`. The page is another origin, so
    // the reply carries the headers of CORS and the preflight is answered.
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    };
    await page.route('https://api.anthropic.com/**', (route) => {
      const request = route.request();
      if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      return request.headers().authorization === 'Bearer bad'
        ? route.fulfill({
            status: 401,
            headers: cors,
            json: { type: 'error', error: { type: 'authentication_error', message: 'invalid' } },
          })
        : route.fulfill({
            headers: cors,
            json: {
              data: [
                { id: 'claude-opus-5-5', type: 'model' },
                { id: 'claude-haiku-5', type: 'model' },
              ],
              has_more: false,
              first_id: 'claude-opus-5-5',
              last_id: 'claude-haiku-5',
            },
          });
    });
    await page.goto(`${site.url}?examples=all`);
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    await button(page, 'Copilot ein- oder ausblenden').click();
    return { page, cloud };
  }

  it('lists the models of the server of the page without a dialog, and says why it cannot if there is none (FC-03)', async () => {
    const { page } = await copilotPage(['gemma4:26b', 'other']);
    const column = page.getByRole('complementary', { name: 'Copilot' });
    const route = column.getByRole('radio', { name: 'Server dieser Seite' });
    await expect.poll(() => route.isEnabled()).toBe(true);
    expect(await route.isChecked()).toBe(true);
    expect(await column.getByLabel('Modell').locator('option').allTextContents()).toEqual([
      'gemma4:26b',
      'other',
    ]);
    expect(await column.getByText(/^Aufrufe gehen an: .*\/llm\/v1$/).count()).toBe(1);
    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await column.getByText('2 Modelle gefunden').waitFor();
    expect(await page.getByRole('dialog').count()).toBe(0);
    await page.close();

    // Without a server under /llm/v1 the route is not selectable, and the page says so.
    const none = await copilotPage(undefined);
    const text = none.page.getByRole('complementary', { name: 'Copilot' });
    await text.getByText(/Nicht wählbar/).waitFor();
    expect(await text.getByRole('radio', { name: 'Server dieser Seite' }).isDisabled()).toBe(true);
    expect(await text.getByRole('radio', { name: /Eigene Adresse/ }).isChecked()).toBe(true);
    expect(await text.getByRole('textbox', { name: 'Adresse' }).inputValue()).toBe(
      'http://localhost:11434/v1',
    );
    await none.page.close();
  }, 60_000);

  it('asks before a call to the cloud, sends nothing on "Abbrechen" and one request on "Senden" (FC-04, RC-1)', async () => {
    const { page, cloud } = await copilotPage(undefined);
    const column = page.getByRole('complementary', { name: 'Copilot' });
    await column.getByRole('radio', { name: /Anthropic/ }).check();
    expect(await column.getByLabel('Modell').inputValue()).toBe('claude-opus-5-5');
    expect(await column.getByText(/^Aufrufe gehen an: https:\/\/api\.anthropic\.com\/?$/).count()).toBe(1);
    await column.getByLabel('Schlüssel').fill('sk-ant-secret-123');
    const dialog = page.getByRole('dialog', { name: 'Diesen Aufruf senden?' });

    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await dialog.waitFor();
    const shown = (await dialog.textContent()) ?? '';
    expect(shown).toContain('Anthropic (Cloud)');
    expect(shown).toContain('https://api.anthropic.com');
    expect(shown).toContain('claude-opus-5-5');
    expect(shown).toContain('GET https://api.anthropic.com/v1/models');
    expect(shown).toMatch(/\d+ Zeichen/);
    // The key is sent, not shown.
    expect(shown).not.toContain('sk-ant-secret-123');
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForTimeout(500);
    expect(cloud).toEqual([]);

    // Escape is "Cancel", too.
    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await dialog.waitFor();
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForTimeout(300);
    expect(cloud).toEqual([]);

    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await dialog.getByRole('button', { name: 'Senden' }).click();
    await column.getByText('2 Modelle gefunden').waitFor();
    expect(cloud).toHaveLength(1);
    expect(cloud[0]).toMatchObject({ method: 'GET', authorization: 'Bearer sk-ant-secret-123' });
    expect(cloud[0].url).toContain('https://api.anthropic.com/v1/models');
    expect(await column.getByLabel('Modell').locator('option').allTextContents()).toEqual([
      'claude-opus-5-5',
      'claude-haiku-5',
    ]);

    // A refusal by the provider is named in the message bar, and nothing else changes (FC-06).
    await column.getByLabel('Schlüssel').fill('bad');
    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await dialog.getByRole('button', { name: 'Senden' }).click();
    await page
      .getByRole('alert')
      .getByText(/Abgelehnt \(401 oder 403\)/)
      .waitFor();
    expect(cloud).toHaveLength(2);
    await page.close();
  }, 60_000);

  it('keeps the key in the memory of the page: in no storage and in no saved file (RC-2, EC-2)', async () => {
    const { page, cloud } = await copilotPage(undefined);
    const column = page.getByRole('complementary', { name: 'Copilot' });
    await column.getByRole('radio', { name: /Anthropic/ }).check();
    await column.getByLabel('Schlüssel').fill('sk-ant-secret-123');
    await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Senden' }).click();
    await column.getByText('2 Modelle gefunden').waitFor();
    expect(cloud).toHaveLength(1);

    // What is stored: the route and the model, and nothing of the key.
    const stored = await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
    expect(stored).toContain('cloud');
    expect(stored).not.toMatch(/secret|sk-ant/);
    expect(await page.context().cookies()).toEqual([]);
    // The file the page saves: the interview with its answers.
    await button(page, 'Interview zum Netz öffnen').click();
    await page.getByRole('button', { name: 'Beispiel: Ist-Prozess der Druckerei' }).click();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Speichern', exact: true }).click(),
    ]);
    const saved = await readFile((await download.path()) as string, 'utf8');
    expect(saved).toContain('"format"');
    expect(saved).not.toMatch(/secret|sk-ant/);
    // After a reload the key is gone, the choice of the route stays.
    await page.reload();
    await button(page, 'Copilot ein- oder ausblenden').click();
    expect(
      await page.getByRole('complementary', { name: 'Copilot' }).getByLabel('Schlüssel').inputValue(),
    ).toBe('');
    await page.close();
  }, 60_000);

  // The answers below are written by hand after the template `sidebar` (EC-14: no real call).
  const proposal = (assumption: string, value: number, quote: string, note: string, from = 'sentence') =>
    JSON.stringify({
      kind: 'proposal',
      note,
      question: '',
      values: [{ assumption, value, quote, from, estimated: false }],
    });
  const asking = JSON.stringify({
    kind: 'question',
    note: '',
    question: 'Das ändert den Aufbau des Prozesses. Welche Annahme soll sich ändern?',
    values: [],
  });

  /** The copilot on J3, with the models and the answers of the server of the page faked: one answer per call. */
  async function sentencePage(answers: string[]) {
    const made = await copilotPage(['gemma4:26b']);
    const bodies: { messages: { content: string }[]; response_format?: { type: string } }[] = [];
    await made.page.route('**/llm/v1/chat/completions', (route) => {
      bodies.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          model: 'gemma4:26b',
          choices: [{ message: { role: 'assistant', content: answers.shift() }, finish_reason: 'stop' }],
        },
      });
    });
    await button(made.page, 'Beispiele').click();
    await button(made.page, /^J3 /).click();
    await expect.poll(() => made.page.locator('.netname b').textContent()).toBe('druckerei-daten');
    const column = made.page.getByRole('complementary', { name: 'Copilot' });
    await expect
      .poll(() => column.getByRole('radio', { name: 'Server dieser Seite' }).isEnabled())
      .toBe(true);
    return { ...made, column, bodies };
  }
  const say = async (column: ReturnType<Page['locator']>, sentence: string) => {
    await column.getByLabel('Satz für den Copilot').fill(sentence);
    await column.getByLabel('Satz für den Copilot').press('Enter');
  };

  it('turns a sentence into a card with the old and the new value and its quote, and confirms it as a whole (FC-21, FC-24, C2)', async () => {
    const { page, column, bodies } = await sentencePage([
      proposal('sunset:u_sonne', 22, 'um 22 Uhr', 'Der Sonnenuntergang wird auf 22 Uhr gesetzt.'),
    ]);
    await say(column, 'Sonnenuntergang um 22 Uhr');
    const card = column.getByRole('region', { name: 'Vorschlag' });
    await card.waitFor();
    const shown = (await card.textContent()) ?? '';
    expect(shown).toContain('Sonnenuntergang');
    expect(shown).toContain('20 → 22');
    expect(shown).toContain('um 22 Uhr');
    expect(shown).toContain('aus dem Satz');
    expect(shown).toContain('LLM · gemma4:26b');
    expect(shown).toContain('Der Sonnenuntergang wird auf 22 Uhr gesetzt.');
    // The request carries the sentence and the list of assumptions; nothing is applied before "Bestätigen".
    expect(bodies).toHaveLength(1);
    expect(bodies[0].response_format?.type).toBe('json_schema');
    expect(bodies[0].messages[1].content).toContain(
      'Latest sentence of the person: Sonnenuntergang um 22 Uhr',
    );
    expect(bodies[0].messages[1].content).toContain('- sunset:u_sonne | ');
    // The settings are folded away once an answer came, and the format that worked is remembered.
    expect(await column.getByRole('radio', { name: 'Server dieser Seite' }).isVisible()).toBe(false);
    expect(await page.evaluate(() => localStorage.getItem('petri-simulator.mode./llm/v1|gemma4:26b'))).toBe(
      'json_schema',
    );

    await button(page, 'Annahmen des Laufs zeigen').click();
    const assumptions = page.getByRole('complementary', { name: 'Annahmen' });
    expect(await assumptions.getByLabel('Sonnenuntergang').inputValue()).toBe('20');
    await card.getByRole('button', { name: 'Bestätigen' }).click();
    await expect.poll(() => assumptions.getByLabel('Sonnenuntergang').inputValue()).toBe('22');
    expect(await card.getByText('bestätigt').count()).toBe(1);
    expect(await card.getByRole('button', { name: 'Bestätigen' }).count()).toBe(0);

    // The tab "Änderungen" says that the change set comes from the copilot, and from which model (FC-70).
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.getByText('Vom Copilot (gemma4:26b)').waitFor();
    await page.close();
  }, 90_000);

  it('rejects a proposal as a whole, and says nothing is proposed where no value is left', async () => {
    const { page, column } = await sentencePage([
      proposal('power:t_druck', 300, 'jeder Druck braucht 300 Watt', 'Leistung 300 W.'),
      proposal('power:t_druck', 300, 'nicht im Satz', 'Leistung 300 W.'),
    ]);
    await say(column, 'jeder Druck braucht 300 Watt');
    const first = column.getByRole('region', { name: 'Vorschlag' });
    await first.waitFor();
    expect(await first.textContent()).toContain('250 → 300');
    await first.getByRole('button', { name: 'Verwerfen' }).click();
    await first.getByText('verworfen').waitFor();

    // A quote that is not in the sentence is discarded with its reason; no change set is made.
    await say(column, 'ein Druck mit mehr Strom');
    const second = column.getByRole('region', { name: 'Vorschlag' }).nth(1);
    await second.waitFor();
    const shown = (await second.textContent()) ?? '';
    expect(shown).toContain('Aus der Antwort ist nichts zu übernehmen');
    expect(shown).toContain('Die Fundstelle steht nicht wörtlich in der Quelle.');
    expect(await second.getByRole('button', { name: 'Bestätigen' }).count()).toBe(0);
    await page.close();
  }, 90_000);

  it('shows a question, and the next sentence answers it (FC-23, EC-6)', async () => {
    const { page, column, bodies } = await sentencePage([
      asking,
      proposal('power:t_druck', 300, '300 Watt', 'Leistung 300 W.'),
    ]);
    await say(column, 'ein neuer Schritt Nachbearbeiten');
    const question = column.getByRole('region', { name: 'Rückfrage' });
    await question.getByText('Welche Annahme soll sich ändern?').waitFor();
    expect(bodies[0].messages[1].content).not.toContain('Conversation so far');
    await say(column, 'Die Leistung beim Drucken: 300 Watt');
    await column.getByRole('region', { name: 'Vorschlag' }).waitFor();
    expect(bodies[1].messages[1].content).toContain('- Copilot: asked: Das ändert den Aufbau des Prozesses.');
    await page.close();
  }, 90_000);

  it('shows a failure in the bar and as a line, and changes nothing (FC-06)', async () => {
    const { page, column } = await sentencePage(['Das weiß ich nicht.']);
    await say(column, 'ein dritter Drucker');
    await page
      .getByRole('alert')
      .getByText(/nicht die erwartete Form/)
      .waitFor();
    expect(await column.getByRole('region').count()).toBe(0);
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await page.getByText('Noch keine Änderung.').waitFor();
    await page.close();
  }, 90_000);

  it('saves a proposal and loads it again without a call, to the same card and change set (FC-15)', async () => {
    const { page, column, bodies } = await sentencePage([
      proposal('count:r_drucker', 3, 'ein dritter Drucker', 'Drei Drucker.'),
    ]);
    await say(column, 'ein dritter Drucker');
    const card = column.getByRole('region', { name: 'Vorschlag' });
    await card.waitFor();
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      card.getByRole('button', { name: 'Speichern' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('druckerei-daten.proposal.json');
    const saved = await readFile((await download.path()) as string, 'utf8');
    expect(JSON.parse(saved)).toMatchObject({
      format: 'copilot-proposal',
      version: 1,
      net: { id: 'druckerei-daten' },
      sentence: 'ein dritter Drucker',
      llm: { route: 'server', model: 'gemma4:26b', template: { id: 'sidebar', version: 2 } },
    });
    expect(JSON.parse(saved).llm.answer).toContain('ein dritter Drucker');

    await page.locator('input[type=file]').setInputFiles(file('druckerei-daten.proposal.json', saved));
    await expect.poll(() => column.getByRole('region', { name: 'Vorschlag' }).count()).toBe(2);
    // No second call went to the server of the page.
    expect(bodies).toHaveLength(1);
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await expect.poll(() => page.locator('.row.change').count()).toBe(2);
    const rows = await page.locator('.row.change').allTextContents();
    expect(rows[0].replace(/^c\d/, '')).toBe(rows[1].replace(/^c\d/, ''));

    // A proposal for another net is refused with the reason.
    await button(page, 'Beispiele').click();
    await button(page, /^B1 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await page.locator('input[type=file]').setInputFiles(file('druckerei-daten.proposal.json', saved));
    await page
      .getByRole('alert')
      .getByText(/belongs to another net/)
      .waitFor();
    await page.close();
  }, 90_000);

  it('asks before a sentence goes to the cloud, with the complete request in the dialog (FC-04, FC-21)', async () => {
    const { page, cloud } = await copilotPage(undefined);
    await button(page, 'Beispiele').click();
    await button(page, /^J3 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckerei-daten');
    const column = page.getByRole('complementary', { name: 'Copilot' });
    // Without a key the field is disabled and says how to set one up (FC-71).
    expect(await column.getByLabel('Satz für den Copilot').isDisabled()).toBe(true);
    expect(await column.getByText(/braucht der Copilot einen Weg/).count()).toBe(1);
    await column.getByRole('radio', { name: /Anthropic/ }).check();
    await column.getByLabel('Schlüssel').fill('sk-ant-secret-123');
    await say(column, 'Sonnenuntergang um 22 Uhr');
    const dialog = page.getByRole('dialog', { name: 'Diesen Aufruf senden?' });
    await dialog.waitFor();
    const shown = (await dialog.textContent()) ?? '';
    expect(shown).toContain('Latest sentence of the person: Sonnenuntergang um 22 Uhr');
    expect(shown).toContain('- sunset:u_sonne | ');
    expect(shown).toContain('POST https://api.anthropic.com/v1/messages');
    expect(shown).not.toContain('sk-ant-secret-123');
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForTimeout(500);
    expect(cloud).toEqual([]);
    // The sentence stays in the field, and nothing is in the history.
    expect(await column.getByLabel('Satz für den Copilot').inputValue()).toBe('Sonnenuntergang um 22 Uhr');
    expect(await column.getByRole('list', { name: 'Verlauf des Copilots' }).getByText('Sie:').count()).toBe(
      0,
    );
    await page.close();
  }, 90_000);

  /**
   * B1 with the interview C1 and the copilot on a route that answers with the given texts, one per call. The
   * answers are written by hand (`tests/data-answers.ts`): no real language model is called (EC-14).
   */
  async function dataPage(answers: string[]) {
    const made = await copilotPage(['gemma4:26b']);
    const bodies: { messages: { content: string }[] }[] = [];
    await made.page.route('**/llm/v1/chat/completions', (route) => {
      bodies.push(route.request().postDataJSON());
      return route.fulfill({
        json: {
          model: 'gemma4:26b',
          choices: [{ message: { role: 'assistant', content: answers.shift() }, finish_reason: 'stop' }],
        },
      });
    });
    await button(made.page, 'Beispiele').click();
    await button(made.page, /^B1 /).click();
    await expect.poll(() => made.page.locator('.netname b').textContent()).toBe('druckfertigung');
    const column = made.page.getByRole('complementary', { name: 'Copilot' });
    await expect
      .poll(() => column.getByRole('radio', { name: 'Server dieser Seite' }).isEnabled())
      .toBe(true);
    await made.page
      .locator('input[type=file]')
      .setInputFiles(file('c1.interview.json', readExample('druckfertigung.interview.json')));
    return { ...made, column, bodies };
  }

  it('proposes data and rules from the interview, shows quotes and the trial run, and confirms (CP6, C4)', async () => {
    const { page, column, bodies } = await dataPage([JSON.stringify(PRINT_SHOP)]);
    // The column offers the call as soon as the interview has words. The footer of the interview page of a simple
    // net has the one button; the checkbox beside it is on because the route is ready.
    expect(await column.getByRole('button', { name: 'Daten und Regeln vorschlagen' }).isEnabled()).toBe(true);
    await button(page, 'Interview zum Netz öffnen').click();
    const enrich = page.getByRole('checkbox', { name: 'Daten und Regeln vom Sprachmodell ergänzen' });
    await expect.poll(() => enrich.isChecked()).toBe(true);
    expect(await page.locator('.iv-enrich .iv-quiet').textContent()).toBe('gemma4:26b');
    expect(await button(page, 'Daten und Regeln vorschlagen').count()).toBe(0);
    await button(page, 'JSON-Netz bilden').click();
    // Back on the simulation page, with the proposal in the column.
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('Probelauf').waitFor();
    expect(bodies).toHaveLength(1);
    expect(bodies[0].messages[1].content).toContain(
      'Steps (id | name | reads | writes | duration | resources):',
    );
    expect(bodies[0].messages[1].content).toContain(
      '- 2.5 p_entnommen: Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.',
    );
    const shown = (await proposal.textContent()) ?? '';
    expect(shown).toContain('fehldrucke (integer): 0, 0, 0, 0, 1');
    expect(shown).toContain('Die Fälle bekommen die Werte der Reihe nach.');
    expect(shown).toContain('Verzweigung Teil entnommen');
    expect(shown).toContain('Fehldruck: case.drucke <= case.fehldrucke');
    expect(shown).toContain('Drucker: case.druckzeit');
    expect(shown).toContain('Ende: alle Fälle am Ende. Fälle am Ende: 6 von 6.');
    expect(shown).toContain('Kein Ausdruck ist gescheitert.');
    expect(shown).not.toContain('Diese Szenarien verlieren eine Änderung');
    expect(
      await proposal.locator('q', { hasText: 'Etwa jedes fünfte Teil ist ein Fehldruck' }).count(),
    ).toBeGreaterThan(0);
    expect(await proposal.locator('.tag', { hasText: 'geschätzt' }).count()).toBeGreaterThan(0);
    // The card of the column keeps what was kept, with its quotes, and the answer can be saved.
    const card = column.getByRole('region', { name: 'Daten und Regeln' });
    expect(await card.textContent()).toContain('LLM · gemma4:26b');
    expect(await card.locator('q').first().textContent()).toContain(
      'Ein Druck läuft im Schnitt acht Stunden.',
    );
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      card.getByRole('button', { name: 'Speichern' }).click(),
    ]);
    const saved = await readFile((await download.path()) as string, 'utf8');
    expect(JSON.parse(saved)).toMatchObject({
      format: 'copilot-proposal',
      net: { id: 'druckfertigung' },
      llm: { template: { id: 'case-data', version: 2 } },
    });
    // Loaded again, the file gives the same card and a second change set, and no second call goes out (FC-15).
    await page.locator('input[type=file]').setInputFiles(file('druckfertigung.proposal.json', saved));
    await expect.poll(() => column.getByRole('region', { name: 'Daten und Regeln' }).count()).toBe(2);
    expect(bodies).toHaveLength(1);
    await page.getByRole('tab', { name: /Änderungen/ }).click();
    await expect.poll(() => page.locator('.row.change').count()).toBe(2);
    expect(await page.locator('.row.change').first().textContent()).toContain('Vom Copilot (gemma4:26b)');
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    // A JSON net now, whose cases carry data: the run ends with all six cases.
    await button(page, 'Bis zum Ende rechnen').click();
    await expect.poll(() => figure(page, 'Fertige Fälle'), { timeout: 30_000 }).toBe('6 von 6');
    expect(await page.getByRole('alert').count()).toBe(0);
    // Undo takes the confirmation back: the simple net is open again and the proposal waits (FC-46).
    const latest = page.locator('.row.change').first();
    expect(await latest.textContent()).toContain('bestätigt');
    await button(page, 'Letzten Schritt rückgängig').click();
    await expect.poll(() => latest.textContent()).toContain('vorgeschlagen');
    await proposal.getByText('Probelauf').first().waitFor();
    expect(await page.locator('.netname b').textContent()).toBe('druckfertigung');
    expect(await page.getByRole('alert').count()).toBe(0);
    await page.close();
  }, 120_000);

  it('asks on the interview page before data go to another server, and sends nothing on "Abbrechen" (FC-04)', async () => {
    const { page, column } = await dataPage([JSON.stringify(PRINT_SHOP)]);
    const sent: string[] = [];
    const cors = {
      'access-control-allow-origin': '*',
      'access-control-allow-headers': '*',
      'access-control-allow-methods': '*',
    };
    await page.route('http://llm.example/**', (route) => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
      sent.push(route.request().url());
      return route.fulfill({
        headers: cors,
        json: {
          model: 'm',
          choices: [
            { message: { role: 'assistant', content: JSON.stringify(PRINT_SHOP) }, finish_reason: 'stop' },
          ],
        },
      });
    });
    await column.getByRole('radio', { name: /Eigene Adresse/ }).check();
    await column.getByRole('textbox', { name: 'Adresse' }).fill('http://llm.example/v1');
    await column.getByLabel('Modell').fill('m');
    await button(page, 'Interview zum Netz öffnen').click();
    await button(page, 'JSON-Netz bilden').click();
    // The dialog stands on the interview page, with the complete request.
    const dialog = page.getByRole('dialog', { name: 'Diesen Aufruf senden?' });
    await dialog.waitFor();
    expect(await dialog.textContent()).toContain('POST http://llm.example/v1/chat/completions');
    expect(await dialog.textContent()).toContain('Etwa jedes fünfte Teil ist ein Fehldruck');
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await dialog.waitFor({ state: 'hidden' });
    await page.waitForTimeout(300);
    expect(sent).toEqual([]);
    expect(await button(page, 'JSON-Netz bilden').isVisible()).toBe(true);
    await button(page, 'JSON-Netz bilden').click();
    await dialog.getByRole('button', { name: 'Senden' }).click();
    await page.getByRole('complementary', { name: 'Vorschlag' }).getByText('Probelauf').waitFor();
    expect(sent).toHaveLength(1);
    await page.close();
  }, 90_000);

  it('turns the checkbox of the interview page off and disables it while no route is ready, and says where to choose one', async () => {
    const { page } = await copilotPage(undefined);
    await button(page, 'Beispiele').click();
    await button(page, /^B1 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await button(page, 'Interview zum Netz öffnen').click();
    const enrich = page.getByRole('checkbox', { name: 'Daten und Regeln vom Sprachmodell ergänzen' });
    expect(await enrich.isDisabled()).toBe(true);
    expect(await enrich.isChecked()).toBe(false);
    expect(await page.locator('.iv-actions').textContent()).toContain('in der Spalte „Copilot“');
    // The one button still makes the JSON net, without the language model.
    expect(await button(page, 'JSON-Netz bilden').isDisabled()).toBe(false);
    await page.close();
  }, 60_000);

  it('asks the server of the page when the interview page opens, so that the checkbox is on without a detour (NC-01)', async () => {
    const page = await browser.newPage();
    const asked: string[] = [];
    page.on('request', (request) => {
      if (request.url().includes('/llm/v1/models')) asked.push(request.url());
    });
    await page.route('**/llm/v1/models', (route) =>
      route.fulfill({ json: { data: [{ id: 'gemma4:31b' }] } }),
    );
    await page.goto(`${site.url}?examples=all`);
    await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
    await button(page, 'Beispiele').click();
    await button(page, /^B1 /).click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    // Nothing is asked before the interview page or the column opens.
    expect(asked).toEqual([]);
    await button(page, 'Interview zum Netz öffnen').click();
    const enrich = page.getByRole('checkbox', { name: 'Daten und Regeln vom Sprachmodell ergänzen' });
    await expect.poll(() => enrich.isChecked()).toBe(true);
    expect(asked).toHaveLength(1);
    expect(await page.locator('.iv-enrich .iv-quiet').textContent()).toBe('gemma4:31b');
    // The choice of the user wins over the default, and stays while the page is left and opened again.
    await enrich.uncheck();
    await button(page, 'Zur Simulation').click();
    await button(page, 'Interview zum Netz öffnen').click();
    expect(await enrich.isChecked()).toBe(false);
    expect(await enrich.isEnabled()).toBe(true);
    await page.close();
  }, 60_000);

  /** The bare address: the start page, no net. */
  async function startPage(): Promise<Page> {
    const page = await browser.newPage();
    page.on('request', (request) => requests.push(request.url()));
    await page.goto(site.url);
    await page
      .getByRole('heading', { level: 1, name: 'Vom Petri-Netz zum Vergleich von Szenarien' })
      .waitFor();
    return page;
  }

  it('opens on the start page without a net, and leads from a PNML file through the four steps (H176)', async () => {
    const page = await startPage();
    expect(await page.locator('.netname').count()).toBe(0);
    expect(await page.locator('.start-steps > li').count()).toBe(4);
    expect(await page.locator('.start input[type=file]').getAttribute('accept')).toBe(
      '.wfn,.pnml,.json,.jsonl',
    );
    expect(await button(page, 'Interview zum Netz öffnen').isDisabled()).toBe(true);
    // The strip comes with a net: the start page shows the steps itself.
    expect(await guide(page).count()).toBe(0);

    await page
      .locator('.start input[type=file]')
      .setInputFiles(file('reklamation.pnml', readFixture('reklamation.pnml')));
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('net1');
    expect(await page.locator('.start').count()).toBe(0);
    const now = guide(page).locator('[aria-current=step]');
    await expect.poll(() => now.textContent()).toContain('Interview');
    await expect.poll(() => guide(page).textContent()).toContain('Als Nächstes: das Interview.');
    // The steps are buttons: step 4 and step 1 lead somewhere too, step 2 is the way to the interview.
    await guide(page)
      .getByRole('button', { name: /Simulieren und vergleichen/ })
      .click();
    expect(await page.locator('.interview').count()).toBe(0);
    await guide(page)
      .getByRole('button', { name: /^2 Interview/ })
      .click();
    await page.locator('.interview').waitFor();
    await guide(page)
      .getByRole('button', { name: /Simulieren und vergleichen/ })
      .click();
    await page.locator('.interview').waitFor({ state: 'detached' });
    // Step 3 of a simple net opens the interview page with the button that forms the JSON net in focus.
    await guide(page)
      .getByRole('button', { name: /JSON-Netz bilden/ })
      .click();
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.textContent))
      .toBe('JSON-Netz bilden');
    const dialog = page.waitForEvent('filechooser');
    await guide(page)
      .getByRole('button', { name: /Netz laden/ })
      .click();
    await dialog;
    await expect.poll(() => guide(page).textContent()).toContain('Antworten Sie, so weit Sie können.');
    await button(page, 'JSON-Netz bilden').click();
    await expect.poll(() => now.textContent()).toContain('JSON-Netz bilden');
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    await expect.poll(() => now.textContent()).toContain('Simulieren und vergleichen');
    await expect.poll(() => guide(page).textContent()).toContain('Das Netz ist bereit.');
    // The strip leads to the page of the result; there it has no hint and no button.
    await guide(page).getByRole('button', { name: 'Zum Ergebnis' }).click();
    await page.getByRole('table', { name: 'Szenarien im Vergleich' }).waitFor({ timeout: 60_000 });
    expect(await guide(page).locator('.button').count()).toBe(0);
    expect(await guide(page).locator('.guide-hint').count()).toBe(0);
    await page.close();
  }, 90_000);

  it('leads from the PNML file of the complaints through the answers to the page of the result, and back (H177)', async () => {
    const page = await startPage();
    await page
      .locator('.start input[type=file]')
      .setInputFiles(file('reklamation.pnml', readExample('reklamation.pnml')));
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('reklamation');
    // The answers: the interview of the complaints, with two scenarios, loaded as a file (the answers by hand are
    // the same questions; typing them all is what the interview tests above do).
    await page.locator('input[type=file]').setInputFiles({
      name: 'reklamation.interview.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(complaintsInterview())),
    });
    await button(page, 'Interview zum Netz öffnen').click();
    // No route to a language model: the checkbox is off, the one button makes the JSON net.
    expect(
      await page.getByRole('checkbox', { name: 'Daten und Regeln vom Sprachmodell ergänzen' }).isChecked(),
    ).toBe(false);
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('Zweiter Lagermitarbeiter').first().waitFor();
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    // The net is ready: the strip says so and has the button to the result.
    await expect.poll(() => guide(page).textContent()).toContain('Das Netz ist bereit.');
    await guide(page).getByRole('button', { name: 'Zum Ergebnis' }).click();
    // The page computes, with the progress of 3 scenarios times 10 runs.
    const progress = page.locator('.oc progress');
    await progress.waitFor();
    expect(await page.locator('.oc-controls').textContent()).toMatch(/\d+ von 30 Läufen/);
    const table = page.getByRole('table', { name: 'Szenarien im Vergleich' });
    await table.waitFor({ timeout: 90_000 });
    // The sentence of findings, computed by the tool, and the columns with what each scenario changes.
    expect(await page.locator('.oc-findings').textContent()).toMatch(
      /^„Zweiter Lagermitarbeiter“ verkürzt die Durchlaufzeit im Mittel um \d+ %, von .+ auf .+\. „Zweite Teamleitung“ ändert sie nicht\.$/,
    );
    expect(await table.locator('thead th b').allTextContents()).toEqual([
      'Basis',
      'Zweite Teamleitung',
      'Zweiter Lagermitarbeiter',
    ]);
    const head = (await table.locator('thead').textContent()) ?? '';
    expect(head).toContain('wie im Interview');
    expect(head).toContain('Anzahl Teamleitung 1 → 2');
    expect(head).toContain('Anzahl Lager 1 → 2');
    expect(await table.locator('tbody th[scope=rowgroup]').allTextContents()).toEqual([
      'Zeit',
      'Durchsatz',
      'Auslastung',
      'Wartende, höchstens',
    ]);
    // The cell of the second storekeeper has a chip with the change, in percent and better.
    expect(
      await table.locator('tbody tr').nth(1).locator('td').nth(2).locator('.chip.better').textContent(),
    ).toMatch(/^−\d+ %/);
    expect(await page.locator('.oc-note').first().textContent()).toContain(
      'Alle Fälle wurden in allen Läufen fertig',
    );
    // "Lauf ansehen" shows that scenario on the simulation page.
    await button(page, 'Lauf ansehen: Zweiter Lagermitarbeiter').click();
    await page.locator('.oc').waitFor({ state: 'detached' });
    await page
      .getByRole('complementary', { name: 'Annahmen' })
      .getByText('Szenario: Zweiter Lagermitarbeiter')
      .waitFor();
    // Step 4 of the strip comes back to the table at once, without computing again.
    await guide(page)
      .getByRole('button', { name: /Simulieren und vergleichen/ })
      .click();
    await table.waitFor({ timeout: 1000 });
    expect(await progress.count()).toBe(0);
    // 100 runs are cancelled; nothing computes afterwards.
    await page.getByLabel('Läufe je Szenario').selectOption('100');
    await progress.waitFor();
    await button(page, 'Abbrechen').click();
    await page.getByText('Die Rechnung wurde abgebrochen.').waitFor();
    expect(await progress.count()).toBe(0);
    await page.close();
  }, 240_000);

  it('loads a file that is dropped on the area of the start page, and shows the area while it is dragged over', async () => {
    const page = await startPage();
    const drop = page.locator('.start .drop');
    const data = await page.evaluateHandle((text) => {
      const transfer = new DataTransfer();
      transfer.items.add(new File([text], 'eigenes.wfn'));
      return transfer;
    }, 'start p_a "Anfang"\nend p_b "Ende"\nt_x "Tun" : p_a -> p_b\n');
    await drop.dispatchEvent('dragover', { dataTransfer: data });
    expect(await drop.getAttribute('class')).toContain('over');
    await drop.dispatchEvent('drop', { dataTransfer: data });
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('eigenes');
    await page.close();
  }, 60_000);

  it('opens an example from the start page', async () => {
    const page = await startPage();
    expect(await page.locator('.start .examples button').allTextContents()).toEqual([
      'Druckfertigung, vor dem Interview',
      'Druckerei mit Daten',
    ]);
    await button(page, 'Druckfertigung, vor dem Interview').click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await page.close();
  }, 60_000);

  it('leads back to the start page from a loaded net, keeps the net, and returns to it', async () => {
    const page = await startPage();
    await button(page, 'Druckfertigung, vor dem Interview').click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    // Something done to the net, to see that it is still there afterwards.
    await button(page, 'Schritt vor').click();
    await expect.poll(() => step(page).textContent()).toBe('1');
    await button(page, 'Petri-Netz-Simulator: zur Startseite').click();
    await page.locator('.start').waitFor();
    // The controls of a net rest on the start page, as they do without a net.
    expect(await guide(page).count()).toBe(0);
    expect(await page.locator('.netname').count()).toBe(0);
    expect(await button(page, 'Interview zum Netz öffnen').isDisabled()).toBe(true);
    await button(page, 'Zurück zum Netz „druckfertigung“').click();
    await page.locator('.start').waitFor({ state: 'detached' });
    expect(await step(page).textContent()).toBe('1');
    // Another example from the start page takes the place of the net.
    await button(page, 'Petri-Netz-Simulator: zur Startseite').click();
    await button(page, 'Druckerei mit Daten').click();
    await expect
      .poll(() => page.locator('.netname b').textContent(), { timeout: 20_000 })
      .toBe('druckerei-daten');
    expect(await page.locator('.start').count()).toBe(0);
    await page.close();
  }, 60_000);

  it('pauses a playing run on the way to the start page, and leaves it paused (H177)', async () => {
    const page = await startPage();
    await button(page, 'Druckfertigung, vor dem Interview').click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await button(page, 'Lauf').click();
    await expect.poll(() => step(page).textContent()).not.toBe('0');
    await button(page, 'Petri-Netz-Simulator: zur Startseite').click();
    await page.locator('.start').waitFor();
    await button(page, 'Zurück zum Netz „druckfertigung“').click();
    const at = await step(page).textContent();
    expect(await button(page, 'Lauf').isVisible()).toBe(true);
    await page.waitForTimeout(1800);
    expect(await step(page).textContent()).toBe(at);
    await page.close();
  }, 60_000);

  it('loads a scenario on the start page over a net, and the start page gives way (H177)', async () => {
    const page = await startPage();
    await button(page, 'Druckfertigung, vor dem Interview').click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    await button(page, 'Petri-Netz-Simulator: zur Startseite').click();
    await page.locator('.start').waitFor();
    await page
      .locator('.start input[type=file]')
      .setInputFiles(file('druckfertigung.scenario.json', readExample('druckfertigung.scenario.json')));
    await page.locator('.start').waitFor({ state: 'detached' });
    expect(await page.locator('.netname b').textContent()).toBe('druckfertigung');
    await page.close();
  }, 60_000);

  it('keeps the browser from opening a file that is dropped beside the drop area (H177)', async () => {
    const page = await startPage();
    const prevented = (type: string) =>
      page.evaluate((kind) => {
        const event = new Event(kind, { bubbles: true, cancelable: true });
        document.body.dispatchEvent(event);
        return event.defaultPrevented;
      }, type);
    expect(await prevented('dragover')).toBe(true);
    expect(await prevented('drop')).toBe(true);
    await button(page, 'Druckfertigung, vor dem Interview').click();
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('druckfertigung');
    expect(await prevented('dragover')).toBe(true);
    expect(await prevented('drop')).toBe(true);
    await page.close();
  }, 60_000);

  it('asks whether work rests outside an influence, and says so in the preview and the scenario (H179)', async () => {
    const page = await startPage();
    await page
      .locator('.start input[type=file]')
      .setInputFiles(file('reklamation.pnml', readExample('reklamation.pnml')));
    await expect.poll(() => page.locator('.netname b').textContent()).toBe('reklamation');
    await guide(page)
      .getByRole('button', { name: /^2 Interview/ })
      .click();
    await page.locator('.interview').waitFor();
    await page
      .getByRole('group', { name: /^Wirkt etwas von außen/ })
      .getByText('Ja', { exact: true })
      .click();
    const what = page.locator('fieldset.iv-q', { hasText: 'Was, und wann?' });
    await what.getByLabel('Name').fill('Arbeitszeit');
    await what.getByLabel(/^von/).fill('8');
    await what.getByLabel(/^bis/).fill('17');
    await what.getByLabel(/^Periode/).fill('24');
    await what.getByLabel('Ware prüfen').check();
    const rests = what.getByLabel(/^Begonnene Arbeit ruht außerhalb dieser Zeit/);
    expect(await rests.isChecked()).toBe(false);
    await rests.check();
    // An influence needs a run that counts time: one step gets a duration.
    await page.locator('.iv-steps').getByText('Ist-Prozess').click();
    await page
      .locator('main fieldset')
      .filter({ has: page.locator('legend', { hasText: 'Schritt' }) })
      .filter({ hasText: 'Ware prüfen' })
      .first()
      .getByLabel(/^Dauer in/)
      .fill('4');
    await button(page, 'JSON-Netz bilden').click();
    const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
    await proposal.getByText('Arbeitszeit').first().waitFor();
    expect(await proposal.textContent()).toContain('begonnene Arbeit ruht außerhalb');
    await proposal.getByRole('button', { name: 'Bestätigen' }).click();
    await expect.poll(() => guide(page).textContent()).toContain('Das Netz ist bereit.');
    // That the answer reaches the scenario and the run is checked in `tests/influence.test.ts`.
    expect(await page.getByRole('alert').count()).toBe(0);
    await page.close();
  }, 60_000);

  it('says why a file cannot be read and stays on the start page', async () => {
    const page = await startPage();
    await page
      .locator('.start input[type=file]')
      .setInputFiles(file('kaputt.wfn', 'start p_a "Anfang"\nt_x "Tun" : p_a -> p_fehlt\n'));
    await expect
      .poll(() => page.getByRole('alert').textContent())
      .toMatch(/kaputt\.wfn wurde nicht geladen:.*line 2/);
    expect(await page.getByRole('heading', { level: 1 }).count()).toBe(1);
    expect(await page.locator('.netname').count()).toBe(0);
    await page.close();
  }, 60_000);

  it('asks no other server for anything (R-3)', () => {
    expect(requests.length).toBeGreaterThan(5);
    for (const url of requests) expect(url.startsWith(site.url) || url.startsWith('data:'), url).toBe(true);
  });
});
