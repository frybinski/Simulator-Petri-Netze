// Screenshots of the built application into docs/screens, for the look at it that every report needs.
// Run: npm run build && node packages/web/shoot.ts
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, join } from 'node:path';
import { chromium, type Page } from 'playwright';
import { complaintsInterview } from '../../tests/complaints.ts';
import { PRINT_SHOP } from '../../tests/data-answers.ts';

/** A control of the page itself: the guide strip under the header repeats the names of some of them. */
const own = (page: Page, name: string) =>
  page.getByRole('button', { name }).and(page.locator(':not(.guide *)'));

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
      // Read first: a file that is not there is a 404, and the head of a 200 is not sent yet.
      const body = await readFile(file);
      response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404).end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as { port: number };
  return { url: `http://127.0.0.1:${port}/`, close: () => server.close() };
}

/** The guide strip's way to the page of the result, and the wait until its table stands. */
const toResult = async (page: Page, timeout = 60_000) => {
  await page
    .getByRole('navigation', { name: 'Weg durch das Werkzeug' })
    .getByRole('button', { name: 'Zum Ergebnis' })
    .click();
  await page.getByRole('table', { name: 'Szenarien im Vergleich' }).waitFor({ timeout });
};
/** B1 with the interview C1, made a JSON net without a language model and confirmed: its scenarios have names. */
const jsonB1 = async (page: Page) => {
  await example(page, /^B1 /);
  await page
    .locator('input[type=file]')
    .setInputFiles(join(import.meta.dirname, '../../examples/druckfertigung.interview.json'));
  await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
  await own(page, 'JSON-Netz bilden').click();
  await page
    .getByRole('complementary', { name: 'Vorschlag' })
    .getByRole('button', { name: 'Bestätigen' })
    .click();
};
/** The complaints of examples/reklamation.pnml from the start page, answered with two scenarios, a JSON net, confirmed. */
const complaints = async (page: Page) => {
  await page.goto(page.url().split('?')[0]);
  await page
    .locator('.start input[type=file]')
    .setInputFiles(join(import.meta.dirname, '../../examples/reklamation.pnml'));
  await page.getByRole('navigation', { name: 'Weg durch das Werkzeug' }).waitFor();
  await page.locator('input[type=file]').setInputFiles({
    name: 'reklamation.interview.json',
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(complaintsInterview())),
  });
  await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
  await own(page, 'JSON-Netz bilden').click();
  await page
    .getByRole('complementary', { name: 'Vorschlag' })
    .getByRole('button', { name: 'Bestätigen' })
    .click();
};

const probe = join(import.meta.dirname, '../../docs/design/probe');
const forward = (page: Page) => page.getByRole('button', { name: /^(Schritt vor|Step forward)$/ });
const example = async (page: Page, name: RegExp) => {
  await page.getByRole('button', { name: 'Beispiele' }).click();
  await page.getByRole('button', { name }).click();
};
const steps = async (page: Page, count: number) => {
  for (let i = 0; i < count; i++) await forward(page).click();
  await page.waitForTimeout(600);
};

