import { type AppState, pathOf } from '@petri/commands';
import { useRef, useState } from 'react';
import type { EXAMPLES } from './examples.ts';
import { Icon } from './icons.tsx';
import type { Texts } from './texts.ts';

type Example = (typeof EXAMPLES)[number];

/** What the page shows while no net is loaded: the four steps, the control for the file, and examples to try. */
export function StartPage({
  t,
  examples,
  onFiles,
  onExample,
  back,
}: {
  t: Texts;
  /** The net that stays loaded behind the start page, and the way back to it. */
  back?: { name: string; go: () => void };
  /** Buttons that open an example, with the name each carries. */
  examples: { example: Example; name: string; note?: string }[];
  onFiles: (files: File[]) => void;
  onExample: (example: Example) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  return (
    <main className="start">
      <div className="start-body">
        <h1>{t.startTitle}</h1>
        <p className="lead">{t.startLead}</p>
        {back && (
          <p className="back">
            <button type="button" className="button outlined" onClick={back.go}>
              <Icon name="back" />
              {t.startBack(back.name)}
            </button>
          </p>
        )}
        <ol className="start-steps">
          {t.pathSteps.map((step, i) => (
            <li key={step.name}>
              <h2>{step.name}</h2>
              {i === 0 ? (
                <>
                  {/* biome-ignore lint/a11y/noStaticElementInteractions: the button inside is the keyboard way; the area only takes a dropped file */}
                  <div
                    className={`drop${over ? ' over' : ''}`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setOver(true);
                    }}
                    onDragLeave={(event) => {
                      // Moving over a child of the area is no leaving.
                      if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver(false);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setOver(false);
                      if (event.dataTransfer.files.length) onFiles([...event.dataTransfer.files]);
                    }}
                  >
                    <div className="drop-row">
                      <button type="button" className="button primary" onClick={() => input.current?.click()}>
                        <Icon name="load" />
                        {t.startChoose}
                      </button>
                      <span>{t.startDrop}</span>
                    </div>
                    <p className="note">{t.startPrivacy}</p>
                    <input
                      ref={input}
                      type="file"
                      hidden
                      multiple
                      accept=".wfn,.pnml,.json,.jsonl"
                      aria-label={t.loadHint}
                      onChange={(event) => {
                        if (event.target.files?.length) onFiles([...event.target.files]);
                        // The same file can be chosen again, for example after it was corrected.
                        event.target.value = '';
                      }}
                    />
                  </div>
                  <p className="examples-lead">{t.startExamples}</p>
                  <ul className="examples">
                    {examples.map(({ example, name, note }) => (
                      <li key={name} className="example">
                        <button type="button" className="button outlined" onClick={() => onExample(example)}>
                          {name}
                        </button>
                        {note && <span className="note">{note}</span>}
                      </li>
                    ))}
                  </ul>
                </>
              ) : (
                <p className="note">{step.note}</p>
              )}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}

/**
 * The strip under the header: the four steps with the one the user is at, a hint for what comes next and at
 * most one button. The steps come from the state (`pathOf`); nothing is stored. A click on a step leads into it (`onStep`).
 */
export function GuideStrip({
  state,
  t,
  interviewing,
  resulting,
  onStep,
}: {
  state: AppState;
  t: Texts;
  interviewing: boolean;
  /** The page of the result is shown: the strip has no hint and no button. */
  resulting: boolean;
  /** A click on a step, or on the button of the strip, which leads where its step does: App decides where. */
  onStep: (step: 1 | 2 | 3 | 4) => void;
}) {
  const { step } = pathOf(state);
  const [hint, action]: [string | undefined, { label: string; run: () => void } | undefined] = resulting
    ? [undefined, undefined]
    : step === 2
      ? interviewing
        ? [t.hintAnswer, undefined]
        : [t.hintInterview, { label: t.openInterview, run: () => onStep(2) }]
      : step === 3
        ? interviewing
          ? [t.hintProposalWaits, { label: t.toProposal, run: () => onStep(3) }]
          : [t.hintProposalHere, undefined]
        : [t.hintReady, { label: t.toResult, run: () => onStep(4) }];
  return (
    <nav className="guide" aria-label={t.pathLabel}>
      <ol className="guide-steps">
        {t.pathSteps.map((entry, i) => (
          <li key={entry.name}>
            <button
              type="button"
              className="guide-step"
              aria-current={i + 1 === step ? 'step' : undefined}
              onClick={() => onStep((i + 1) as 1 | 2 | 3 | 4)}
            >
              {i + 1 < step ? (
                <>
                  <Icon name="check" />
                  <span className="sr-only">{t.pathDone}: </span>
                </>
              ) : (
                <span className="n">{i + 1}</span>
              )}
              {entry.name}
            </button>
          </li>
        ))}
      </ol>
      <span className="guide-now">{t.pathNarrow(step, t.pathSteps[step - 1].name)}</span>
      <span className="spacer" />
      {hint && <span className="guide-hint">{hint}</span>}
      {action && (
        <button type="button" className="button outlined" onClick={action.run}>
          {action.label}
        </button>
      )}
    </nav>
  );
}
