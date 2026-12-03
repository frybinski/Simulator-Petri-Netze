import { isJsonNet, type Net, normalizeNet, type Place, PlaceKind, type Transition } from '@petri/model';
import { DOMParser, type Element, onWarningStopParsing, type ParseError } from '@xmldom/xmldom';
import Type from 'typebox';
import Value from 'typebox/value';
import { FormatError, formats } from './format.ts';

/** `tool` attribute of the `toolspecific` elements of this tool. They carry the explicit kind of a place. */
const TOOL = 'petri-simulator';
/** Handler keys for `toolspecific` elements of this tool and of ProM; no element has such a name. */
const OWN = '#own';
const PROM = '#prom';

type Handlers = Record<string, (element: Element) => void>;

const elements = (parent: Element) =>
  Array.from(parent.childNodes).filter((node): node is Element => node.nodeType === 1);

const reject = (element: Element, message = `unsupported element <${element.localName}>`) =>
  new FormatError(message, element.lineNumber, element.localName ?? undefined);

/**
 * Calls the handler of every child element. A child without handler rejects the file (FA-05).
 * Skipped by design: `graphics` (the tool computes its own layout) and `toolspecific` of other tools.
 */
function each(parent: Element, handlers: Handlers): void {
  for (const child of elements(parent)) {
    const name = child.localName ?? '';
    if (name === 'graphics') continue;
    if (name === 'toolspecific') {
      const tool = child.getAttribute('tool') ?? '';
      if (tool.includes('StochasticPetriNet'))
        throw reject(child, 'stochastic information (time, priority, weight) is not supported');
      if (tool === TOOL && !handlers[OWN])
        throw reject(child, `<toolspecific tool="${TOOL}"> is not supported at this element`);
      if (tool === TOOL) handlers[OWN](child);
      else if (tool.includes('ProM')) handlers[PROM]?.(child);
      continue;
    }
    if (!Object.hasOwn(handlers, name)) throw reject(child);
    handlers[name](child);
  }
}

/** The content of the `text` child of a label such as `name` or `initialMarking`. */
function text(label: Element): string {
  let value = '';
  each(label, {
    text: (element) => {
      value = element.textContent ?? '';
    },
  });
  return value;
}

function count(label: Element, min: number): number {
  const value = text(label).trim();
  if (!/^\d+$/.test(value) || Number(value) < min || !Number.isSafeInteger(Number(value)))
    throw reject(label, `<${label.localName}> needs a whole number of at least ${min}, found '${value}'`);
  return Number(value);
}

function attribute(element: Element, name: string): string {
  const value = element.getAttribute(name);
  if (!value) throw reject(element, `<${element.localName}> needs the attribute '${name}'`);
  return value;
}

