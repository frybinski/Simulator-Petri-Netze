import '@petri/kernel-pt';
import { createApp, emptyInterview, type Interview, withAnswer } from '@petri/commands';
import { formatFor } from '@petri/formats';
import type { Net } from '@petri/model';
import { readExample } from './examples.ts';

/**
 * The complaints of `examples/reklamation.pnml`, answered as a person would in the interview: who does which
 * step and for how long, how the decision goes, ten arrivals in a period of eight hours, and two scenarios
 * (a second team lead, a second storekeeper). Used by the checks and by the shots of the result page.
 */
export function complaintsInterview(): Interview {
  const text = readExample('reklamation.pnml');
  const app = createApp();
  app.dispatch({
    name: 'net.load',
    args: { name: 'reklamation', format: formatFor('reklamation.pnml', text)?.id, text },
  });
  const net = app.getState().net as Net;
  const step = (label: string) => net.transitions.find((t) => t.label === label)?.id as string;
  let interview = emptyInterview(net);
  const say = (key: string, answer: Parameters<typeof withAnswer>[2]) => {
    interview = withAnswer(interview, key, answer);
  };
  say('1.4', { value: 'hours' });
  for (const [label, who, count, hours] of [
    ['Reklamation erfassen', 'Sachbearbeitung', 2, 1],
    ['Ware prüfen', 'Lager', 1, 4],
    ['Kulanz prüfen', 'Sachbearbeitung', 2, 2],
    ['Entscheiden', 'Teamleitung', 1, 1],
  ] as const) {
    say(`2.3:${step(label)}`, { text: who, count });
    say(`2.4:${step(label)}`, { value: hours });
  }
  for (const label of ['Erstatten', 'Ablehnen']) say(`2.4:${step(label)}`, { value: 1, estimated: true });
  say(`2.4:${step('Rückfrage an Kunden')}`, { value: 8 });
  say('2.5:p_entscheidung', {
    text: 'Bei einem Warenwert unter 50 Euro wird immer erstattet. Sonst wird etwa jede dritte Reklamation abgelehnt, und bei jeder zehnten fragen wir einmal beim Kunden nach.',
  });
  say('2.6', { value: 5 });
  say('3.2:arrivals', { value: 10 });
  say('3.2:period', { value: 8 });
  say('3.2:periods', { value: 1 });
  say('3.4', { value: true });
  say('3.4a:1', { text: 'Zweite Teamleitung', changes: [{ assumption: 'count:r_teamleitung', value: 2 }] });
  say('3.4a:2', { text: 'Zweiter Lagermitarbeiter', changes: [{ assumption: 'count:r_lager', value: 2 }] });
  return interview;
}
