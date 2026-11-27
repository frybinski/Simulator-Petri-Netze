// Design draft (UI-13): the workspace in fixed states, drawn with the real tokens, stylesheet and idiom
// pictures. The content is example B1 and the real run of examples/druckfertigung.scenario.json.
import {
  arc,
  chevron,
  entry,
  exit,
  junction,
  object,
  place,
  queue,
  route,
  setObjectPicture,
  station,
  transition,
  zone,
} from './draw.js';

import { sorting } from './hall.js';

const T = {
  de: {
    domain: 'Fachsicht',
    net: 'Netzsicht',
    load: 'Laden',
    examples: 'Beispiele',
    about: 'Über',
    step: 'Schritt',
    tempo: 'Tempo',
    seed: 'Startwert',
    addCase: 'Fall einlegen',
    events: 'Ereignisse',
    checks: 'Prüfungen',
    structure: 'Struktur',
    scenario: 'Szenario',
    changes: 'Änderungen',
    netLabel: 'Netz',
    arrival: 'Zugang',
    showNet: 'Netzsicht einblenden',
    hideNet: 'Netzsicht ausblenden',
    fit: 'Einpassen',
    toStart: 'Anfang',
    back: 'Schritt zurück',
    play: 'Lauf',
    pause: 'Pause',
    forward: 'Schritt vor',
    theme: 'Farbschema wechseln',
    collapse: 'Bereich einklappen',
    expand: 'Bereich ausklappen',
    running: 'läuft',
    ready: 'bereit',
    paused: 'angehalten',
    name: 'Petri-Netz-Simulator',
  },
};