/** The states to look at: a name, the size of the window, and what to do before the shot. */
const shots: [name: string, width: number, height: number, act: (page: Page) => Promise<void>][] = [
  ['1-grundzustand', 1440, 900, async () => {}],
  [
    '2-beide-sichten',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
      await steps(page, 12);
      await page
        .getByRole('button', { name: /Auftrag wartet auf Druck/ })
        .first()
        .click();
      // The shot falls into the animation of the next bundle.
      await forward(page).click();
      await page.waitForTimeout(110);
    },
  ],
  [
    '3-reiter-ereignisse',
    1440,
    900,
    async (page) => {
      await steps(page, 12);
      await page.getByRole('tab', { name: /Ereignisse/ }).click();
    },
  ],
  ['4-schmal', 400, 800, async (page) => steps(page, 5)],
  [
    '5-pruefungen',
    1440,
    900,
    async (page) => {
      await example(page, /B5/);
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
      await example(page, /B7/);
      await steps(page, 2);
      await page.getByRole('tab', { name: 'Struktur' }).click();
    },
  ],
  ['7-szenario', 1440, 900, async (page) => page.getByRole('tab', { name: 'Szenario' }).click()],
  [
    '8-aenderung',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
      // A change is written in the wfn dialect, which knows no resource places: B1, not the print shop.
      await example(page, /^B1 /);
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
    '10-englisch-schmal',
    400,
    800,
    async (page) => {
      await page.getByRole('button', { name: 'EN', exact: true }).click();
      await page.getByRole('tab', { name: 'Net view' }).click();
      await page.getByRole('tab', { name: 'Checks' }).click();
      await page.getByText('The net is sound').waitFor();
    },
  ],
  [
    '11-beispiele-ende',
    1440,
    900,
    async (page) => {
      await example(page, /B5/);
      await steps(page, 1);
      await page.getByRole('button', { name: 'Beispiele' }).click();
    },
  ],
  [
    '12-sprache',
    1440,
    900,
    async (page) => {
      // B1 with its language, in a run that counts steps.
      await example(page, /^B1 /);
      await page
        .getByRole('button', { name: /Drucker/ })
        .first()
        .waitFor();
      await steps(page, 12);
      await forward(page).click();
      await page.waitForTimeout(110);
    },
  ],
  [
    '13-sortierung',
    1440,
    900,
    async (page) => {
      await example(page, /Sortierhalle/);
      for (let i = 0; i < 9; i++) await page.getByRole('button', { name: 'Fall einlegen' }).click();
      await page.getByLabel('Tempo').selectOption('8');
      await steps(page, 22);
      await forward(page).click();
      await page.waitForTimeout(20);
    },
  ],
  [
    '15-zustaende',
    1440,
    900,
    async (page) => {
      // Many raw parts and two pallets: the entry is crowded, and clamping waits for a pallet.
      await example(page, /B7/);
      for (let i = 0; i < 7; i++) await page.getByRole('button', { name: 'Fall einlegen' }).click();
      await page.getByLabel('Tempo').selectOption('8');
      await steps(page, 9);
    },
  ],
  // What an LLM proposed from the net and an interview, in one go (docs/design/probe): loaded as it is.
  ...(['a', 'b'] as const).map((answer): (typeof shots)[number] => [
    `16-llm-${answer}`,
    1440,
    900,
    async (page) => {
      // The proposals were made for B1: that net is chosen first.
      await example(page, /^B1 /);
      await page
        .locator('input[type=file]')
        .setInputFiles(['language', 'mapping'].map((kind) => join(probe, `antwort-${answer}.${kind}.json`)));
      await page
        .getByRole('button', { name: /Roboterarm/ })
        .first()
        .waitFor();
      await steps(page, 9);
    },
  ]),
  [
    '14-keine-fachsicht',
    1440,
    900,
    async (page) => {
      await page.locator('input[type=file]').setInputFiles({
        name: 'zwei-enden.wfn',
        mimeType: 'text/plain',
        buffer: Buffer.from(
          'start p_a "Anfang"\nend p_b "Ende B"\nend p_c "Ende C"\nt_x "Teilen" : p_a -> p_b, p_c\n',
        ),
      });
      await page.getByRole('alert').waitFor();
    },
  ],
  // The column for the selected element: the print shop after its run, the printing station chosen.
  ...(['20-leiste', '21-leiste-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    900,
    async (page) => {
      await page.getByLabel('Tempo').selectOption('8');
      await page.getByRole('button', { name: 'Lauf', exact: true }).click();
      await page.locator('.runbar .status', { hasText: 'beendet' }).waitFor();
      // By keyboard: on the narrow screen the station lies outside of what the view shows.
      await page.locator('.plan [role=button][aria-label^="Drucker Drucken"]').focus();
      await page.keyboard.press('Enter');
      await page.locator('.side').waitFor();
    },
  ]),
  // The assumptions of the run, set without a look at the net: a third printer, and the run with it.
  ...(['23-annahmen', '24-annahmen-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await page.getByLabel('Anzahl Drucker').fill('3');
      await page.getByLabel('Dauer Teil entnehmen').fill('1');
      await page.locator('.side').evaluate((side) => side.scrollTo(0, 0));
      await steps(page, 9);
    },
  ]),
  // The load of the run, said as a rate: six orders per period of 24, for five periods, at random.
  ...(['30-ankuenfte', '31-ankuenfte-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await page.getByLabel('Ankünfte je Zeitraum').fill('6');
      await page.getByLabel('Länge des Zeitraums').fill('24');
      await page.getByLabel('Zeiträume').fill('5');
      await page.getByLabel('zufällig verteilt').check();
      await page.locator('.side').evaluate((side) => side.scrollTo(0, 0));
      await steps(page, 9);
    },
  ]),
  // What a change brings: the run once with two printers, then with a third. The outcome stands above the
  // views at the end of the run, with the change from the run before and the two runs side by side (H168).
  ...(['32-ergebnis', '33-ergebnis-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    narrow ? 1400 : 1000,
    async (page) => {
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result').waitFor();
      await page.getByLabel('Anzahl Drucker').fill('3');
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result .chip').first().waitFor();
    },
  ]),
  // Before the run is at its end: no outcome yet, the way to the end is the button of the run bar, and the
  // column of assumptions says where the outcome will stand (H168).
  [
    '55-ergebnis-am-ende',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await page.locator('.side').evaluate((side) => side.scrollTo(0, side.scrollHeight));
    },
  ],
  // The page as it opens by itself: the print shop with data, and no other example in the menu.
  [
    '36-nur-druck',
    1440,
    900,
    async (page) => {
      // The bare address opens the start page since H176: the print shop with data is chosen there.
      await page.goto(page.url().split('?')[0]);
      await page.getByRole('button', { name: 'Druckerei mit Daten', exact: true }).click();
      await page.getByRole('group', { name: /Fachsicht/ }).waitFor();
      await page.getByRole('button', { name: 'Beispiele' }).click();
    },
  ],
  // The basic mode, for a user of the domain view: one view, the assumptions and the run.
  ...(['34-basis', '35-basis-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: /^Expertenansicht/ }).click();
      if (!narrow) await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await steps(page, 9);
    },
  ]),
  // The same at a station: what the run assumes about printing, above what happened there.
  [
    '25-annahmen-station',
    1440,
    900,
    async (page) => {
      await page.locator('.plan [role=button][aria-label^="Drucker Drucken"]').click();
      await page.getByLabel('Anzahl Drucker').fill('4');
      await steps(page, 12);
    },
  ],
  // A JSON net: one printer more is one document more, and printing takes as long as the order says.
  // Its orders are documents too: six per period of 24, for five periods, at random.
  [
    '26-annahmen-json',
    1440,
    1300,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await page.getByLabel('Länge des Zeitraums').fill('24');
      await page.getByLabel('Ankünfte je Zeitraum').fill('6');
      await page.getByLabel('Zeiträume').fill('5');
      await page.getByLabel('zufällig verteilt').check();
      await page.getByLabel('Anzahl Drucker').fill('3');
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result').waitFor();
    },
  ],
  // Time with unit and clock (H164): J3 at its end, the run bar says day and clock, the outcome durations.
  [
    '56-zeit-einheit-ende',
    1440,
    1300,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result').waitFor();
    },
  ],
  // The outcome above the views (Fabian, H168): J3 at the end of a first run, the tiles alone; after a second
  // run the change from the first and the table of both; and the same at 400 px.
  [
    '58-ergebnisband',
    1440,
    900,
    async (page) => {
      await example(page, /^J3 /);
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result').waitFor({ timeout: 15_000 });
    },
  ],
  ...(['59-ergebnisband-vergleich', '60-ergebnisband-schmal'] as const).map(
    (name, narrow): (typeof shots)[number] => [
      name,
      narrow ? 400 : 1440,
      narrow ? 1200 : 900,
      async (page) => {
        await example(page, /^J3 /);
        await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
        await own(page, 'Bis zum Ende rechnen').click();
        await page.locator('.result').waitFor({ timeout: 15_000 });
        await page.getByLabel('Sonnenuntergang').fill('23');
        await own(page, 'Bis zum Ende rechnen').click();
        await page.locator('.result .chip').first().waitFor({ timeout: 15_000 });
        if (narrow) await page.getByRole('button', { name: 'Annahmen schließen' }).click();
      },
    ],
  ),
  // The input of the method: a simple net, and what an interview adds to it. Proposed, with the net it
  // would give in the views; then confirmed, with the source of each value in the list of assumptions.
  ...(['27-vorschlag', '28-vorschlag-schmal', '29-vorschlag-bestaetigt'] as const).map(
    (name, index): (typeof shots)[number] => [
      name,
      index === 1 ? 400 : 1440,
      1000,
      async (page) => {
        await example(page, /Vorschlag aus dem Interview/);
        const proposal = page.getByRole('complementary', { name: 'Vorschlag' });
        await proposal.waitFor();
        if (index < 2) return;
        await proposal.getByRole('button', { name: 'Bestätigen' }).click();
        await page.getByLabel('Anzahl Drucker').fill('3');
        await page.locator('.side').evaluate((side) => side.scrollTo(0, 0));
        await steps(page, 9);
      },
    ],
  ),
  // JSON nets (order B). The print shop with data in the middle of its run, with the tokens of a place
  // and what the net says about it in the column.
  [
    '17-json-daten',
    1440,
    1000,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
      await steps(page, 17);
      await page.locator('.net [role=button][aria-label^="Stelle Teil gedruckt"]').click();
      await page.locator('.side .data').waitFor();
    },
  ],
  // The net of the source alone in the net view: a click on its transition shows its inscription with
  // the filter tuples of its arcs, and the bindings to fire under.
  [
    '18-json-belegungen',
    1440,
    1000,
    async (page) => {
      await example(page, /^J1 /);
      await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
      await page.getByRole('button', { name: 'Fachsicht ausblenden' }).click();
      await page.locator('.net [role=button][aria-label^="Transition Lieferung vorbereiten"]').click();
      await page.locator('.bindings li').first().waitFor();
    },
  ],
  [
    '19-json-schmal',
    400,
    800,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('tab', { name: /Ereignisse/ }).waitFor();
      await steps(page, 6);
      await page.getByRole('tab', { name: /Ereignisse/ }).click();
      await page.locator('.values summary').first().click();
    },
  ],
  // The sun of the print shop with data: by day, and at night when no print starts. Wide and narrow.
  ...(
    [
      ['37-sonne-tag', 1440, 8],
      ['38-sonne-nacht', 1440, 35],
      ['39-sonne-tag-schmal', 400, 8],
      ['40-sonne-nacht-schmal', 400, 35],
    ] as const
  ).map(([name, width, count]): (typeof shots)[number] => [
    name,
    width,
    width > 500 ? 900 : 800,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await steps(page, count);
    },
  ]),
  // The energy of the print shop with data: a later sunset, and the figures with the change from the run before.
  ...(['41-energie', '42-energie-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    narrow ? 1400 : 1000,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Annahmen des Laufs zeigen' }).click();
      await own(page, 'Bis zum Ende rechnen').click();
      await page.locator('.result').waitFor({ timeout: 15_000 });
      await page.getByLabel('Sonnenuntergang').fill('23');
      await own(page, 'Bis zum Ende rechnen').click();
      await page
        .locator('.result .tile', { hasText: 'Netzstrom' })
        .locator('.chip')
        .waitFor({ timeout: 15_000 });
    },
  ]),
  // The interview page for the simple net B1: the three parts, the element of a question marked in the net,
  // the proposal on the simulation page, and part 2 on a narrow screen.
  ...(
    [
      ['43-interview-kontext', 1440, 1, false],
      ['44-interview-ist', 1440, 2, false],
      ['45-interview-simulation', 1440, 3, false],
      ['46-interview-vorschlag', 1440, 0, true],
      ['47-interview-ist-schmal', 400, 2, false],
    ] as const
  ).map(([name, width, part, propose]): (typeof shots)[number] => [
    name,
    width,
    width > 500 ? 900 : 800,
    async (page) => {
      await example(page, /^B1 /);
      await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
      const pick = (label: RegExp) => page.getByRole('tab', { name: label });
      const say = (group: string) => page.getByRole('group', { name: group });
      await pick(/Kontext/).click();
      await page
        .getByLabel('Was macht der Betrieb, und wozu dient der Prozess?')
        .fill('Eine Druckerei für Ersatzteile aus dem 3D-Drucker.');
      await page
        .getByRole('combobox', { name: 'In welcher Zeiteinheit denken Sie über den Prozess?' })
        .selectOption('hours');
      await page
        .getByRole('group', { name: /Wirkt etwas von außen/ })
        .getByRole('button', { name: 'Nein' })
        .click();
      await pick(/Ist-Prozess/).click();
      await say('Schritt Drucker').getByLabel('Name').fill('Drucker');
      await say('Schritt Drucker').getByLabel('Anzahl').fill('2');
      await say('Schritt Drucker').getByLabel('Dauer in Stunden').fill('8');
      // The field for the words is folded until it is asked for.
      await say('Schritt Drucker')
        .getByRole('button', { name: 'Wie lange dauert der Schritt?: + Wortlaut dazu' })
        .click();
      await say('Schritt Drucker')
        .getByLabel('Wie lange dauert der Schritt?: Wortlaut')
        .fill('Ein Druck läuft im Schnitt acht Stunden.');
      await say('Schritt Teil entnehmen').getByLabel('Dauer in Stunden').fill('3');
      await say('Schritt Teil entnehmen').getByLabel('geschätzt').check();
      await page.getByLabel('Wie viele Fälle sind zu Beginn im Prozess?', { exact: true }).fill('4');
      await pick(/Gewünschte Simulation/).click();
      await page
        .getByRole('group', { name: 'Was soll die Simulation beantworten?' })
        .getByLabel('Durchsatz')
        .check();
      await page
        .getByRole('group', { name: 'Was soll die Simulation beantworten?' })
        .getByLabel('Wartezeiten')
        .check();
      await page.getByLabel('Ankünfte je Zeitraum').fill('6');
      await page.getByLabel(/Länge des Zeitraums/).fill('24');
      await page.getByLabel('Zeiträume').fill('2');
      await page.getByLabel('zufällig verteilt').check();
      if (propose) {
        await own(page, 'JSON-Netz bilden').click();
        await page.getByRole('complementary', { name: 'Vorschlag' }).waitFor();
        return;
      }
      await pick(part === 1 ? /Kontext/ : part === 2 ? /Ist-Prozess/ : /Gewünschte Simulation/).click();
      // The focus is in the group of the printing: its element is marked in the net view.
      if (part === 2) await say('Schritt Drucker').getByLabel('Name').focus();
      await page.waitForTimeout(300);
    },
  ]),
  // The interview on J3: what the net says is shown, not asked; the page offers B1 to begin with (H149).
  [
    '48-interview-beispiel',
    1440,
    900,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
      await page.getByRole('tab', { name: /Ist-Prozess/ }).click();
      await page.waitForTimeout(300);
    },
  ],
  // CP1: the interview C1 loaded on B1: the influence of part 1 filled; then the proposal with sun and energy.
  ...(
    [
      ['49-interview-einfluss', false],
      ['50-vorschlag-sonne-energie', true],
    ] as const
  ).map(([name, propose]): (typeof shots)[number] => [
    name,
    1440,
    900,
    async (page) => {
      await example(page, /^B1 /);
      await page
        .locator('input[type=file]')
        .setInputFiles(join(import.meta.dirname, '../../examples/druckfertigung.interview.json'));
      await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
      if (propose) {
        await own(page, 'JSON-Netz bilden').click();
        const column = page.getByRole('complementary', { name: 'Vorschlag' });
        await column.waitFor();
        // The influence and the power come last: the column shows its end.
        await column.evaluate((el) => {
          for (const e of [el, ...el.querySelectorAll('*')]) e.scrollTop = e.scrollHeight;
        });
      } else
        await page
          .getByRole('group', { name: 'Was, und wann?' })
          .getByLabel(/Begonnene Arbeit ruht/)
          .focus();
      await page.waitForTimeout(300);
    },
  ]),
  // Scenarios with a name (H170): the interview C1 on B1 with its two scenarios (part 3), the proposal that lists
  // them, the page of the result with the scenarios side by side (H177), and the column while one is shown.
  ...(
    [
      ['61-interview-szenarien', 900],
      ['62-vorschlag-szenarien', 900],
      ['63-szenarien-im-vergleich', 900],
      ['64-annahmen-szenario', 900],
    ] as const
  ).map(([name, height], index): (typeof shots)[number] => [
    name,
    1440,
    height,
    async (page) => {
      await example(page, /^B1 /);
      await page
        .locator('input[type=file]')
        .setInputFiles(join(import.meta.dirname, '../../examples/druckfertigung.interview.json'));
      await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
      if (index === 0) {
        await page.getByRole('tab', { name: /Gewünschte Simulation/ }).click();
        await page.getByLabel('Name des Szenarios').first().waitFor();
        await page.getByRole('group', { name: /Szenario 2/ }).scrollIntoViewIfNeeded();
        await page.waitForTimeout(300);
        return;
      }
      await own(page, 'JSON-Netz bilden').click();
      const column = page.getByRole('complementary', { name: 'Vorschlag' });
      await column.waitFor();
      if (index === 1) {
        await column.evaluate((el) => {
          for (const e of [el, ...el.querySelectorAll('*')]) e.scrollTop = e.scrollHeight;
        });
        await page.waitForTimeout(300);
        return;
      }
      await column.getByRole('button', { name: 'Bestätigen' }).click();
      await toResult(page);
      if (index === 3) await page.getByRole('button', { name: 'Lauf ansehen: Dritter Drucker' }).click();
      await page.waitForTimeout(300);
    },
  ]),
  // A JSON net from a simple net and the interview, without a language model (M-4): the footer with both buttons, the
  // proposal of the conversion, and the converted net with a place selected in the net view, showing its documents.
  ...(['65-interview-json-netz', '66-vorschlag-json-netz', '67-json-netz-stelle'] as const).map(
    (name, index): (typeof shots)[number] => [
      name,
      1440,
      900,
      async (page) => {
        await example(page, /^B1 /);
        await page
          .locator('input[type=file]')
          .setInputFiles(join(import.meta.dirname, '../../examples/druckfertigung.interview.json'));
        await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
        if (index === 0) {
          await own(page, 'JSON-Netz bilden').focus();
          await page.waitForTimeout(300);
          return;
        }
        await own(page, 'JSON-Netz bilden').click();
        const column = page.getByRole('complementary', { name: 'Vorschlag' });
        await column.waitFor();
        if (index === 1) {
          await page.waitForTimeout(300);
          return;
        }
        await column.getByRole('button', { name: 'Bestätigen' }).click();
        await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
        const place = page.locator('.net [role=button][aria-label^="Stelle Drucker"]');
        await place.focus();
        await page.keyboard.press('Enter');
        await page.locator('.data pre[data-index]').first().waitFor();
        await page.waitForTimeout(300);
      },
    ],
  ),
  // CP2: the column of the copilot with the server of the page and its models (faked), and the consent for the cloud.
  [
    '51-copilot-server',
    1440,
    900,
    async (page) => {
      await page.route('**/llm/v1/models', (route) =>
        route.fulfill({ json: { data: [{ id: 'gemma4:26b' }, { id: 'llama3.3:70b' }] } }),
      );
      await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
      await page.getByText('Aufrufe gehen an:').waitFor();
      await page.waitForTimeout(300);
    },
  ],
  [
    '52-copilot-einwilligung',
    1440,
    900,
    async (page) => {
      await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
      const column = page.getByRole('complementary', { name: 'Copilot' });
      await column.getByRole('radio', { name: /Anthropic/ }).check();
      await column.getByLabel('Schlüssel').fill('beispielschluessel');
      await column.getByRole('button', { name: 'Verbindung prüfen' }).click();
      await page.getByRole('dialog').waitFor();
      await page.waitForTimeout(300);
    },
  ],
  // CP4: the column with a proposal card on J3, and with a question; the answers are written by hand and faked.
  ...(
    [
      [
        '53-copilot-vorschlag',
        'Sonnenuntergang um 22 Uhr',
        {
          kind: 'proposal',
          note: 'Der Sonnenuntergang wird von 20 auf 22 Uhr gesetzt.',
          question: '',
          values: [
            {
              assumption: 'sunset:u_sonne',
              value: 22,
              quote: 'um 22 Uhr',
              from: 'sentence',
              estimated: false,
            },
            { assumption: 'power:t_druck', value: 300, quote: '300 Watt', from: 'sentence', estimated: true },
          ],
        },
      ],
      [
        '54-copilot-rueckfrage',
        'ein neuer Schritt Nachbearbeiten nach dem Drucken',
        {
          kind: 'question',
          note: '',
          question:
            'Ein neuer Schritt ändert den Aufbau des Prozesses. Das kann ich hier nicht vorschlagen. Welche Annahme soll sich ändern?',
          values: [],
        },
      ],
    ] as const
  ).map(([name, sentence, answer]): (typeof shots)[number] => [
    name,
    1440,
    900,
    async (page) => {
      await page.route('**/llm/v1/models', (route) =>
        route.fulfill({ json: { data: [{ id: 'gemma4:26b' }] } }),
      );
      await page.route('**/llm/v1/chat/completions', (route) =>
        route.fulfill({
          json: {
            model: 'gemma4:26b',
            choices: [
              { message: { role: 'assistant', content: JSON.stringify(answer) }, finish_reason: 'stop' },
            ],
          },
        }),
      );
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
      const column = page.getByRole('complementary', { name: 'Copilot' });
      await column.getByRole('radio', { name: 'Server dieser Seite' }).waitFor();
      await page.waitForTimeout(500);
      await column.getByLabel('Satz für den Copilot').fill(sentence);
      await column.getByLabel('Satz für den Copilot').press('Enter');
      await column.getByRole('region').waitFor();
      await page.waitForTimeout(300);
    },
  ]),
  // The copilot while it waits: the time waited against the limit, and a bar that runs (H166).
  [
    '57-copilot-wartet',
    1440,
    900,
    async (page) => {
      await page.route('**/llm/v1/models', (route) =>
        route.fulfill({ json: { data: [{ id: 'gemma4:26b' }] } }),
      );
      // No answer: the call stays open while the shot is taken.
      await page.route('**/llm/v1/chat/completions', () => undefined);
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
      const column = page.getByRole('complementary', { name: 'Copilot' });
      await column.getByRole('radio', { name: 'Server dieser Seite' }).waitFor();
      await page.waitForTimeout(500);
      await column.getByLabel('Satz für den Copilot').fill('Sonnenuntergang um 22 Uhr');
      await column.getByLabel('Satz für den Copilot').press('Enter');
      await column.getByRole('status').waitFor();
      await page.waitForTimeout(3200);
    },
  ],
  // A definition changed in the column, before it is applied.
  [
    '22-json-anpassen',
    1440,
    1000,
    async (page) => {
      await example(page, /^J3 /);
      await page.getByRole('button', { name: 'Netzsicht einblenden' }).click();
      await page.locator('.net [role=button][aria-label^="Stelle Drucker frei"]').click();
      const text = page.locator('.side textarea');
      const more = '"Drucker 2"\n        },\n        {\n          "name": "Drucker 3"';
      await text.fill((await text.inputValue()).replace('"Drucker 2"', more));
      await text.evaluate((area) => area.scrollTo(0, 0));
    },
  ],
  // Many runs per scenario (Q-2): the page of the result with the mean and span of 10 runs on B1 as a JSON net, and
  // while 100 runs compute (H177).
  ...(['68-ergebnis-viele-laeufe', '69-ergebnis-rechnet'] as const).map(
    (name, index): (typeof shots)[number] => [
      name,
      1440,
      900,
      async (page) => {
        await jsonB1(page);
        await toResult(page);
        if (index === 0) {
          await page.waitForTimeout(500);
          return;
        }
        await page.getByLabel('Läufe je Szenario').selectOption('100');
        await page.locator('.oc progress').waitFor();
        await page.waitForTimeout(150);
      },
    ],
  ),
  // Data and rules for the cases from the interview (MVP step 3, CP6): the footer of the interview page with the new button,
  // and the preview of the proposal for B1 with C1. The answer of the model is written by hand and faked (EC-14).
  ...(['70-vorschlag-daten', '71-interview-daten-knopf'] as const).map(
    (name, index): (typeof shots)[number] => [
      name,
      1440,
      900,
      async (page) => {
        await page.route('**/llm/v1/models', (route) =>
          route.fulfill({ json: { data: [{ id: 'gemma4:26b' }] } }),
        );
        await page.route('**/llm/v1/chat/completions', (route) =>
          route.fulfill({
            json: {
              model: 'gemma4:26b',
              choices: [
                {
                  message: { role: 'assistant', content: JSON.stringify(PRINT_SHOP) },
                  finish_reason: 'stop',
                },
              ],
            },
          }),
        );
        await example(page, /^B1 /);
        await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
        await page.getByRole('radio', { name: 'Server dieser Seite' }).waitFor();
        await page.waitForFunction(
          () => !document.querySelector<HTMLInputElement>('input[name=route]')?.disabled,
        );
        await page
          .locator('input[type=file]')
          .setInputFiles(join(import.meta.dirname, '../../examples/druckfertigung.interview.json'));
        await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
        // The checkbox beside the button is on while a route is ready, so the one button asks the model.
        const data = own(page, 'JSON-Netz bilden');
        await page.getByRole('checkbox', { name: /vom Sprachmodell ergänzen/ }).waitFor();
        await page.waitForFunction(
          () => document.querySelector<HTMLInputElement>('.iv-enrich input')?.checked,
        );
        if (index === 1) {
          await data.focus();
          await page.waitForTimeout(300);
          return;
        }
        await data.click();
        await page.getByRole('complementary', { name: 'Vorschlag' }).getByText('Probelauf').waitFor();
        // The column of the copilot is shut here: the preview is what is to be seen.
        await page.getByRole('button', { name: 'Copilot ein- oder ausblenden' }).click();
        await page.waitForTimeout(400);
      },
    ],
  ),
];

