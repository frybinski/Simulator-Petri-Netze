import {
  type AppState,
  countsTime,
  endOf,
  markingOf,
  nextTime,
  pathOf,
  previewChange,
  streamOf,
  withSeed,
} from '@petri/commands';
import type { LlmReason } from '@petri/copilot';
import { stateAfter, stateWithin } from '@petri/domainview';
import type { Bundle } from '@petri/engine';
import { tokenCount } from '@petri/kernel-api';
import { type Finding, isJsonNet, type Net } from '@petri/model';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Progress } from './bars.tsx';
import { Canvas, type CanvasHandle } from './Canvas.tsx';
import { ResultPage, RUNS_DEFAULT, useComparison } from './comparison.tsx';
import { type Copilot, CopilotColumn, useCopilot } from './copilot.tsx';
import { domainFor } from './domainview.tsx';
import { type EXAMPLES, exampleText, INTERVIEW_EXAMPLE, offeredExamples } from './examples.ts';
import { Brand, Icon, IconButton } from './icons.tsx';
import { InterviewPage } from './interview.tsx';
import { Result, useFinished } from './result.tsx';
import { Side } from './side.tsx';
import { GuideStrip, StartPage } from './startpage.tsx';
import {
  app,
  commandsFor,
  isJsonNetFile,
  isProposalFile,
  type Prefs,
  prepareJsonnet,
  readPrefs,
  useAppState,
  writePrefs,
} from './store.ts';
import { Drawer } from './tabs.tsx';
import { type Lang, TEXTS, type Texts } from './texts.ts';
import { timeIn } from './time.ts';
import { LastEvent, Timeline } from './timeline.tsx';
import { availableViews, type ViewBlock, type ViewProps, views } from './views.ts';

/** One step of a run at speed 1, and the part of it in which the bundle is animated, in milliseconds. */
const STEP_MS = 700;
const MOVE_MS = 420;
/** One unit of time of a run that counts time, on the screen at speed 1. */
const UNIT_MS = 500;
const SPEEDS = [0.5, 1, 2, 4, 8];
/** With more objects than this in the net a bundle is not animated: the picture jumps (FA-93, NF-03). */
const JUMP = 200;

/** What the message bar says (UI-10). It names texts by key, so that it follows the language. */
interface Message {
  kind: 'loading' | 'failed' | 'rejected' | 'noDomain' | 'finding' | 'llm';
  file?: string;
  /** The reason as the tool gave it; reasons are in English (H23). */
  detail?: string;
  /** Why a call to the language model failed (FC-06). */
  reason?: LlmReason;
  /** A finding about the domain view, and how many more there are. */
  finding?: Finding;
  more?: number;
}

/**
 * Loads the text of a file, whatever it is. Throws with the reason and changes nothing if it cannot. For
 * a JSON net Jsonnet is loaded first; every other file is loaded at once, without waiting.
 */
async function load(file: string, text: string): Promise<void> {
  if (isJsonNetFile(file, text)) await prepareJsonnet();
  for (const command of commandsFor(file, text)) app.dispatch(command);
}

/** Opens an example of the menu with the files that belong to it. */
export async function openExample({ net, with: more = [] }: (typeof EXAMPLES)[number]): Promise<void> {
  for (const file of [net, ...more]) await load(file, exampleText(file));
}

function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => globalThis.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const list = matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener('change', update);
    return () => list.removeEventListener('change', update);
  }, [query]);
  return matches;
}