const ICONS = {
  toStart: '<path d="M4 3.5v9"/><path d="M12 3.5 6.5 8l5.5 4.5"/>',
  back: '<path d="M10 3.5 5 8l5 4.5"/>',
  forward: '<path d="M6 3.5 11 8l-5 4.5"/>',
  play: '<path d="M5.5 3.4v9.2L13 8z" fill="currentColor"/>',
  pause: '<path d="M5.5 3.5v9M10.5 3.5v9" stroke-width="2.5"/>',
  load: '<path d="M8 2.5v7.5M5 7l3 3 3-3"/><path d="M3 11.5v2h10v-2"/>',
  list: '<path d="M3 4h10M3 8h10M3 12h6"/>',
  theme: '<circle cx="8" cy="8" r="5.25"/><path d="M8 2.75a5.25 5.25 0 0 1 0 10.5z" fill="currentColor"/>',
  panes: '<rect x="2.5" y="3.5" width="11" height="9" rx="1.5"/><path d="M9.5 3.5v9"/>',
  fit: '<path d="M3 6V3h3M10 3h3v3M13 10v3h-3M6 13H3v-3"/>',
  plus: '<path d="M8 3.5v9M3.5 8h9"/>',
  down: '<path d="M4 6l4 4 4-4"/>',
  up: '<path d="M4 10l4-4 4 4"/>',
  close: '<path d="M4 4l8 8M12 4l-8 8"/>',
  info: '<circle cx="8" cy="8" r="5.75"/><path d="M8 7.25v3.5"/><path d="M8 5.1v.1" stroke-width="1.9"/>',
};
const icon = (name) =>
  `<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
const iconButton = (name, label, { primary = false, disabled = false } = {}) =>
  `<button class="icon-button${primary ? ' primary' : ''}" type="button" aria-label="${label}" title="${label}"${disabled ? ' disabled' : ''}>${icon(name)}</button>`;

/** The mark of the tool: a marked place, a transition, a place. */
const BRAND =
  '<svg width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><circle cx="4" cy="8" r="3.25" fill="currentColor"/><rect x="9.5" y="2.5" width="3" height="11" rx="1" fill="currentColor"/><circle cx="18" cy="8" r="2.5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>';

const L = {
  p_eingang: 'Auftrag eingegangen',
  p_wartet: 'Auftrag wartet auf Druck',
  p_gedruckt: 'Teil gedruckt',
  p_entnommen: 'Teil entnommen',
  p_gut: 'Auftrag versandfertig',
  t_eingang: 'Auftrag annehmen',
  t_druck: 'Drucken',
  t_entnahme: 'Entnehmen',
  t_gut: 'Teil in Ordnung',
  t_fehl: 'Fehldruck',
};

/** The domain view of B1. `m` is the marking; `moving` is the transition whose bundle is being animated. */
function domainView(m, moving, types = {}, names = L, looks = {}) {
  const L = names;
  /** Objects drawn after this look as the place says: the picture of its object type, or the square. */
  const as = (place) => {
    setObjectPicture(looks[place]);
    return '';
  };
  const y = 120;
  const low = 232;
  const n = (p) => m[p] ?? 0;
  return `<svg class="plan" viewBox="0 64 968 216" role="img" aria-label="Fachsicht des Netzes druckfertigung">
    ${route([
      [10, y],
      [956, y],
    ])}
    ${route(
      [
        [724, y],
        [724, low],
        [236, low],
        [236, y],
      ],
      { back: true },
    )}
    ${chevron(660, low, 180)}${chevron(330, low, 180)}${chevron(236, 176, -90)}${chevron(724, 180, 90)}
    ${as('p_eingang')}${entry(24, y, { n: n('p_eingang'), label: L.p_eingang })}
    ${station(104, y, L.t_eingang)}
    ${as('p_wartet')}${junction(236, y)}${queue(252, y, n('p_wartet'), L.p_wartet)}
    ${station(304, y, L.t_druck, { picture: types.t_druck })}
    ${as('p_gedruckt')}${zone(434, y, { n: n('p_gedruckt'), label: L.p_gedruckt, picture: types.p_gedruckt })}
    ${station(516, y, L.t_entnahme)}
    ${as('p_entnommen')}${zone(646, y, { n: n('p_entnommen'), label: L.p_entnommen })}${junction(724, y)}
    ${station(752, y, L.t_gut, { active: moving === 't_gut' })}
    ${exit(884, y, { count: n('p_gut'), label: L.p_gut })}
    ${station(428, low, L.t_fehl, { active: moving === 't_fehl' })}
  </svg>`;
}

/** The net view of B1. */
function netView(m, moving) {
  const y = 120;
  const x = {
    p_eingang: 40,
    t_eingang: 104,
    p_wartet: 168,
    t_druck: 232,
    p_gedruckt: 296,
    t_entnahme: 360,
    p_entnommen: 424,
    t_gut: 488,
    p_gut: 552,
  };
  const n = (p) => m[p] ?? 0;
  const enabled = {
    t_eingang: n('p_eingang'),
    t_druck: n('p_wartet'),
    t_entnahme: n('p_gedruckt'),
    t_gut: n('p_entnommen'),
    t_fehl: n('p_entnommen'),
  };
  const state = (t) => (moving === t ? 'firing' : enabled[t] > 0 ? 'enabled' : '');
  const order = Object.keys(x);
  const arcs = order.slice(0, -1).map((id, i) => {
    const fromPlace = id.startsWith('p_');
    return arc([
      [x[id] + (fromPlace ? 15 : 7), y],
      [x[order[i + 1]] - (fromPlace ? 9 : 17), y],
    ]);
  });
  return `<svg class="net" viewBox="8 56 578 200" role="img" aria-label="Netzsicht des Netzes druckfertigung">
    ${arcs.join('')}
    ${arc([
      [424, y + 15],
      [424, 212],
      [305, 212],
    ])}
    ${arc([
      [289, 212],
      [168, 212],
      [168, y + 17],
    ])}
    ${order.map((id) => (id.startsWith('p_') ? place(x[id], y, { tokens: n(id), label: L[id], beside: id === 'p_wartet' || id === 'p_entnommen' }) : transition(x[id], y, { label: L[id], state: state(id) }))).join('')}
    <g class="${state('t_fehl')}"><rect class="shape" x="289" y="193" width="14" height="38" rx="2"/><text class="caption strong" x="296" y="246">${L.t_fehl}</text></g>
    ${moving === 't_fehl' ? '<circle class="token" cx="424" cy="178" r="3.2"/>' : ''}
  </svg>`;
}

const EVENTS = [
  ['Auftrag annehmen', 'p_eingang −1 → p_wartet +1'],
  ['Auftrag annehmen', 'p_eingang −1 → p_wartet +1'],
  ['Auftrag annehmen', 'p_eingang −1 → p_wartet +1'],
  ['Drucken', 'p_wartet −1 → p_gedruckt +1'],
  [null, 'p_eingang +2'],
  ['Drucken', 'p_wartet −1 → p_gedruckt +1'],
  ['Entnehmen', 'p_gedruckt −1 → p_entnommen +1'],
  ['Teil in Ordnung', 'p_entnommen −1 → p_gut +1'],
  ['Auftrag annehmen', 'p_eingang −1 → p_wartet +1'],
  ['Auftrag annehmen', 'p_eingang −1 → p_wartet +1'],
  ['Entnehmen', 'p_gedruckt −1 → p_entnommen +1'],
  ['Drucken', 'p_wartet −1 → p_gedruckt +1'],
];

/**
 * state: 'default' (B1 just loaded), 'both' (both views, bundle 13 being animated), 'tab' (after bundle 12,
 * the tab with the events open), 'narrow' (as 'both' on a narrow screen, the domain view on top).
 */
export function renderApp(state, lang = 'de', language) {
  const t = T[lang];
  const running = state === 'both' || state === 'narrow';
  const marking =
    state === 'default'
      ? { p_eingang: 1 }
      : running
        ? { p_wartet: 2, p_gedruckt: 1, p_gut: 1 }
        : { p_wartet: 2, p_gedruckt: 1, p_entnommen: 1, p_gut: 1 };
  const moving = running ? 't_fehl' : undefined;
  const step = state === 'default' ? 0 : running ? 13 : state.startsWith('sorting-') ? 1284 : 12;
  const both = running;
  // With the example language: a printer, an order and a tray, each with a picture of its own.
  const picture = (id) => language?.types.find((type) => type.id === id)?.picture;
  const typed = state === 'language';
  // An object is an order until it is printed and a part from then on.
  const looks = typed
    ? {
        p_eingang: picture('auftrag'),
        p_wartet: picture('auftrag'),
        p_gedruckt: picture('teil'),
        p_entnommen: picture('teil'),
      }
    : {};
  const types = typed ? { t_druck: picture('drucker'), p_gedruckt: picture('ablage') } : {};
  const names = typed
    ? { ...L, t_druck: 'Drucker', p_gedruckt: 'Ablage am Drucker', t_entnahme: 'Teil entnehmen' }
    : L;
  // The comparison: another net, a sorting hall, in the picture language of the draft and as a variant.
  const sortingStyle = state.startsWith('sorting-') ? state.slice(8) : undefined;
  const domain = sortingStyle
    ? sorting(sortingStyle)
    : domainView(marking, moving, types, names, looks).replace(
        '</svg>',
        `${moving ? object(660, 232) : ''}</svg>`,
      );

  const rows = EVENTS.map(
    ([label, moved], i) =>
      `<li class="row" ${i === 11 ? 'aria-current="true"' : ''}><span class="seq">${i + 1}</span><span>${label ?? `<span class="kind">${t.arrival}</span>`}</span><span class="moved">${moved}</span></li>`,
  ).join('');

  return `<div class="app">
  <header class="header">
    <span class="brand">${BRAND}<span class="wide">${t.name}</span></span>
    <span class="netname"><span>${t.netLabel}</span><b>${sortingStyle ? 'sortierung' : 'druckfertigung'}</b></span>
    <span class="group"><button class="button" type="button" title="${t.load}">${icon('load')}<span class="wide">${t.load}</span></button><button class="button" type="button" title="${t.examples}">${icon('list')}<span class="wide">${t.examples}</span></button></span>
    <span class="spacer"></span>
    <span class="segmented" role="group" aria-label="Sprache"><button type="button" aria-pressed="true">DE</button><button type="button" aria-pressed="false">EN</button></span>
    ${iconButton('theme', t.theme)}
    <button class="button wide" type="button">${t.about}</button>
    <button class="icon-button narrow" type="button" aria-label="${t.about}" title="${t.about}">${icon('info')}</button>
  </header>
  <main class="views ${both ? 'both' : ''}">
    <div class="view-tabs" role="tablist"><button class="tab" role="tab" aria-selected="true">${t.domain}</button><button class="tab" role="tab" aria-selected="false">${t.net}</button></div>
    <section class="view" aria-label="${t.domain}">
      <div class="view-head"><h2>${t.domain}</h2><span class="spacer"></span>${iconButton('fit', t.fit)}${both ? '' : iconButton('panes', t.showNet)}</div>
      <div class="view-body">${domain}</div>
    </section>
    ${
      both
        ? `<section class="view" aria-label="${t.net}" ${state === 'narrow' ? 'hidden' : ''}>
      <div class="view-head"><h2>${t.net}</h2><span class="spacer"></span>${iconButton('fit', t.fit)}${iconButton('close', t.hideNet)}</div>
      <div class="view-body">${netView(marking, moving)}</div>
    </section>`
        : ''
    }
  </main>
  <div class="runbar" role="toolbar" aria-label="Lauf">
    <div class="transport">${iconButton('toStart', t.toStart, { disabled: step === 0 })}${iconButton('back', t.back, { disabled: step === 0 })}${iconButton(running ? 'pause' : 'play', running ? t.pause : t.play, { primary: true })}${iconButton('forward', t.forward)}</div>
    <div class="field"><span>${t.step}</span><output>${step}</output></div>
    <label class="field"><span>${t.tempo}</span><select><option>1×</option></select></label>
    <label class="field"><span>${t.seed}</span><input type="number" value="1" min="0"></label>
    <span class="spacer"></span>
    <span class="status wide">${running ? t.running : step === 0 ? t.ready : t.paused}</span>
    <button class="button outlined" type="button">${icon('plus')}${t.addCase}</button>
  </div>
  <div class="drawer">
    <div class="tabs" role="tablist">
      <button class="tab" role="tab" aria-selected="${state === 'tab'}">${t.events}<span class="count">${step}</span></button>
      <button class="tab" role="tab" aria-selected="false">${t.checks}</button>
      <button class="tab" role="tab" aria-selected="false">${t.structure}</button>
      <button class="tab" role="tab" aria-selected="false">${t.scenario}</button>
      <button class="tab" role="tab" aria-selected="false">${t.changes}</button>
      <span class="spacer"></span>
      ${iconButton(state === 'tab' ? 'down' : 'up', state === 'tab' ? t.collapse : t.expand)}
    </div>
    ${state === 'tab' ? `<div class="panel" role="tabpanel"><ol class="rows">${rows}</ol></div>` : ''}
  </div>
</div>`;
}
