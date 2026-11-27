import type { Text } from '@petri/model';

/** What carries an idiom. */
export type Carrier = 'place' | 'transition' | 'fragment' | 'arc' | 'token';

/** The 17 fixed idioms of the domain view (table 1 of the order). `picture`: the idiom has a picture of its own. */
export const IDIOMS = [
  { id: 'entry', carrier: 'place', picture: true, names: { de: 'Eintritt', en: 'Entry' } },
  { id: 'exit', carrier: 'place', picture: true, names: { de: 'Austritt', en: 'Exit' } },
  { id: 'occupancy', carrier: 'place', picture: true, names: { de: 'Belegung', en: 'Occupancy' } },
  { id: 'circulation', carrier: 'place', picture: true, names: { de: 'Umlauf', en: 'Circulation' } },
  { id: 'branch', carrier: 'place', picture: true, names: { de: 'Verzweigung', en: 'Branch' } },
  { id: 'merge', carrier: 'place', picture: true, names: { de: 'Zusammenführung', en: 'Merge' } },
  { id: 'waiting-area', carrier: 'place', picture: true, names: { de: 'Warteplatz', en: 'Waiting area' } },
  { id: 'join', carrier: 'transition', picture: true, names: { de: 'Zusammenwarten', en: 'Join' } },
  { id: 'split', carrier: 'transition', picture: true, names: { de: 'Aufteilung', en: 'Split' } },
  {
    id: 'pass-through',
    carrier: 'transition',
    picture: false,
    names: { de: 'Durchgang', en: 'Pass-through' },
  },
  { id: 'station', carrier: 'transition', picture: true, names: { de: 'Station', en: 'Station' } },
  { id: 'sequence', carrier: 'fragment', picture: true, names: { de: 'Folge', en: 'Sequence' } },
  { id: 'return-path', carrier: 'fragment', picture: true, names: { de: 'Rückweg', en: 'Return path' } },
  { id: 'area', carrier: 'fragment', picture: true, names: { de: 'Bereich', en: 'Area' } },
  { id: 'group', carrier: 'arc', picture: false, names: { de: 'Gruppe', en: 'Group' } },
  { id: 'path', carrier: 'arc', picture: true, names: { de: 'Weg', en: 'Path' } },
  { id: 'object', carrier: 'token', picture: true, names: { de: 'Objekt', en: 'Object' } },
] as const satisfies readonly { id: string; carrier: Carrier; picture: boolean; names: Text }[];

export type Idiom = (typeof IDIOMS)[number]['id'];