export function App({ booting }: { booting?: Promise<void> }) {
  const state = useAppState();
  /** The page opens with an example (`?examples` in the address): the start page waits until it is there. */
  const [starting, setStarting] = useState(booting !== undefined);
  /** The dialog of the file input in the header; the first step of the strip opens it too. */
  const fileInput = useRef<HTMLInputElement>(null);
  /** The strip asked to put the focus on "JSON-Netz bilden" as soon as the interview page shows it. */
  const [focusConvert, setFocusConvert] = useState(false);
  const [prefs, setPrefs] = useState(readPrefs);
  const [message, setMessage] = useState<Message>();
  const [speed, setSpeed] = useState(1);
  /** The view in which the selected element was chosen: the column shows what belongs to that view. */
  const [origin, setOrigin] = useState<string>();
  /** Whether the column lists the assumptions of the run while nothing is selected. */
  const [overview, setOverview] = useState(false);
  /** Whether the interview page takes the place of the views and the column. */
  const [interviewing, setInterviewing] = useState(false);
  /** Whether the page of the result takes their place (step 4); like the interview page it replaces the workspace. */
  const [resulting, setResulting] = useState(false);
  /** The user's own choice of the checkbox for data and rules from the language model; without one it follows the route. */
  const [enrich, setEnrich] = useState<boolean>();
  /** Whether the column of the copilot is open at the right edge of the simulation page (EC-15). */
  const [copilotOpen, setCopilotOpen] = useState(false);
  /** Whether the start page is shown although a net is loaded: the net and what was done to it stay. */
  const [atStart, setAtStart] = useState(false);
  // A net that was loaded, from the start page or the header, is what the user wants to see.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the effect follows the net, it does not read it
  useEffect(() => setAtStart(false), [state.net]);
  const working = state.net !== undefined && !atStart;
  const t = TEXTS[prefs.lang];
  /** The runs that reached their end, to compare the one shown with (H168). */
  const finished = useFinished(state);
  /** The runs per scenario of the page of the result, and what was computed there (H177). */
  const runs = prefs.runs ?? RUNS_DEFAULT;
  const job = useComparison(state.net, (detail) => setMessage({ kind: 'rejected', detail }));
  // The pages take each other's place: opening one closes the other.
  const showInterview = (on: boolean) => {
    setInterviewing(on);
    if (on) setResulting(false);
  };
  const showResult = () => {
    setResulting(true);
    setInterviewing(false);
  };

  // A file dropped beside the drop area would be opened by the browser, and the page would be gone.
  useEffect(() => {
    const keep = (event: Event) => event.preventDefault();
    window.addEventListener('dragover', keep);
    window.addEventListener('drop', keep);
    return () => {
      window.removeEventListener('dragover', keep);
      window.removeEventListener('drop', keep);
    };
  }, []);

  useEffect(() => {
    booting
      ?.then(undefined, (error) => setMessage({ kind: 'failed', detail: (error as Error).message }))
      .finally(() => setStarting(false));
  }, [booting]);

  useEffect(() => {
    if (!focusConvert || !interviewing) return;
    document.getElementById('iv-convert')?.focus();
    setFocusConvert(false);
  }, [focusConvert, interviewing]);

  useEffect(() => {
    writePrefs(prefs);
    document.documentElement.lang = prefs.lang;
    document.title = TEXTS[prefs.lang].name;
    if (prefs.theme) document.documentElement.dataset.theme = prefs.theme;
    else delete document.documentElement.dataset.theme;
  }, [prefs]);

  const send = useCallback((name: string, args?: unknown) => {
    try {
      return app.dispatch({ name, args });
    } catch (error) {
      setMessage({ kind: 'rejected', detail: (error as Error).message });
      return undefined;
    }
  }, []);

  const copilot = useCopilot({
    // The page of the interview checks the server of the page too, so that its checkbox knows the route (NC-01).
    open: copilotOpen || interviewing,
    prefs,
    setPrefs,
    lang: prefs.lang,
    t,
    fail: (reason, detail) => setMessage({ kind: 'llm', reason, detail }),
    state,
    send,
  });

  // The animation (UI-12): a beat that has just been added to the picture is shown in its middle first.
  // A beat is one bundle, or the bundles of one point in time of a run that counts time: what happens
  // at the same time moves together. `from` is the position before the beat while it moves.
  const stream = streamOf(state);
  const motion = useMedia('(prefers-reduced-motion: no-preference)');
  // The timeline is open where the hall keeps its room (it would shrink below a readable size); a choice stays.
  const tall = useMedia('(min-height: 800px)');
  const [shownAt, setShownAt] = useState<{ stream: typeof stream; position: number; from?: number }>({
    stream,
    position: state.position,
  });
  if (shownAt.stream !== stream || shownAt.position !== state.position) {
    const added =
      shownAt.stream === stream ? (stream?.bundles.slice(shownAt.position, state.position) ?? []) : [];
    const beat = motion && added.length > 0 && added.every((bundle) => bundle.time === added[0].time);
    // The modes of display (FA-93) decide how a beat is shown, never what it does: speed, reduced motion,
    // and the jump when the net is too crowded to follow single objects.
    const crowded = () =>
      Object.values(markingOf(state)).reduce<number>((sum, tokens) => sum + tokenCount(tokens), 0) > JUMP;
    setShownAt({ stream, position: state.position, from: beat && !crowded() ? shownAt.position : undefined });
  }
  const moving = useMemo(() => {
    const bundles =
      shownAt.from === undefined ? [] : (stream?.bundles.slice(shownAt.from, state.position) ?? []);
    const last = bundles.at(-1);
    return last && { ...last, events: bundles.flatMap((bundle) => bundle.events) };
  }, [stream, shownAt.from, state.position]);
  useEffect(() => {
    if (shownAt.from === undefined) return;
    const timer = setTimeout(() => setShownAt((at) => ({ ...at, from: undefined })), MOVE_MS / speed);
    return () => clearTimeout(timer);
  }, [shownAt, speed]);
  // A run that has ended although objects are still on their way: what holds them is shown as stuck.
  const dead = endOf(state)?.reason === 'dead';
  const shown = useMemo(
    () =>
      !stream
        ? { marking: {}, busy: {} }
        : moving
          ? stateWithin(stream, state.position, shownAt.from)
          : { ...stateAfter(stream, state.position), stuck: dead },
    [stream, state.position, moving, shownAt.from, dead],
  );

  // Play (H37): the command sets the mark, the interface gives the beat. A run that counts time waits as
  // long as the time to the next bundle is, and the bars of its firings fill on meanwhile. One beat is one
  // point in time: the steps that follow at the same time are taken with it.
  const time = shown.time ?? 0;
  // biome-ignore lint/correctness/useExhaustiveDependencies: what comes next depends on the run and the position alone
  const ahead = useMemo(
    () => (state.playing ? nextTime(state) : undefined),
    [state.playing, state.position, state.run, state.replay],
  );
  const wait = Math.max(STEP_MS, ((ahead ?? time) - time) * UNIT_MS) / speed;
  // biome-ignore lint/correctness/useExhaustiveDependencies: every new position sets the timer for the next step
  useEffect(() => {
    if (!state.playing) return;
    const timer = setTimeout(() => {
      const first = send('run.step') as Bundle | undefined;
      while (first && nextTime(app.getState()) === first.time) send('run.step');
    }, wait);
    return () => clearTimeout(timer);
  }, [state.playing, state.position, wait, send]);
  const progress = {
    from: time,
    to: state.playing ? (ahead ?? time) : time,
    ms: state.playing ? wait : 0,
    step: state.position,
  };

  // A proposed change to the net is shown before it is confirmed (FA-105): the latest one.
  const pending = state.changeSets.filter((c) => c.status === 'proposed' && c.target === 'net').at(-1);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the preview depends on the net and the change alone
  const preview = useMemo(() => {
    if (!pending) return undefined;
    try {
      return { id: pending.id, ...previewChange(state, pending.id) };
    } catch {
      // The net has changed since the proposal; confirming it will say why it no longer applies.
      return undefined;
    }
  }, [state.net, pending?.id]);

  const props: ViewProps = { state, shown, moving, progress, preview, lang: prefs.lang, t, send };

  // What stands in the way of the domain view is said when net, language or mapping change (UI-10, FA-85).
  const { net, language, mapping, languageFindings } = state;
  useEffect(() => {
    if (!net) return;
    const { domain, findings } = domainFor(net, language, mapping);
    const serious = [...(languageFindings ?? []), ...findings].filter((f) => f.severity !== 'note');
    if (serious.length > 0)
      setMessage({ kind: domain ? 'finding' : 'noDomain', finding: serious[0], more: serious.length - 1 });
  }, [net, language, mapping, languageFindings]);

  // Loading waits for Jsonnet where a JSON net needs it. What the page said meanwhile about the net that
  // was loaded stays: only the note that it is loading goes.
  const loaded = () => setMessage((current) => (current?.kind === 'loading' ? undefined : current));
  const open = (example: (typeof EXAMPLES)[number]) => {
    setMessage({ kind: 'loading', file: example.net });
    openExample(example).then(loaded, (error) =>
      setMessage({ kind: 'failed', file: example.net, detail: (error as Error).message }),
    );
  };

  async function loadFiles(files: File[]) {
    for (const file of files) {
      setMessage({ kind: 'loading', file: file.name });
      try {
        const text = await file.text();
        // A saved proposal of the copilot is answered from the file by the column, not loaded as a file of the net.
        if (isProposalFile(text)) {
          setCopilotOpen(true);
          await copilot.replay(text);
        } else await load(file.name, text);
        // Whatever loaded is to be seen: the start page, if it stands over a net, gives way.
        setAtStart(false);
        loaded();
      } catch (error) {
        setMessage({ kind: 'failed', file: file.name, detail: (error as Error).message });
        return;
      }
    }
  }

  return (
    <div className="app" style={{ '--move': `${MOVE_MS / speed}ms` } as React.CSSProperties}>
      <Header
        state={state}
        prefs={prefs}
        setPrefs={setPrefs}
        t={t}
        overview={overview}
        interviewing={interviewing && state.net !== undefined}
        resulting={resulting && state.net !== undefined}
        setInterviewing={showInterview}
        copilotOpen={copilotOpen}
        setCopilotOpen={setCopilotOpen}
        setOverview={(on) => {
          setOverview(on);
          // The column is for the selected element first: the list takes its place.
          if (on && state.selection.length > 0) send('select', { elements: [] });
        }}
        onFiles={loadFiles}
        onExample={open}
        input={fileInput}
        working={working}
        toStart={() => {
          // A run that plays does not go on behind the start page.
          if (state.playing) send('run.pause');
          setAtStart(true);
        }}
      />
      {working && (
        <GuideStrip
          state={state}
          t={t}
          interviewing={interviewing}
          resulting={resulting}
          onStep={(step) => {
            if (step === 1) fileInput.current?.click();
            else if (step === 2) showInterview(true);
            else if (step === 3 && !isJsonNet(state.net as Net) && pathOf(state).step === 2) {
              showInterview(true);
              setFocusConvert(true);
            } else if (step === 4) showResult();
            else {
              setInterviewing(false);
              setResulting(false);
            }
          }}
        />
      )}
      {message && (
        <div className={`message ${message.kind}`} role={message.kind === 'loading' ? 'status' : 'alert'}>
          {message.kind !== 'loading' && <Icon name="warning" />}
          <span>
            {message.kind === 'loading'
              ? t.loading(message.file ?? '')
              : message.kind === 'failed'
                ? t.failed(message.file ?? '')
                : message.kind === 'noDomain'
                  ? t.noDomainView
                  : message.kind === 'finding'
                    ? t.domainFinding
                    : message.kind === 'llm' && message.reason
                      ? t.llmReasons[message.reason]
                      : t.rejected}
          </span>
          {message.detail && <code>{message.detail}</code>}
          {message.finding && <span>{message.finding.message[prefs.lang]}</span>}
          {message.more ? <span className="kind">{t.more(message.more)}</span> : null}
          <span className="spacer" />
          <IconButton icon="close" label={t.close} onClick={() => setMessage(undefined)} />
        </div>
      )}
      {/* The workspace: the views, and to their right the column for the selected element (UI-07). */}
      {!working || !state.net ? (
        !starting && (
          <StartPage
            t={t}
            back={state.net && { name: state.net.id, go: () => setAtStart(false) }}
            examples={[
              {
                example: INTERVIEW_EXAMPLE,
                name: t.startExampleInterview,
                note: t.startExampleInterviewNote,
              },
              ...offeredExamples().map((example) => ({
                example,
                ...(example.net === 'druckerei-daten.json'
                  ? { name: t.startExampleData, note: t.startExampleDataNote }
                  : { name: t.exampleTitles[example.title ?? example.net] ?? example.net }),
              })),
            ]}
            onFiles={loadFiles}
            onExample={open}
          />
        )
      ) : resulting ? (
        <ResultPage
          state={state}
          lang={prefs.lang}
          t={t}
          runs={runs}
          setRuns={(n) => setPrefs({ ...prefs, runs: n })}
          job={job}
          view={(name) => {
            send('scenario.variant', name === undefined ? {} : { name });
            setResulting(false);
          }}
        />
      ) : interviewing ? (
        <InterviewScreen
          props={props}
          close={() => setInterviewing(false)}
          enrich={{ on: enrich, set: setEnrich }}
          example={state.net.id === 'druckfertigung' ? undefined : () => open(INTERVIEW_EXAMPLE)}
          copilot={copilot}
          showCard={() => {
            setInterviewing(false);
            setCopilotOpen(true);
          }}
        />
      ) : (
        <>
          <div className={`workspace${copilotOpen ? ' with-copilot' : ''}`}>
            <div className="stage">
              <Result
                state={state}
                lang={prefs.lang}
                t={t}
                finished={finished}
                folded={prefs.resultFolded === true}
                setFolded={(resultFolded) => setPrefs({ ...prefs, resultFolded })}
                toResult={showResult}
              />
              <Views props={props} prefs={prefs} setPrefs={setPrefs} origin={origin} setOrigin={setOrigin} />
              <LastEvent state={state} lang={prefs.lang} t={t} />
              <Timeline
                state={state}
                lang={prefs.lang}
                t={t}
                time={time}
                folded={prefs.timelineFolded ?? !tall}
                setFolded={(timelineFolded) => setPrefs({ ...prefs, timelineFolded })}
                onSeek={(position) => send('run.goto', { position })}
              />
            </div>
            {/* In the basic mode every element is seen as in the domain view: the run, and no data. */}
            <Side
              {...props}
              origin={prefs.basic ? 'domain' : origin}
              overview={overview}
              setOverview={setOverview}
            />
            {copilotOpen && (
              <CopilotColumn
                c={copilot}
                t={t}
                close={() => setCopilotOpen(false)}
                state={state}
                send={send}
              />
            )}
          </div>
          <RunBar
            state={state}
            lang={prefs.lang}
            t={t}
            send={send}
            speed={speed}
            setSpeed={setSpeed}
            time={time}
            progress={progress}
            smooth={motion}
            basic={prefs.basic}
          />
          {!prefs.basic && <Drawer {...props} fail={(detail) => setMessage({ kind: 'rejected', detail })} />}
        </>
      )}
    </div>
  );
}

