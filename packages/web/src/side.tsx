import { bindingsOf, countsTime, markingOf, streamOf } from '@petri/commands';
import { placeFigures, transitionFigures } from '@petri/domainview';
import { formats } from '@petri/formats';
import { isJsonNet, type Net } from '@petri/model';
import { type ReactNode, useMemo, useState } from 'react';
import { Icon, IconButton, type IconName } from './icons.tsx';
import type { ViewProps } from './views.ts';

/** The first document of a binding in a few words: its fields that are texts or numbers. */
function inShort(binding: Record<string, unknown> | undefined): string {
  const document = Object.values(binding ?? {}).find(
    (value) => typeof value === 'object' && value !== null && !Array.isArray(value),
  ) as Record<string, unknown> | undefined;
  return Object.entries(document ?? {})
    .filter(([, value]) => typeof value === 'string' || typeof value === 'number')
    .map(([name, value]) => `${name} ${value}`)
    .join(', ');
}

/**
 * What the file of a JSON net says about an element, a transition with its arcs. The text is the content
 * of a change set to the net as it stands: changed and applied, it replaces these entries.
 */
function definitionOf(net: Net, id: string): string {
  const file = JSON.parse(formats.get('json-net').write(net));
  const places = file.places
    .filter((place: { id: string }) => place.id === id)
    // The tokens first: the schema is long and changes less often.
    .map(({ schema, ...rest }: { schema: unknown }) => ({ ...rest, schema }));
  const part = places.length
    ? { places }
    : {
        transitions: file.transitions.filter((transition: { id: string }) => transition.id === id),
        arcs: file.arcs.filter((arc: { source: string; target: string }) =>
          [arc.source, arc.target].includes(id),
        ),
      };
  return JSON.stringify(part, null, 2);
}

/** A part of the column that can be folded away. */
const Part = ({
  icon,
  name,
  open = true,
  children,
}: {
  icon: IconName;
  name: string;
  open?: boolean;
  children: ReactNode;
}) => (
  <details open={open}>
    <summary className="part">
      <Icon name={icon} />
      {name}
      <span className="spacer" />
      <span className="fold">
        <Icon name="down" />
      </span>
    </summary>
    {children}
  </details>
);

/** The definition of an element as text that can be changed. Applying it is a change set, confirmed at once. */
function Definition({ text, note, t, send }: Pick<ViewProps, 't' | 'send'> & { text: string; note: string }) {
  const [draft, setDraft] = useState(text);
  const apply = () => {
    const id = send('change.propose', { target: 'net', content: draft, note });
    // A change that the scenario does not carry is refused when confirmed: it does not stay proposed.
    if (id !== undefined && send('change.confirm', { id }) === undefined) send('change.reject', { id });
  };
  return (
    <>
      <h3 id="definition">{t.definition}</h3>
      <textarea
        className="mono"
        aria-labelledby="definition"
        rows={Math.min(draft.split('\n').length, 18)}
        spellCheck={false}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <div className="actions">
        <button type="button" className="button outlined" disabled={draft === text} onClick={apply}>
          <Icon name="check" />
          {t.apply}
        </button>
        <span className="hint">{t.definitionHint}</span>
      </div>
    </>
  );
}

/**
 * The data of an element of a JSON net (order B, FB-70 and FB-71): the tokens of a place as they lie now,
 * what the net says about the element, and the bindings a transition can fire under.
 */
