import type { CaseDataAnswer } from '@petri/copilot';

// Answers written by hand after the template `case-data`, version 1, for the tests of the tool and of the page.
// No call to a real language model was made: they are what a model that follows the schema could answer.
const entry = (quote: string, from: 'interview' | 'net' = 'interview', estimated = false) => ({
  quote,
  from,
  estimated,
});

/** What a model could answer for B1 with C1: a share of every fifth part, a repeat that ends, a duration from the data. */
export const PRINT_SHOP: CaseDataAnswer = {
  note: 'Jeder Fall trägt Druckzeit, Fehldrucke und einen Zähler.',
  fields: [
    {
      name: 'druckzeit',
      type: 'integer',
      values: ['4', '6', '8'],
      ...entry('Ein Druck läuft im Schnitt acht Stunden.', 'interview', true),
    },
    {
      name: 'fehldrucke',
      type: 'integer',
      values: ['0', '0', '0', '0', '1'],
      ...entry('Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.', 'interview', true),
    },
    { name: 'drucke', type: 'integer', values: ['0'], ...entry('Drucken', 'net', true) },
  ],
  guards: [
    {
      transition: 't_fehl',
      expression: 'case.drucke <= case.fehldrucke',
      ...entry('Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.'),
    },
    {
      transition: 't_gut',
      expression: 'case.drucke > case.fehldrucke',
      ...entry('Etwa jedes fünfte Teil ist ein Fehldruck und wird neu gedruckt.'),
    },
  ],
  updates: [
    { transition: 't_druck', field: 'drucke', expression: 'case.drucke + 1', ...entry('wird neu gedruckt') },
  ],
  delays: [
    {
      transition: 't_druck',
      expression: 'case.druckzeit',
      ...entry('Ein Druck läuft im Schnitt acht Stunden.'),
    },
  ],
  missing: ['Ein dritter Drucker ist eine Annahme, kein Feld.'],
};

/** For the sorting hall: where a parcel goes depends on its destination and on whether it is express. */
export const HALL_ANSWER: CaseDataAnswer = {
  note: 'Jedes Paket hat ein Ziel und ist Express oder nicht.',
  fields: [
    { name: 'ziel', type: 'string', values: ['A', 'B'], ...entry('Pakete mit Ziel und Gewicht.') },
    {
      name: 'express',
      type: 'boolean',
      values: ['false', 'false', 'false', 'true'],
      ...entry('Expresspakete gehen an das Expresstor', 'interview', true),
    },
  ],
  guards: [
    { transition: 't_zu_x', expression: 'case.express', ...entry('Expresspakete gehen an das Expresstor') },
    {
      transition: 't_zu_a',
      expression: '!case.express && case.ziel == "A"',
      ...entry('je nach Ziel an Tor 1 oder Tor 2'),
    },
    {
      transition: 't_zu_b',
      expression: '!case.express && case.ziel == "B"',
      ...entry('je nach Ziel an Tor 1 oder Tor 2'),
    },
  ],
  updates: [],
  delays: [],
  missing: [],
};

/** The steps of `tests/fixtures/reklamation.pnml` by what they do; their ids are those of a discovered net. */
export const RECLAIM_STEPS = {
  decide: 'c4e8d2a6-1b7f-4c93-a0e5-2d3f4a5b6c04',
  refund: 'e9b1f3c7-6a2d-4e58-9c0b-7d8e9f0a1b05',
  reject: 'a2c4e6f8-0b1d-4f3a-8e5c-9a7b6c5d4e06',
  ask: 'f1e2d3c4-b5a6-4978-8a9b-0c1d2e3f4a07',
};

/** For the complaints: who is refunded, who is rejected, who is asked once, and who decided. */
export const RECLAIM: CaseDataAnswer = {
  note: 'Jede Reklamation trägt Warenwert, ob sie abgelehnt wird und ob nachgefragt wird.',
  fields: [
    {
      name: 'warenwert',
      type: 'integer',
      values: ['30', '120', '45', '200', '80', '60'],
      ...entry('Reklamationen mit Warenwert und Grund.', 'interview', true),
    },
    {
      name: 'ablehnen',
      type: 'boolean',
      values: ['false', 'false', 'true'],
      ...entry('etwa jede dritte Reklamation abgelehnt', 'interview', true),
    },
    {
      name: 'rueckfragen',
      type: 'integer',
      values: ['0', '0', '0', '0', '0', '0', '0', '0', '0', '1'],
      ...entry('bei jeder zehnten fragen wir einmal beim Kunden nach', 'interview', true),
    },
    { name: 'gefragt', type: 'integer', values: ['0'], ...entry('fragen wir einmal beim Kunden nach') },
    { name: 'entschieden_von', type: 'string', values: ['offen'], ...entry('Teamleitung') },
  ],
  guards: [
    {
      transition: RECLAIM_STEPS.ask,
      expression: 'case.gefragt < case.rueckfragen',
      ...entry('bei jeder zehnten fragen wir einmal beim Kunden nach'),
    },
    {
      transition: RECLAIM_STEPS.refund,
      expression: 'case.gefragt >= case.rueckfragen && (case.warenwert < 50 || !case.ablehnen)',
      ...entry('Bei einem Warenwert unter 50 Euro wird immer erstattet.'),
    },
    {
      transition: RECLAIM_STEPS.reject,
      expression: 'case.gefragt >= case.rueckfragen && case.warenwert >= 50 && case.ablehnen',
      ...entry('Sonst wird etwa jede dritte Reklamation abgelehnt'),
    },
  ],
  updates: [
    {
      transition: RECLAIM_STEPS.ask,
      field: 'gefragt',
      expression: 'case.gefragt + 1',
      ...entry('fragen wir einmal beim Kunden nach'),
    },
    {
      transition: RECLAIM_STEPS.decide,
      field: 'entschieden_von',
      expression: 'r_teamleitung.name',
      ...entry('Teamleitung'),
    },
  ],
  delays: [],
  missing: [],
};