function Header({
  state,
  prefs,
  setPrefs,
  t,
  overview,
  setOverview,
  interviewing,
  resulting,
  setInterviewing,
  copilotOpen,
  setCopilotOpen,
  onFiles,
  onExample,
  input,
  working,
  toStart,
}: {
  state: AppState;
  prefs: Prefs;
  setPrefs: (prefs: Prefs) => void;
  t: Texts;
  overview: boolean;
  setOverview: (on: boolean) => void;
  interviewing: boolean;
  /** The page of the result is shown: the assumptions and the copilot rest, as on the interview page. */
  resulting: boolean;
  setInterviewing: (on: boolean) => void;
  copilotOpen: boolean;
  setCopilotOpen: (on: boolean) => void;
  onFiles: (files: File[]) => void;
  onExample: (example: (typeof EXAMPLES)[number]) => void;
  input: React.RefObject<HTMLInputElement | null>;
  /** Whether a net is loaded and shown: on the start page the controls of a net rest. */
  working: boolean;
  toStart: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const dark = useMedia('(prefers-color-scheme: dark)');
  return (
    <header className="header">
      <button
        type="button"
        className="brand"
        aria-label={t.toStartPage}
        title={t.toStartPage}
        onClick={toStart}
      >
        <Brand />
        <span className="wide">{t.name}</span>
      </button>
      {working && state.net && (
        <span className="netname">
          <span>{t.net}</span>
          <b>{state.net.id}</b>
        </span>
      )}
      <span className="group">
        <button
          type="button"
          className="button"
          aria-label={t.load}
          title={t.loadHint}
          onClick={() => input.current?.click()}
        >
          <Icon name="load" />
          <span className="wide">{t.load}</span>
        </button>
        <input
          ref={input}
          type="file"
          hidden
          multiple
          accept=".wfn,.pnml,.json,.jsonl"
          aria-label={t.loadHint}
          onChange={(event) => {
            // A copy: the list of the input empties when its value is reset below, while files are still read.
            if (event.target.files?.length) onFiles([...event.target.files]);
            // The same file can be chosen again, for example after it was corrected.
            event.target.value = '';
          }}
        />
        <button
          type="button"
          className="button"
          aria-label={t.examples}
          title={t.examples}
          popoverTarget="examples"
        >
          <Icon name="list" />
          <span className="wide">{t.examples}</span>
        </button>
        <div ref={menu} id="examples" popover="auto" className="menu">
          {offeredExamples().map((example) => (
            <button
              key={example.title ?? example.net}
              type="button"
              onClick={() => {
                menu.current?.hidePopover();
                onExample(example);
              }}
            >
              {t.exampleTitles[example.title ?? example.net] ?? example.net}
            </button>
          ))}
        </div>
      </span>
      <span className="spacer" />
      {/* What the run assumes, to be set without a look at the net: the column lists it. */}
      <button
        type="button"
        className="button"
        aria-label={t.assumptionsShow}
        title={t.assumptionsShow}
        aria-pressed={overview}
        disabled={!working || resulting}
        onClick={() => setOverview(!overview)}
      >
        <Icon name="sliders" />
        <span className="wide">{t.assumptions}</span>
      </button>
      {/* The questions of the guide, beside the net: their answers become a proposal for the net. */}
      <button
        type="button"
        className="button"
        aria-label={t.interviewShow}
        title={t.interviewShow}
        aria-pressed={interviewing}
        disabled={!working}
        onClick={() => setInterviewing(!interviewing)}
      >
        <Icon name="interview" />
        <span className="wide">{t.interview}</span>
      </button>
      {/* The copilot: a column at the right edge, so far with the settings of the way to a language model. */}
      <button
        type="button"
        className="button"
        aria-label={t.copilotShow}
        title={t.copilotShow}
        aria-pressed={copilotOpen}
        disabled={interviewing || resulting || !working}
        onClick={() => setCopilotOpen(!copilotOpen)}
      >
        <Icon name="copilot" />
        <span className="wide">{t.copilot}</span>
      </button>
      {/* Basic or expert mode: what a user of the domain view does not need is shown on request. */}
      <button
        type="button"
        className="button"
        aria-label={t.expertShow}
        title={t.expertHint}
        aria-pressed={!prefs.basic}
        onClick={() => setPrefs({ ...prefs, basic: !prefs.basic })}
      >
        <Icon name="braces" />
        <span className="wide">{t.expert}</span>
      </button>
      {/* biome-ignore lint/a11y/useSemanticElements: a group of two buttons is no fieldset of a form */}
      <span className="segmented" role="group" aria-label={t.language}>
        {(['de', 'en'] as Lang[]).map((lang) => (
          <button
            key={lang}
            type="button"
            aria-pressed={prefs.lang === lang}
            onClick={() => setPrefs({ ...prefs, lang })}
          >
            {lang.toUpperCase()}
          </button>
        ))}
      </span>
      <IconButton
        icon="theme"
        label={t.theme}
        onClick={() =>
          setPrefs({
            ...prefs,
            theme: (prefs.theme ?? (dark ? 'dark' : 'light')) === 'dark' ? 'light' : 'dark',
          })
        }
      />
      <button type="button" className="button wide" popoverTarget="about">
        {t.about}
      </button>
      <button
        type="button"
        className="icon-button narrow"
        aria-label={t.about}
        title={t.about}
        popoverTarget="about"
      >
        <Icon name="info" />
      </button>
      <div id="about" popover="auto" className="about">
        <h2>{t.name}</h2>
        <p>{t.aboutText}</p>
        <p>{t.licence}</p>
      </div>
    </header>
  );
}

/** The interview page with the net view beside it. The picture is read-only: a click selects, it never fires. */
function InterviewScreen({
  props,
  close,
  enrich,
  example,
  copilot,
  showCard,
}: {
  props: ViewProps;
  close: () => void;
  enrich: { on: boolean | undefined; set: (on: boolean) => void };
  example?: () => void;
  copilot: Copilot;
  showCard: () => void;
}) {
  const narrow = useMedia('(max-width: 720px)');
  const look: ViewProps['send'] = (name, args) =>
    name === 'select'
      ? props.send(name, args)
      : name === 'run.fire'
        ? props.send('select', { elements: [(args as { transition: string }).transition] })
        : undefined;
  return (
    <InterviewPage
      props={props}
      close={close}
      enrich={enrich}
      example={example}
      copilot={copilot}
      showCard={showCard}
      picture={
        narrow ? undefined : (
          <ViewFrame view={views.get('net')} props={props} select={look}>
            {null}
          </ViewFrame>
        )
      }
    />
  );
}

/** The views side by side; on a narrow screen one at a time, chosen by tabs (UI-11). */
function Views({
  props,
  prefs,
  setPrefs,
  origin,
  setOrigin,
}: {
  props: ViewProps;
  prefs: Prefs;
  setPrefs: (prefs: Prefs) => void;
  origin: string | undefined;
  setOrigin: (view: string) => void;
}) {
  const { state, lang, t } = props;
  /** What a view selects with: the selection remembers the view it was made in. */
  const selectingIn =
    (view: string): ViewProps['send'] =>
    (name, args) => {
      if (name === 'select') {
        setOrigin(view);
        // The selected element, clicked in another view, is seen from there now: it is not cleared.
        const clears = (args as { elements: string[] }).elements.length === 0;
        if (clears && origin !== view && state.selection.length > 0) return undefined;
      }
      return props.send(name, args);
    };
  const narrow = useMedia('(max-width: 720px)');
  // The basic mode offers one view: the first that is available, which is the domain view if the net has one.
  const offered = availableViews(state).slice(0, prefs.basic ? 1 : undefined);
  const chosen = offered.filter((view) => prefs.views?.includes(view.id));
  const on = chosen.length > 0 ? chosen : offered.slice(0, 1);
  const visible = narrow ? on.slice(0, 1) : on;
  const show = (ids: string[]) => setPrefs({ ...prefs, views: ids });

  if (offered.length === 0)
    return (
      <main className="views">
        <p className="empty">{t.noNet}</p>
      </main>
    );
  return (
    <main
      className="views"
      style={{
        gridTemplateColumns: visible.map((_, i) => `minmax(0, ${i === 0 ? 58 : 42}fr)`).join(' '),
      }}
    >
      {narrow && offered.length > 1 && (
        <div className="view-tabs" role="tablist" aria-label={t.views}>
          {offered.map((view) => (
            <button
              key={view.id}
              type="button"
              className="tab"
              role="tab"
              aria-selected={view === visible[0]}
              onClick={() => show([view.id])}
            >
              {view.names[lang]}
            </button>
          ))}
        </div>
      )}
      {visible.map((view) => (
        <ViewFrame key={view.id} view={view} props={props} select={selectingIn(view.id)}>
          {!narrow &&
            offered
              .filter((other) => !visible.includes(other))
              .map((other) => (
                <IconButton
                  key={other.id}
                  icon="panes"
                  label={t.show(other.names[lang])}
                  onClick={() => show([...visible, other].map((v) => v.id))}
                />
              ))}
          {visible.length > 1 && (
            <IconButton
              icon="close"
              label={t.hide(view.names[lang])}
              onClick={() => show(visible.filter((v) => v !== view).map((v) => v.id))}
            />
          )}
        </ViewFrame>
      ))}
    </main>
  );
}

/** One view in the workspace: its name, the controls of its frame, the picture, and the picture as text. */
function ViewFrame({
  view,
  props,
  select,
  children,
}: {
  view: ViewBlock;
  props: ViewProps;
  /** What the picture sends with, so that a selection is known to come from this view. */
  select: ViewProps['send'];
  children: React.ReactNode;
}) {
  const { state, lang, t, send } = props;
  const canvas = useRef<CanvasHandle>(null);
  const { width, height, content } = view.draw({ ...props, send: select });
  const name = view.names[lang];
  return (
    <section className="view" aria-label={name}>
      <div className="view-head">
        <h2>{name}</h2>
        <span className="spacer" />
        <IconButton icon="zoomOut" label={t.zoomOut} onClick={() => canvas.current?.zoom(0.8)} />
        <IconButton icon="zoomIn" label={t.zoomIn} onClick={() => canvas.current?.zoom(1.25)} />
        <IconButton icon="fit" label={t.fit} onClick={() => canvas.current?.fit()} />
        {children}
      </div>
      <div className="view-body">
        {/* A picture of another size is another picture: it starts fitted again. */}
        <Canvas
          key={`${width} ${height}`}
          ref={canvas}
          width={width}
          height={height}
          label={`${name}: ${state.net?.id}`}
          describedBy={`${view.id}-keys`}
          onGround={() => state.selection.length > 0 && send('select', { elements: [] })}
        >
          {content}
        </Canvas>
        <span id={`${view.id}-keys`} className="sr-only">
          {t.canvasHint}
        </span>
        <ul className="sr-only" aria-label={`${name}, ${t.elements}`}>
          {view.describe(props).map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The time shown while the run plays: it runs on from the time shown to the time of the next beat over
 * the wait, a matter of display only. Undefined where the time shown stands.
 */
function useRunningClock({ from, to, ms, step }: Progress, running: boolean): number | undefined {
  const [now, setNow] = useState<number>();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new step starts the clock anew
  useEffect(() => {
    if (!running || ms <= 0 || to <= from) return setNow(undefined);
    const began = performance.now();
    let frame = 0;
    const tick = (at: number) => {
      const done = Math.min(1, (at - began) / ms);
      setNow(from + (to - from) * done);
      if (done < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [running, from, to, ms, step]);
  return running ? now : undefined;
}

/** The bar for the run (UI-04): beginning, step back, play or pause, step forward, counter, speed, seed, add a case. */
function RunBar({
  state,
  lang,
  t,
  send,
  speed,
  setSpeed,
  time,
  progress,
  smooth,
  basic,
}: {
  state: AppState;
  lang: Lang;
  t: Texts;
  send: ViewProps['send'];
  speed: number;
  setSpeed: (speed: number) => void;
  time: number;
  /** While the run plays the clock runs on from the time shown to the time of the next beat. */
  progress: Progress;
  /** Whether the clock runs on smoothly: not with reduced motion. */
  smooth: boolean;
  /** The basic mode: without the seed. */
  basic?: boolean;
}) {
  const end = endOf(state);
  const seed = state.scenario?.seed ?? 0;
  const [draft, setDraft] = useState(String(seed));
  useEffect(() => setDraft(String(seed)), [seed]);
  const total = streamOf(state)?.bundles.length ?? 0;
  const clock = useRunningClock(progress, smooth && state.playing);
  const status = state.playing
    ? t.running
    : end
      ? t.ended[end.reason]
      : state.replay
        ? t.replay
        : state.position === 0
          ? t.ready
          : t.paused;
  return (
    <div className="runbar" role="toolbar" aria-label={t.run}>
      <div className="transport">
        <IconButton
          icon="toStart"
          label={t.toStart}
          disabled={state.position === 0}
          onClick={() => send('run.goto', { position: 0 })}
        />
        <IconButton
          icon="back"
          label={t.back}
          disabled={state.position === 0}
          onClick={() => send('run.back')}
        />
        <IconButton
          icon={state.playing ? 'pause' : 'play'}
          label={state.playing ? t.pause : t.play}
          primary
          disabled={!state.net || end !== undefined}
          onClick={() => (state.playing ? send('run.pause') : send('run.play'))}
        />
        <IconButton
          icon="forward"
          label={t.forward}
          disabled={!state.net || end !== undefined}
          onClick={() => send('run.step')}
        />
        <IconButton
          icon="toEnd"
          label={t.finishRun}
          disabled={
            !state.net ||
            end !== undefined ||
            state.replay !== undefined ||
            state.scenario?.policy.name === 'manual'
          }
          onClick={() => send('run.finish')}
        />
      </div>
      <div className="field">
        <span>{t.step}</span>
        <output aria-label={t.step}>
          {state.position}
          {state.position < total && <span className="of"> / {total}</span>}
        </output>
      </div>
      {countsTime(state) && (
        <div className="field">
          <span>{t.time}</span>
          <output aria-label={t.time}>{timeIn(t, lang, state.scenario?.unit).point(clock ?? time)}</output>
        </div>
      )}
      <label className="field">
        <span>{t.tempo}</span>
        <select value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
          {SPEEDS.map((value) => (
            <option key={value} value={value}>
              {String(value).replace('.', ',')}×
            </option>
          ))}
        </select>
      </label>
      {!basic && (
        <label className="field">
          <span>{t.seed}</span>
          <input
            type="number"
            min={0}
            max={0xffffffff}
            value={draft}
            disabled={!state.scenario}
            onChange={(event) => {
              setDraft(event.target.value);
              const value = Number(event.target.value);
              if (event.target.value !== '' && Number.isInteger(value) && value >= 0 && value <= 0xffffffff)
                send('scenario.set', { scenario: withSeed(state, value) });
            }}
          />
        </label>
      )}
      <span className="spacer" />
      <span className="status" role="status">
        {status}
      </span>
      {/* A case of a JSON net is a document: it comes with the scenario, not at the press of a button. */}
      {!(state.net && isJsonNet(state.net)) && (
        <button
          type="button"
          className="button outlined"
          disabled={!state.net || state.replay !== undefined}
          onClick={() => send('run.arrive')}
        >
          <Icon name="plus" />
          {t.addCase}
        </button>
      )}
    </div>
  );
}