function Data({ state, t, send, id }: ViewProps & { id: string }) {
  const net = state.net as Net;
  const text = useMemo(() => definitionOf(net, id), [net, id]);
  const marking = useMemo(() => markingOf(state), [state]);
  const node = [...net.places, ...net.transitions].find((n) => n.id === id);
  const isTransition = net.transitions.some((transition) => transition.id === id);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the bindings follow the net, the run and the position
  const bindings = useMemo(
    () => (isTransition ? (bindingsOf(state, id) as { variables: Record<string, unknown> }[]) : []),
    [isTransition, id, state.net, state.run, state.replay, state.position],
  );
  const tokens = (marking[id] as unknown[] | undefined) ?? [];
  return (
    <div className="data">
      {!isTransition && (
        <>
          <h3>
            {t.tokensNow} <span className="kind">{tokens.length}</span>
          </h3>
          {tokens.map((token, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: the index of a token in its place is its identity
            <pre key={index} data-index={index}>
              {JSON.stringify(token, null, 2)}
            </pre>
          ))}
        </>
      )}
      <Definition key={text} text={text} note={t.sideChange(node?.label ?? id)} t={t} send={send} />
      {isTransition && (
        <>
          <h3>
            {t.bindings} <span className="kind">{bindings.length}</span>
          </h3>
          {bindings.length === 0 && <p className="hint">{t.noBindings}</p>}
          <ol className="bindings">
            {bindings.map((binding, index) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: the index of a binding in the list of the kernel is what fires it
              <li key={index}>
                <button
                  type="button"
                  className="button outlined"
                  disabled={state.replay !== undefined}
                  onClick={() => send('run.fire', { transition: id, binding: index })}
                >
                  {t.fireUnder(index + 1)}
                </button>
                <pre>
                  {Object.entries(binding.variables)
                    .map(([variable, value]) => `${variable} = ${JSON.stringify(value)}`)
                    .join('\n')}
                </pre>
              </li>
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

/**
 * The column to the right of the views (UI-07), for the selected element. What happened at it in the run,
 * up to the position shown: for a transition its firings, for a place its tokens over the run. At the end
 * of the run these are the figures of the whole run. For a JSON net also its data. Not shown while nothing
 * is selected.
 *
 * The view the element was chosen in (`origin`) says what is wanted: the domain view shows the run and no
 * data; the net view shows the data of a JSON net, with the run folded away. Chosen elsewhere, both.
 */
export function Side(props: ViewProps & { origin?: string }) {
  const { state, lang, t, send, origin } = props;
  const stream = streamOf(state);
  const chosen = state.selection[0];
  const place = state.net?.places.find((p) => p.id === chosen);
  const transition = state.net?.transitions.find((tr) => tr.id === chosen);
  const figures = useMemo(() => {
    if (!stream || !chosen) return undefined;
    return {
      place: place && placeFigures(stream, state.position, place.id),
      transition: transition && transitionFigures(stream, state.position, transition.id),
    };
  }, [stream, state.position, chosen, place, transition]);
  const node = place ?? transition;
  if (!figures || !node || !state.net) return null;

  const json = isJsonNet(state.net);
  const timed = countsTime(state);
  const number = (value: number) => new Intl.NumberFormat(lang, { maximumFractionDigits: 2 }).format(value);
  const { firings = [], busy = 0, most = 0 } = figures.transition ?? {};
  const time = (figures.place ?? figures.transition)?.time ?? 0;
  const delays = firings.flatMap((firing) =>
    firing.until === undefined ? [] : [firing.until - firing.from],
  );
  const rows: [IconName, string, string][] = figures.place
    ? [
        ['tokens', t.tokensNow, number(figures.place.now)],
        ['peak', t.tokensMost, number(figures.place.most)],
        ['mean', timed ? t.tokensMeanTime : t.tokensMeanSteps, number(figures.place.mean)],
      ]
    : [
        ['bolt', t.firings, number(firings.length)],
        ...(timed && delays.length > 0
          ? ([
              ['clock', t.busy, number(busy)],
              ['mean', t.meanBusy, number(time > 0 ? busy / time : 0)],
              ['peak', t.mostAtOnce, number(most)],
              [
                'hourglass',
                t.meanDelay,
                number(delays.reduce((sum, delay) => sum + delay, 0) / delays.length),
              ],
            ] as [IconName, string, string][])
          : []),
      ];
  return (
    <aside className="side" aria-label={t.side}>
      <div className="side-head">
        <span className="badge">
          <Icon name={place ? 'place' : 'transition'} />
        </span>
        <h2>
          <span className="kind">{place ? t.place : t.transition}</span> {node.label ?? node.id}
        </h2>
        <IconButton icon="close" label={t.closeSide} onClick={() => send('select', { elements: [] })} />
      </div>
      <Part icon="chart" name={t.inRun} open={!(json && origin === 'net')}>
        <dl className="figures">
          {rows.map(([icon, name, value]) => (
            <div key={name}>
              <dt>
                <Icon name={icon} />
                {name}
              </dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {figures.transition && (
          <ol className="rows">
            {firings.map((firing) => (
              <li key={firing.seq}>
                <button
                  type="button"
                  className="row"
                  aria-current={state.position === firing.seq}
                  title={t.toFiring}
                  onClick={() => send('run.goto', { position: firing.seq })}
                >
                  <span className="seq">{firing.seq}</span>
                  <span>
                    {timed ? `${firing.from}–${firing.until ?? firing.from}` : ''}
                    {firing.waiting && <span className="kind"> {t.atWork}</span>}
                  </span>
                  <span className="moved">{inShort(firing.binding)}</span>
                </button>
              </li>
            ))}
          </ol>
        )}
        <p className="hint">{timed ? t.upToTime(state.position, time) : t.upToStep(state.position)}</p>
      </Part>
      {json && origin !== 'domain' && (
        <Part icon="braces" name={t.data}>
          <Data {...props} id={node.id} />
        </Part>
      )}
    </aside>
  );
}