// The page of the result for the complaints with two scenarios (H177), wide and at 400 px, and the end of the
// interview with the one primary button and the checkbox, with a route to a language model ready (faked) or not.
shots.push(
  ...(['76-ergebnis-seite', '76-ergebnis-seite-schmal'] as const).map(
    (name, narrow): (typeof shots)[number] => [
      name,
      narrow ? 400 : 1440,
      narrow ? 1400 : 1100,
      async (page) => {
        await complaints(page);
        await toResult(page);
        await page.waitForTimeout(400);
      },
    ],
  ),
  ...(
    [
      ['77-interview-ende', 1440, true],
      ['77-interview-ende-ohne-weg', 1440, false],
      ['77-interview-ende-schmal', 400, true],
    ] as const
  ).map(([name, width, route]): (typeof shots)[number] => [
    name,
    width,
    width > 500 ? 900 : 800,
    async (page) => {
      if (route)
        await page.route('**/llm/v1/models', (r) => r.fulfill({ json: { data: [{ id: 'gemma4:31b' }] } }));
      await page.goto(page.url().split('?')[0]);
      await page
        .locator('.start input[type=file]')
        .setInputFiles(join(import.meta.dirname, '../../examples/reklamation.pnml'));
      await page.getByRole('navigation', { name: 'Weg durch das Werkzeug' }).waitFor();
      await page.locator('input[type=file]').setInputFiles({
        name: 'reklamation.interview.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(complaintsInterview())),
      });
      await page.getByRole('button', { name: 'Interview zum Netz öffnen' }).click();
      await page.getByRole('tab', { name: /Gewünschte Simulation/ }).click();
      if (route)
        await page.waitForFunction(
          () => document.querySelector<HTMLInputElement>('.iv-enrich input')?.checked,
        );
      await page.waitForTimeout(400);
    },
  ]),
);

