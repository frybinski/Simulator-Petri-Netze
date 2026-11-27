// Design draft (UI-13): the standard picture of each idiom on one sheet. Each picture is a part of the
// computed domain view of an example net; what is not meant steps back.
import { drawDomain } from './domain.js';
import { chevron } from './draw.js';

const [W, H] = [216, 110];

/** The part of a scene around some of its pictures: at least in real size, in the proportions of the sheet. */
function around(scene, keys, { left = 0, right = 0, up = 0, down = 0, pad = 14 } = {}) {
  const stock = (key) => {
    const at = scene.layout.stocks[key];
    return at && { x: at.x, y: at.y - 13, w: 44, h: 26 };
  };
  const boxes = keys.map(
    (key) => scene.layout.elements[key] ?? stock(key) ?? scene.layout.frames.find((f) => f.fragment === key),
  );
  const x1 = Math.min(...boxes.map((b) => b.x)) - pad - left;
  const y1 = Math.min(...boxes.map((b) => b.y)) - pad - up;
  const x2 = Math.max(...boxes.map((b) => b.x + b.w)) + pad + right;
  const y2 = Math.max(...boxes.map((b) => b.y + b.h)) + pad + down;
  const scale = Math.max((x2 - x1) / W, (y2 - y1) / H, 1);
  return `${(x1 + x2 - W * scale) / 2} ${(y1 + y2 - H * scale) / 2} ${W * scale} ${H * scale}`;
}

const part = (scene, focus, keys, room) =>
  drawDomain(scene, { focus, viewBox: around(scene, keys ?? focus, room) }).replace(
    / width="\d+" height="\d+"/,
    '',
  );
const plain = (content) => `<svg class="plan" viewBox="0 0 ${W} ${H}">${content}</svg>`;
const CAPTION = 30; // room for the name under a belt

const idioms = (s) => [
  [
    'Eintritt',
    'entry',
    'Hier erscheinen neue Objekte: hinter der Schwelle, auf dem ersten Band.',
    part(s.sequence, ['p_a'], undefined, { left: 12, down: CAPTION }),
  ],
  [
    'Austritt',
    'exit',
    'Hier verlassen Objekte den Ablauf. Die Zahl zählt sie.',
    part(s.sequence, ['p_c'], undefined, { right: 12 }),
  ],
  [
    'Warteplatz',
    'waiting-area',
    'Ein Band. Objekte warten darauf auf die nächste Station, vom Ende her aufgereiht.',
    part(s.sequence, ['p_b'], undefined, { down: CAPTION }),
  ],
  [
    'Station',
    'station',
    'Hier wird gearbeitet. Solange ein Objekt in Arbeit ist, liegt es in der Station, und sie ist markiert.',
    part(s.work, ['t_1']),
  ],
  [
    'Verzweigung',
    'branch',
    'Am Ende des Bands nehmen die Objekte einen der Wege. Welchen, zeigt das Bild nicht.',
    part(s.choice, ['p_1'], undefined, { right: 70, down: CAPTION }),
  ],
  [
    'Zusammenführung',
    'merge',
    'Wege treffen sich an einem Punkt. Dahinter läuft das Band weiter.',
    part(s.choice, ['p_2'], undefined, { left: 70, down: CAPTION }),
  ],
  [
    'Aufteilung',
    'split',
    'Aus einem Objekt wird je Weg eines. Der Balken liegt auf der Seite, auf der die Wege abgehen.',
    part(s.split, ['t_s'], undefined, { right: 70 }),
  ],
  [
    'Zusammenwarten',
    'join',
    'Die Station beginnt erst, wenn auf jedem Zulauf ein Objekt wartet.',
    part(s.split, ['t_j', 'p_4', 'p_5'], ['t_j'], { left: 90, down: 16 }),
  ],
  [
    'Belegung',
    'occupancy',
    'Felder in der Station zeigen, wie viel einer Kapazität frei und belegt ist.',
    part(s.resources, ['t_2', 'r_m'], ['t_2'], { down: 18 }),
  ],
  [
    'Umlauf',
    'circulation',
    'Träger werden am Vorrat entnommen und kommen auf einem eigenen Weg dorthin zurück.',
    part(s.resources, ['r_pal'], ['r_pal'], { pad: 6, up: 34, down: 34, left: 20, right: 110 }),
  ],
  [
    'Folge',
    'sequence',
    'Band und Station wechseln sich von links nach rechts ab. Als Zweig liegt eine Folge in einer eigenen Bahn.',
    part(s.sequence, ['p_b', 't_2'], undefined, { pad: 8, down: 14 }),
  ],
  [
    'Rückweg',
    'return-path',
    'Ein gepunkteter Weg führt zu einer früheren Stelle des Ablaufs zurück.',
    part(s.default, ['p_entnommen'], undefined, { pad: 8, left: 20, right: 60, down: 100 }),
  ],
  [
    'Bereich',
    'area',
    'Ein Rahmen fasst zusammen, was sich nicht als Folge oder Zweig zeigen lässt.',
    part(s.area, ['t_a', 'p_2', 't_b', 'p_3'], ['f2'], { pad: 10 }),
  ],
  [
    'Weg',
    'path',
    'Eine Verbindung innerhalb eines Bereichs, mit ihrer Richtung.',
    plain(`<path class="link" d="M34 55H182"/>${chevron(178, 55)}`),
  ],
  [
    'Objekt',
    'object',
    'Das, was durch den Ablauf läuft: ein Auftrag, ein Teil, ein Fall.',
    plain(
      [86, 108, 130]
        .map((x) => `<rect class="object" x="${x - 6}" y="49" width="12" height="12" rx="3"/>`)
        .join(''),
    ),
  ],
];

export const renderSheet = (scenes) => `<main class="sheet">
  <h1>Standarddarstellung der Idiome</h1>
  <p class="lead">Die Fachsicht setzt jedes Netz aus diesen Bildern zusammen, als Halle von oben: Bänder, auf denen Objekte warten, Stationen, die arbeiten, Bahnen um die Zweige. Jedes Bild ist ein Ausschnitt aus der <b>berechneten</b> Fachsicht eines Beispielnetzes; was nicht gemeint ist, tritt zurück. Flächen, Linien und Schrift sind neutral; die Markierfarbe tragen nur die Objekte und was gerade belegt oder in Arbeit ist. Zwei Idiome haben kein eigenes Bild: Der <b>Durchgang</b> (stille Transition) ist die durchlaufende Linie, die <b>Gruppe</b> (Kantengewicht über 1) eine Zahl am Bild.</p>
  <dl class="legend">${idioms(scenes)
    .map(
      ([name, id, sentence, picture]) =>
        `<div class="entry">${picture}<div><dt>${name} <code>${id}</code></dt><dd>${sentence}</dd></div></div>`,
    )
    .join('')}</dl>
</main>`;
