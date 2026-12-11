import type { AppState, Command, NetDiff } from '@petri/commands';
import type { ViewState } from '@petri/domainview';
import type { Bundle } from '@petri/engine';
import { type Block, createRegistry, type Net } from '@petri/model';
import type { ReactNode } from 'react';
import type { Progress } from './bars.tsx';
import type { Lang, Texts } from './texts.ts';

/** What a view draws from. A view keeps no state of its own and changes the application only through `send`. */
export interface ViewProps {
  state: AppState;
  /** Marking and firings in work at the position shown; in the middle of a bundle while `moving` is set. */
  shown: ViewState;
  /** The bundle whose animation is running. */
  moving?: Bundle;
  /** While `moving` is set: the position before its beat, where the objects come from. */
  from?: number;
  /** How the bars of firings that take time fill; without it they stand at the time shown. */
  progress?: Progress;
  /** A proposed change to the net that is not confirmed yet (FA-105): the changed net and what differs. */
  preview?: { id: string; net: Net } & NetDiff;
  lang: Lang;
  t: Texts;
  /** Runs a command (FA-100). A rejected command shows its reason in the message bar. */
  send(name: Command['name'], args?: unknown): unknown;
}

/** A view (UI-03): a picture of net and run. The workspace zooms and moves it and lists it as text. */
export interface ViewBlock extends Block {
  /** Views are offered in ascending rank. The first one that is available is shown by default (UI-02). */
  rank: number;
  /** Whether the view can show this state, for example whether the net has a domain view. */
  available(state: AppState): boolean;
  /** The picture: its size and its content as SVG, in its own coordinates. */
  draw(props: ViewProps): { width: number; height: number; content: ReactNode };
  /** The text alternative (NF-05): the elements with their tokens, one line each. */
  describe(props: ViewProps): string[];
}

/** Extension point for views. The interface reads it and holds no list of views of its own. */
export const views = createRegistry<ViewBlock>('view');

/** The views that can show a state, in the order in which they are offered. */
export const availableViews = (state: AppState): ViewBlock[] =>
  views
    .all()
    .filter((view) => view.available(state))
    .sort((a, b) => a.rank - b.rank);