// The start page (H176): at the bare address, wide, narrow, and with a file dragged over the area.
shots.push(
  ...(['72-startseite', '74-startseite-schmal'] as const).map((name, narrow): (typeof shots)[number] => [
    name,
    narrow ? 400 : 1440,
    900,
    async (page) => {
      await page.goto(page.url().split('?')[0]);
      await page.getByRole('heading', { level: 1 }).waitFor();
      // Keyboard focus on the button of the file dialog.
      await page.getByRole('button', { name: 'PNML-Datei wählen' }).focus();
    },
  ]),
  [
    '75-startseite-ziehen',
    1440,
    900,
    async (page) => {
      await page.goto(page.url().split('?')[0]);
      await page.getByRole('heading', { level: 1 }).waitFor();
      await page
        .locator('.start .drop')
        .dispatchEvent('dragover', { dataTransfer: await page.evaluateHandle(() => new DataTransfer()) });
    },
  ],
  // The strip after a PNML file, on the simulation page, as the page opens it.
  [
    '73-leiste',
    1440,
    900,
    async (page) => {
      await page.goto(page.url().split('?')[0]);
      await page
        .locator('.start input[type=file]')
        .setInputFiles(join(import.meta.dirname, '../../tests/fixtures/reklamation.pnml'));
      await page.getByRole('navigation', { name: 'Weg durch das Werkzeug' }).waitFor();
      await page.waitForTimeout(600);
    },
  ],
);

