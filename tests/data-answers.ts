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