function read(xml: string, fallbackId: string): Net {
  let root: Element | null;
  let problem: string | undefined;
  try {
    const onError = (_level: string, message: string) => {
      problem ??= message;
      onWarningStopParsing();
    };
    root = new DOMParser({ onError }).parseFromString(xml, 'text/xml').documentElement;
  } catch (error) {
    const { message, locator } = error as ParseError;
    throw new FormatError(`not well-formed XML: ${problem ?? message}`, locator?.lineNumber || undefined);
  }
  if (root?.localName !== 'pnml')
    throw new FormatError(`the root element is <${root?.localName}>, expected <pnml>`, root?.lineNumber);
  const nets = elements(root);
  const other = nets.find((element) => element.localName !== 'net');
  if (other) throw reject(other);
  if (nets.length !== 1)
    throw new FormatError(
      `expected exactly one <net>, found ${nets.length}`,
      (nets[1] ?? root).lineNumber,
      'net',
    );

  const places: Place[] = [];
  const transitions: Transition[] = [];
  const arcs: Net['arcs'] = [];
  const container: Handlers = {
    name: (element) => void text(element),
    page: (element) => each(element, container),
    place(element) {
      const place: Place = { id: attribute(element, 'id'), initialTokens: 0 };
      each(element, {
        name: (label) => {
          place.label = text(label) || undefined;
        },
        initialMarking: (label) => {
          place.initialTokens = count(label, 0);
        },
        [OWN]: (tool) =>
          each(tool, {
            kind: (label) => {
              const kind = (label.textContent ?? '').trim();
              if (!Value.Check(PlaceKind, kind)) throw reject(label, `unknown kind of place '${kind}'`);
              place.kind = kind;
            },
          }),
      });
      places.push(place);
    },
    transition(element) {
      if (element.getAttribute('guard') !== null) throw reject(element, 'guards are not supported');
      let label: string | undefined;
      let silent = false;
      each(element, {
        name: (child) => {
          label = text(child) || undefined;
        },
        // Convention of ProM and pm4py for a silent transition.
        [PROM]: (tool) => {
          silent ||= (tool.getAttribute('activity') ?? '').includes('invisible');
        },
      });
      transitions.push({ id: attribute(element, 'id'), label: silent ? undefined : label });
    },
    arc(element) {
      const arc = { source: attribute(element, 'source'), target: attribute(element, 'target'), weight: 1 };
      each(element, {
        inscription: (label) => {
          arc.weight = count(label, 1);
        },
      });
      arcs.push(arc);
    },
    // Written by ProM and pm4py. Not used: the tool derives the end of a run from the structure.
    finalmarkings: () => {},
  };
  each(nets[0], container);
  return normalizeNet({ id: nets[0].getAttribute('id') || fallbackId, places, transitions, arcs });
}

const xml = (value: string) => value.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

/** Writes the form pm4py writes and reads: one page, net type `pnmlcoremodel`, no namespace. */
function write(input: Net): string {
  const net = normalizeNet(input);
  // biome-ignore lint/suspicious/noControlCharactersInRegex: XML 1.0 cannot carry these characters
  const unsafe = [/[\u0000-\u001f]/, /[\u0000-\u0008\u000b-\u001f]/];
  const bad = [...net.places, ...net.transitions].find(
    (n) => unsafe[0].test(n.id) || unsafe[1].test(n.label ?? ''),
  );
  if (bad) throw new FormatError(`PNML cannot carry this net: '${bad.id}' contains a control character`);
  if (isJsonNet(net)) throw new FormatError('PNML cannot carry this net: it is a JSON net');
  const timed = net.transitions.find((t) => t.delay !== undefined);
  if (timed) throw new FormatError(`PNML cannot carry this net: transition '${timed.id}' has a delay`);

  const name = (label: string) => `<name><text>${xml(label)}</text></name>`;
  const place = (p: Place) =>
    `      <place id="${xml(p.id)}">` +
    (p.label === undefined ? '' : name(p.label)) +
    (p.initialTokens > 0 ? `<initialMarking><text>${p.initialTokens}</text></initialMarking>` : '') +
    (p.kind ? `<toolspecific tool="${TOOL}" version="1"><kind>${p.kind}</kind></toolspecific>` : '') +
    '</place>';
  const transition = (t: Transition) =>
    `      <transition id="${xml(t.id)}">` +
    (t.label === undefined
      ? `${name(t.id)}<toolspecific tool="ProM" version="6.4" activity="$invisible$" localNodeID="${xml(t.id)}"/>`
      : name(t.label)) +
    '</transition>';
  const arc = (a: Net['arcs'][number], index: number) =>
    `      <arc id="arc${index + 1}" source="${xml(a.source)}" target="${xml(a.target)}">` +
    (a.weight > 1 ? `<inscription><text>${a.weight}</text></inscription>` : '') +
    '</arc>';
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<pnml>',
    `  <net id="${xml(net.id)}" type="http://www.pnml.org/version-2009/grammar/pnmlcoremodel">`,
    '    <page id="page">',
    ...net.places.map(place),
    ...net.transitions.map(transition),
    ...net.arcs.map(arc),
    '    </page>',
    '  </net>',
    '</pnml>',
    '',
  ].join('\n');
}

formats.register({
  id: 'pnml',
  names: { de: 'PNML (Stellen/Transitions-Netz)', en: 'PNML (place/transition net)' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  extensions: ['.pnml'],
  read,
  write,
});