// The timeline and what the hall says of waiting and resting (H182): the print shop with data and the sun.
/** The print shop J3, its scenario with work that rests outside the sun if `rests`, run to its end. */
const sunRun = async (page: Page, rests: boolean) => {
  await example(page, /^J3 /);
  await page.locator('.netname b', { hasText: 'druckerei-daten' }).waitFor();
  if (rests) {
    const scenario = JSON.parse(
      await readFile(join(import.meta.dirname, '../../examples/druckerei-daten.scenario.json'), 'utf8'),
    );
    for (const provider of scenario.providers) provider.rests = true;
    await page.locator('input[type=file]').setInputFiles({
      name: 'druckerei-daten.scenario.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(scenario)),
    });
  }
  await own(page, 'Bis zum Ende rechnen').click();
  // The timeline is folded in a window that is not tall: open it, as a person would.
  const head = page.getByRole('button', { name: 'Zeitleiste' });
  if ((await head.getAttribute('aria-expanded')) === 'false') await head.click();
  await page.locator('.timeline .tl-sentence').waitFor({ timeout: 30_000 });
  await page.getByLabel('Zeit im Lauf').waitFor();
  await page.waitForFunction(() =>
    document.querySelector('.runbar .status')?.textContent?.includes('beendet'),
  );
};
/** Moves the timeline from its beginning, one step at a time, until `selector` is in the hall. */
const until = async (page: Page, selector: string) => {
  const range = page.getByLabel('Zeit im Lauf');
  await range.focus();
  await range.press('Home');
  for (let i = 0; i < 80 && (await page.locator(selector).count()) === 0; i++)
    await range.press('ArrowRight');
  await page.waitForTimeout(700);
};
shots.push(
  [
    '78-zeitleiste-ende',
    1440,
    900,
    async (page) => {
      await sunRun(page, false);
      await page.waitForTimeout(500);
    },
  ],
  [
    '79-zeitleiste-nacht',
    1440,
    900,
    async (page) => {
      await sunRun(page, false);
      await until(page, '.plan .badge.shut');
    },
  ],
  [
    '80-ruhende-station',
    1440,
    900,
    async (page) => {
      await sunRun(page, true);
      await until(page, '.plan .station.resting');
    },
  ],
  [
    '81-zeitleiste-schmal',
    400,
    900,
    async (page) => {
      await sunRun(page, true);
      await until(page, '.plan .station.resting');
    },
  ], // The rows "where it jams" unfolded: per place when objects waited, how many and why.
  [
    '82-zeitleiste-engpaesse',
    1440,
    900,
    async (page) => {
      await sunRun(page, false);
      await until(page, '.plan .badge.shut');
      await page.locator('.tl-jams-head').click();
      await page.waitForTimeout(400);
    },
  ],
);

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
      // The shots show all examples; the page by itself offers the print shop with data alone.
      await page.goto(`${url}?examples=all`);
      await page.evaluate(() => document.fonts.ready);
      await act(page);
      await page.screenshot({ path: join(out, `${name}-${theme}.png`) });
      await page.close();
    }
  await browser.close();
  close();
}
