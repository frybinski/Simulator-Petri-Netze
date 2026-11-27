// Design draft (UI-13): the standard picture of each idiom on one sheet, as the legend of a plan.
import {
  chevron,
  entry,
  exit,
  frame,
  junction,
  object,
  objects,
  path,
  queue,
  route,
  slots,
  station,
  stock,
  zone,
} from './draw.js';

const y = 46;
const IDIOMS = [
  [
    'Eintritt',
    'entry',
    'Hier erscheinen neue Objekte.',
    `${route([
      [10, y],
      [206, y],
    ])}${entry(40, y, { n: 2 })}`,
  ],
  [
    'Austritt',
    'exit',
    'Hier verlassen Objekte den Ablauf. Die Zahl zählt sie.',
    `${route([
      [10, y],
      [190, y],
    ])}${exit(100, y, { count: 7 })}`,
  ],
  [
    'Warteplatz',
    'waiting-area',
    'Objekte warten hier auf die nächste Station.',
    `${route([
      [10, y],
      [206, y],
    ])}${zone(80, y, { n: 3 })}`,
  ],
  [
    'Station',
    'station',
    'Hier wird gearbeitet. Solange ein Objekt in Arbeit ist, ist die Station markiert.',
    `${route([
      [10, y],
      [206, y],
    ])}${station(56, y, 'Prüfen', { active: true, holding: true })}`,
  ],
  [
    'Verzweigung',
    'branch',
    'Wartende Objekte nehmen einen der Wege. Welchen, zeigt das Bild nicht.',
    `${route([
      [10, y],
      [206, y],
    ])}${route([
      [112, y],
      [112, 88],
      [206, 88],
    ])}${zone(34, y, { n: 1 })}${junction(112, y)}${chevron(160, y)}${chevron(160, 88)}`,
  ],
  [
    'Zusammenführung',
    'merge',
    'Wege treffen sich. Objekte laufen ohne eigenen Platz auf der Linie weiter.',
    `${route([
      [10, y],
      [206, y],
    ])}${route([
      [10, 88],
      [96, 88],
      [96, y],
    ])}${junction(96, y)}${queue(116, y, 2)}${chevron(50, y)}${chevron(50, 88)}`,
  ],
  [
    'Aufteilung',
    'split',
    'Aus einem Objekt wird je Weg eines.',
    `${route([
      [10, y],
      [206, y],
    ])}${route([
      [130, y],
      [150, y],
      [150, 88],
      [206, 88],
    ])}${station(26, y, 'Aufteilen', { comb: 'out' })}${chevron(180, y)}${chevron(180, 88)}`,
  ],
  [
    'Zusammenwarten',
    'join',
    'Die Station beginnt erst, wenn auf jedem Zulauf ein Objekt wartet.',
    `${route([
      [4, 24],
      [84, 24],
      [84, y],
      [206, y],
    ])}${route([
      [4, 76],
      [84, 76],
      [84, y],
    ])}${zone(14, 24, { n: 1 })}${zone(14, 76, { n: 0 })}${station(98, y, 'Fügen', { comb: 'in' })}`,
  ],
  [
    'Belegung',
    'occupancy',
    'Felder an der Station zeigen, wie viel einer Kapazität frei und belegt ist.',
    `${route([
      [10, 36],
      [206, 36],
    ])}${station(56, 36, 'Fräsen')}${slots(60, 68, 3, 1, 'Maschine')}`,
  ],
  [
    'Umlauf',
    'circulation',
    'Träger werden am Vorrat entnommen und kommen später dorthin zurück.',
    `${route([
      [4, 30],
      [212, 30],
    ])}${route(
      [
        [164, 30],
        [164, 84],
        [82, 84],
      ],
      { back: true },
    )}${chevron(124, 84, 180)}${station(10, 30, 'Auf', { w: 72 })}${station(128, 30, 'Ab', { w: 72 })}${stock(20, 84, 3, 2)}`,
  ],
  [
    'Folge',
    'sequence',
    'Die Linie führt von links nach rechts, mit einem Warteplatz vor jeder Station.',
    `${route([
      [4, y],
      [212, y],
    ])}${zone(10, y, { n: 1 })}${station(90, y, 'Station')}${chevron(204, y)}`,
  ],
  [
    'Rückweg',
    'return-path',
    'Ein Weg führt zu einer früheren Stelle des Ablaufs zurück.',
    `${route([
      [10, 30],
      [206, 30],
    ])}${route(
      [
        [170, 30],
        [170, 84],
        [46, 84],
        [46, 30],
      ],
      { back: true },
    )}${junction(170, 30)}${junction(46, 30)}${chevron(108, 84, 180)}${chevron(108, 30)}`,
  ],
  [
    'Bereich',
    'area',
    'Ein Rahmen fasst zusammen, was sich nicht als Folge oder Zweig zeigen lässt.',
    `${frame(6, 4, 204, 102, 'Bereich')}${path([
      [50, 52],
      [88, 52],
    ])}${path([
      [128, 52],
      [166, 52],
    ])}${path([
      [36, 64],
      [36, 88],
      [180, 88],
      [180, 66],
    ])}<rect class="pad" x="22" y="40" width="28" height="24" rx="4"/><rect class="box" x="88" y="38" width="40" height="28" rx="4"/><rect class="pad" x="166" y="40" width="28" height="24" rx="4"/>`,
  ],
  [
    'Weg',
    'path',
    'Eine Verbindung innerhalb eines Bereichs, mit ihrer Richtung.',
    `${path([
      [30, y],
      [186, y],
    ])}`,
  ],
  [
    'Objekt',
    'object',
    'Das, was durch den Ablauf läuft: ein Auftrag, ein Teil, ein Fall.',
    `${objects(108, y, 3)}`,
  ],
];

export const renderSheet = () => `<main class="sheet">
  <h1>Standarddarstellung der Idiome</h1>
  <p class="lead">Die Fachsicht setzt jedes Netz aus diesen Bildern zusammen. Linien, Flächen und Schrift sind neutral; die Markierfarbe tragen nur die Objekte und was gerade belegt oder in Arbeit ist. Zwei Idiome haben kein eigenes Bild: Der <b>Durchgang</b> (stille Transition) ist die durchlaufende Linie, die <b>Gruppe</b> (Kantengewicht über 1) eine Zahl am Bild.</p>
  <dl class="legend">${IDIOMS.map(
    ([name, id, sentence, picture]) =>
      `<div class="entry"><svg class="plan" viewBox="0 0 216 110" role="img" aria-label="${name}">${picture}</svg><div><dt>${name} <code>${id}</code></dt><dd>${sentence}</dd></div></div>`,
  ).join('')}</dl>
</main>`;

export { object };
