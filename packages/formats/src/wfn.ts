import {
  analyzeRoles,
  checkWellFormed,
  isJsonNet,
  type Net,
  normalizeNet,
  type Place,
  type Transition,
} from '@petri/model';
import Type from 'typebox';
import { FormatError, formats } from './format.ts';

const PLACE_ID = /^p_[a-z0-9_]+$/;
const TRANSITION_ID = /^t_[a-z0-9_]+$/;
const PLACE_LINE = /^(start|place|end)\s+(\S+)\s+"([^"]*)"$/;
const TRANSITION_LINE = /^(\S+)\s+"([^"]*)"\s*:(.*)->(.*)$/;
/** A comment starts at a `#` outside of a quoted text. */
const COMMENT = /^((?:[^"#]|"[^"]*")*)#.*$/;
const FORMS = `expected 'start|place|end p_x "Text"' or 't_x "Text" : p_a, p_b -> p_c, p_d'`;

function read(text: string, id: string): Net {
  const places: Place[] = [];
  const transitions: Transition[] = [];
  const arcs: Net['arcs'] = [];
  const declared = new Set<string>();
  const used: [place: string, line: number][] = [];
  let start = false;

  const declare = (key: string, pattern: RegExp, line: number) => {
    if (!pattern.test(key))
      throw new FormatError(`'${key}' is not a valid id (prefix p_ or t_, then a-z, 0-9, _)`, line, key);
    if (declared.has(key)) throw new FormatError(`'${key}' is declared more than once`, line, key);
    declared.add(key);
  };
  const list = (source: string, transition: string, line: number) => {
    const ids = source.split(',').map((s) => s.trim());
    for (const place of ids) {
      if (!PLACE_ID.test(place))
        throw new FormatError(`'${place}' is not a place id in the list of '${transition}'`, line, place);
      used.push([place, line]);
    }
    if (new Set(ids).size < ids.length)
      throw new FormatError(
        `a place is listed twice at '${transition}'; the dialect has no arc weights`,
        line,
        transition,
      );
    return ids;
  };

  text.split(/\r?\n/).forEach((raw, index) => {
    const line = index + 1;
    const content = raw.replace(COMMENT, '$1').trim();
    if (content === '') return;
    const place = PLACE_LINE.exec(content);
    const transition = place ? null : TRANSITION_LINE.exec(content);
    if (place) {
      const [, kind, key, label] = place;
      declare(key, PLACE_ID, line);
      if (kind === 'start' && start) throw new FormatError("more than one line with 'start'", line, key);
      start ||= kind === 'start';
      places.push({
        id: key,
        label: label || undefined,
        kind: kind as 'start' | 'place' | 'end',
        initialTokens: 0,
      });
    } else if (transition) {
      const [, key, label, inputs, outputs] = transition;
      declare(key, TRANSITION_ID, line);
      transitions.push({ id: key, label: label || undefined });
      for (const p of list(inputs, key, line)) arcs.push({ source: p, target: key, weight: 1 });
      for (const p of list(outputs, key, line)) arcs.push({ source: key, target: p, weight: 1 });
    } else throw new FormatError(`cannot read '${content}'; ${FORMS}`, line, content);
  });

  if (!start) throw new FormatError("exactly one line with 'start' is required");
  for (const [place, line] of used)
    if (!declared.has(place)) throw new FormatError(`place '${place}' is not declared`, line, place);
  return normalizeNet({ id, places, transitions, arcs });
}

/** Why the dialect cannot carry the net, or undefined if it can. */
function obstacle(net: Net): string | undefined {
  const error = checkWellFormed(net).find((f) => f.severity === 'error');
  if (error) return error.message.en;
  if (isJsonNet(net)) return 'it is a JSON net';
  const { kinds, starts } = analyzeRoles(net);
  const quoted = [...net.places, ...net.transitions].find((n) => /["\r\n]/.test(n.label ?? ''));
  const badPlace = net.places.find((p) => !PLACE_ID.test(p.id));
  const badTransition = net.transitions.find((t) => !TRANSITION_ID.test(t.id));
  const marked = net.places.find((p) => p.initialTokens > 0);
  const resource = net.places.find((p) => kinds[p.id] === 'capacity' || kinds[p.id] === 'carrier');
  const weighted = net.arcs.find((a) => a.weight > 1);
  const timed = net.transitions.find((t) => t.delay !== undefined);
  const open = net.transitions.find(
    (t) => !net.arcs.some((a) => a.target === t.id) || !net.arcs.some((a) => a.source === t.id),
  );
  if (badPlace) return `place id '${badPlace.id}' does not have the form p_[a-z0-9_]+`;
  if (badTransition) return `transition id '${badTransition.id}' does not have the form t_[a-z0-9_]+`;
  if (quoted) return `the label of '${quoted.id}' contains a quote or a line break`;
  if (resource) return `place '${resource.id}' is a resource place`;
  if (marked) return `place '${marked.id}' has initial tokens`;
  if (weighted)
    return `the arc from '${weighted.source}' to '${weighted.target}' has weight ${weighted.weight}`;
  if (timed) return `transition '${timed.id}' has a delay`;
  if (open) return `transition '${open.id}' has no input place or no output place`;
  if (starts.length !== 1) return `the net has ${starts.length} start places, the dialect needs exactly one`;
  return undefined;
}

function write(input: Net): string {
  const reason = obstacle(input);
  if (reason) throw new FormatError(`the wfn dialect cannot carry this net: ${reason}`);
  const net = normalizeNet(input);
  const { kinds } = analyzeRoles(net);
  const placeLines = (['start', 'place', 'end'] as const).flatMap((kind) =>
    net.places.filter((p) => kinds[p.id] === kind).map((p) => `${kind} ${p.id} "${p.label ?? ''}"`),
  );
  const side = (t: string, from: 'source' | 'target', to: 'source' | 'target') =>
    net.arcs
      .filter((a) => a[from] === t)
      .map((a) => a[to])
      .join(', ');
  const transitionLines = net.transitions.map(
    (t) =>
      `${t.id} "${t.label ?? ''}" : ${side(t.id, 'target', 'source')} -> ${side(t.id, 'source', 'target')}`,
  );
  return `${[...placeLines, '', ...transitionLines].join('\n')}\n`;
}

formats.register({
  id: 'wfn',
  names: { de: 'wfn-Dialekt (Text)', en: 'wfn dialect (text)' },
  optionsSchema: Type.Object({}, { additionalProperties: false }),
  extensions: ['.wfn'],
  read,
  write,
});
