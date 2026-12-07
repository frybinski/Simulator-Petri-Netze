import {
  type AppState,
  assumptionsOf,
  copilotContext,
  createApp,
  markingOf,
  outcomeOf,
  withAssumptions,
} from '@petri/commands';
import {
  Answer,
  ask,
  checkValues,
  type FetchLike,
  type LlmOptions,
  llms,
  ProposalFile,
  parseAnswer,
  type Reply,
  sidebarRequest,
  TEMPLATE,
  type Turn,
} from '@petri/copilot';
import { prepareJsonKernel } from '@petri/kernel-json';
import { violation } from '@petri/model';
import { describe, expect, it } from 'vitest';
import { jsonnetWasm, readExample } from './examples.ts';

await prepareJsonKernel(jsonnetWasm());

// The answers below are written by hand after the template `sidebar`, version 1; no call to a real
// language model was made (EC-14). They are what a model that follows the schema would answer.
const answer = (values: object[], more: object = {}) =>
  JSON.stringify({ kind: 'proposal', note: 'Es ändert sich eine Annahme.', question: '', values, ...more });
const value = (assumption: string, number: number, quote: string, from = 'sentence', estimated = false) => ({
  assumption,
  value: number,
  quote,
  from,
  estimated,
});

/** J3 with its scenario: the sun, the power, the printers. */
/** The figures of the run shown, once it has gone to its end. */
const outcomeAfter = (h: { run: (name: string, args?: unknown) => unknown; state: () => AppState }) => {
  h.run('run.finish');
  return outcomeOf(h.state());
};

function j3() {
  const app = createApp();
  const run = (name: string, args?: unknown) => app.dispatch({ name, args });
  run('net.load', { name: 'druckerei-daten', format: 'json-net', text: readExample('druckerei-daten.json') });
  run('scenario.set', { scenario: JSON.parse(readExample('druckerei-daten.scenario.json')) });
  return { app, run, state: () => app.getState() };
}

const noFetch: FetchLike = () => Promise.reject(new Error('no call must be made'));
const recorded = (...answers: string[]): LlmOptions => ({
  address: '',
  fetch: noFetch,
  timeoutMs: 1000,
  answers,
});

/** What the column does with a sentence: the request from the state, the call through `recorded`, the check. */
function sentenceTo(
  state: ReturnType<ReturnType<typeof j3>['state']>,
  sentence: string,
  text: string,
  conversation?: Turn[],
) {
  return ask(
    { ...copilotContext(state), sentence, language: 'de', conversation, model: 'von-hand' },
    llms.get('recorded'),
    recorded(text),
    'recorded',
  );
}

/** What the column does with a proposal: the new scenario goes through `change.propose` with the provenance. */
function propose(h: ReturnType<typeof j3>, reply: Reply) {
  if (!reply.ok || reply.kind !== 'proposal') throw new Error('not a proposal');
  const list = assumptionsOf(h.state());
  const changes = reply.kept.map((v) => {
    const a = list.find((x) => `${x.kind}:${x.element}` === v.assumption) as (typeof list)[number];
    return { kind: a.kind, element: a.element, value: v.value };
  });
  const id = h.run('change.propose', {
    target: 'scenario',
    content: withAssumptions(h.state(), changes),
    note: reply.note,
    llm: { ...reply.llm, at: '2026-12-07T10:00:00.000Z' },
  }) as string;
  return id;
}

describe('the template and the schema of the answer (CP3)', () => {
  it('has the id and the version of the template, and builds the request from plain data', () => {
    expect(TEMPLATE).toEqual({ id: 'sidebar', version: 2 });
    const request = sidebarRequest({
      sentence: 'ein dritter Drucker',
      language: 'de',
      assumptions: [
        { id: 'count:r_drucker', name: 'Drucker frei', value: 2 },
        { id: 'delay:t_druck', name: 'Drucken' },
      ],
      net: { id: 'n', labels: ['A', 'B'] },
      interview: 'Wir haben zwei Drucker.',
      conversation: [
        { by: 'person', text: 'mehr Drucker' },
        { by: 'copilot', text: 'asked: Wie viele?' },
      ],
      model: 'm',
    });
    expect(request.model).toBe('m');
    expect(request.system).toContain('any question in German');
    expect(request.system).not.toContain('{language}');
    expect(request.user.split('\n')).toEqual([
      'Conversation so far (oldest first):',
      '- Person: mehr Drucker',
      '- Copilot: asked: Wie viele?',
      'Latest sentence of the person: ein dritter Drucker',
      'Assumptions:',
      '- count:r_drucker | Drucker frei | current: 2',
      '- delay:t_druck | Drucken | current: from the data',
      'Net: n',
      'Labels: A, B',
      'Interview:',
      'Wir haben zwei Drucker.',
    ]);
  });

  it('keeps the schema to what strict modes take: closed, everything required, no limits, no oneOf', () => {
    const request = sidebarRequest({
      sentence: 's',
      language: 'en',
      assumptions: [],
      net: { id: 'n', labels: [] },
      model: 'm',
    });
    const walk = (node: unknown, path: string): void => {
      if (Array.isArray(node)) {
        for (const [i, inner] of node.entries()) walk(inner, `${path}/${i}`);
        return;
      }
      if (typeof node !== 'object' || node === null) return;
      const schema = node as Record<string, unknown>;
      for (const word of [
        'oneOf',
        'minimum',
        'maximum',
        'maxLength',
        'minLength',
        'pattern',
        'minItems',
        'maxItems',
      ])
        expect(schema, `${path} has ${word}`).not.toHaveProperty(word);
      if (schema.type === 'object') {
        expect(schema.additionalProperties, path).toBe(false);
        expect(schema.required, path).toEqual(Object.keys(schema.properties as object));
      }
      if (schema.enum) expect(schema.type, path).toBe('string');
      for (const [key, inner] of Object.entries(schema)) walk(inner, `${path}/${key}`);
    };
    walk(request.schema, '');
    expect(request.schema).toMatchObject({ type: 'object' });
    expect(violation(Answer, JSON.parse(answer([value('a', 1, 'q')])))).toBeUndefined();
  });
});

describe('the answer as text (FC-10)', () => {
  const plain = answer([value('count:r_drucker', 3, 'dritter Drucker')]);
  it('reads plain JSON, JSON in a fence and the first block of a text', () => {
    for (const text of [
      plain,
      `\`\`\`json\n${plain}\n\`\`\``,
      `\`\`\`\n${plain}\n\`\`\``,
      `Gern: ${plain} Fertig.`,
    ])
      expect(parseAnswer(text), text).toMatchObject({ ok: true, answer: { kind: 'proposal' } });
  });

  it('refuses what is no JSON or has another shape, with the path of the error', () => {
    expect(parseAnswer('Das weiß ich nicht.')).toEqual({ ok: false, detail: 'the answer holds no JSON' });
    expect(parseAnswer('{"kind":"proposal"}')).toMatchObject({ ok: false });
    const wrong = JSON.parse(plain);
    wrong.values[0].value = 'drei';
    const result = parseAnswer(JSON.stringify(wrong));
    expect(result).toMatchObject({ ok: false });
    expect(!result.ok && result.detail).toContain('/values/0/value');
    expect(parseAnswer(JSON.stringify({ ...JSON.parse(plain), extra: 1 }))).toMatchObject({ ok: false });
    expect(parseAnswer(answer([], { kind: 'question', question: '  ' }))).toMatchObject({ ok: false });
  });
});

describe('checking the values (FC-11, FC-12, EC-5)', () => {
  const input = {
    sentence: 'ein   dritter\nDrucker, ungefähr 300 Watt',
    assumptions: [
      { id: 'count:r_drucker', name: 'Drucker frei', value: 2 },
      { id: 'power:t_druck', name: 'Drucken', value: 250 },
    ],
    net: { id: 'n', labels: ['Drucker frei', 'Drucken'] },
    interview: 'Der Drucker braucht 300 Watt.',
  };
  const check = (values: object[]) => checkValues(JSON.parse(answer(values)) as Answer, input);

  it('collapses whitespace, and takes the quote from the source it names', () => {
    expect(check([value('count:r_drucker', 3, 'ein dritter Drucker')])).toMatchObject({
      kept: [{ value: 3 }],
    });
    expect(check([value('power:t_druck', 300, 'braucht 300 Watt', 'interview', true)])).toMatchObject({
      kept: [{ value: 300 }],
    });
    expect(check([value('power:t_druck', 300, 'Drucker frei', 'net')])).toMatchObject({
      kept: [{ value: 300 }],
    });
  });

  it('discards a value with a quote that is not in its source, or that is not a whole number from 0', () => {
    expect(check([value('power:t_druck', 300, 'braucht 300 Watt')])).toMatchObject({
      kept: [],
      discarded: [{ reason: 'quote' }],
    });
    expect(check([value('power:t_druck', 300, '')])).toMatchObject({ discarded: [{ reason: 'quote' }] });
    expect(check([value('power:t_druck', -5, '300 Watt')])).toMatchObject({
      discarded: [{ reason: 'value' }],
    });
    expect(check([value('power:t_druck', 2.5, '300 Watt')])).toMatchObject({
      discarded: [{ reason: 'value' }],
    });
  });

  it('rejects the whole answer for an assumption that is not in the list', () => {
    expect(
      check([value('count:r_drucker', 3, 'dritter Drucker'), value('count:r_nope', 1, 'Drucker')]),
    ).toEqual({
      unknown: 'count:r_nope',
    });
  });
});

describe('sentences on J3 with recorded answers (C2)', () => {
  it('lists the assumptions of J3 with the ids the answers use', () => {
    const ids = copilotContext(j3().state()).assumptions.map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining(['count:r_drucker', 'sunset:u_sonne', 'power:t_druck']));
  });

  it('„ein dritter Drucker“ changes the printers and nothing else', async () => {
    const h = j3();
    const before = h.state().scenario;
    const reply = await sentenceTo(
      h.state(),
      'ein dritter Drucker',
      answer([value('count:r_drucker', 3, 'ein dritter Drucker')]),
    );
    expect(reply).toMatchObject({ ok: true, kind: 'proposal', kept: [{ value: 3 }], discarded: [] });
    const id = propose(h, reply);
    // Nothing happens before it is confirmed; the change set carries the origin and the provenance.
    expect(h.state().scenario).toBe(before);
    expect(h.state().changeSets[0]).toMatchObject({
      id,
      origin: 'llm',
      status: 'proposed',
      llm: {
        route: 'recorded',
        model: 'von-hand',
        template: { id: 'sidebar', version: 2 },
        at: '2026-12-07T10:00:00.000Z',
      },
    });
    expect(h.state().changeSets[0].llm?.request.user).toContain(
      'Latest sentence of the person: ein dritter Drucker',
    );
    h.run('change.confirm', { id });
    expect((markingOf(h.state()).r_drucker as unknown[]).length).toBe(3);
    const now = assumptionsOf(h.state());
    expect(now.find((a) => a.kind === 'count' && a.element === 'r_drucker')?.value).toBe(3);
    expect(now.find((a) => a.kind === 'sunset')?.value).toBe(20);
    expect(now.find((a) => a.kind === 'power')?.value).toBe(250);
  });

  it('„Sonnenuntergang um 22 Uhr“ moves the sunset from 20 to 22', async () => {
    const h = j3();
    const reply = await sentenceTo(
      h.state(),
      'Sonnenuntergang um 22 Uhr',
      answer([value('sunset:u_sonne', 22, 'um 22 Uhr')]),
    );
    const id = propose(h, reply);
    const before = outcomeAfter(h)?.energy;
    h.run('change.confirm', { id });
    expect(assumptionsOf(h.state()).find((a) => a.kind === 'sunset')?.value).toBe(22);
    expect(assumptionsOf(h.state()).find((a) => a.kind === 'sunrise')?.value).toBe(6);
    expect(h.state().scenario?.providers).toMatchObject([{ name: 'daylight', from: 6, until: 22 }]);
    // The prints are the same, so the energy of all of them is.
    expect(outcomeAfter(h)?.energy?.total).toBe(before?.total);
  });

  it('„jeder Druck braucht 300 Watt“ gives 15 kWh, 0,9 kWh of them from the grid, counted by hand', async () => {
    const h = j3();
    // By hand (H146): 50 hours of printing, 3 of them outside the sun. At 250 W that is 12,5 kWh and 0,75 kWh.
    expect(outcomeAfter(h)?.energy).toEqual({ total: 12_500, grid: 750 });
    const reply = await sentenceTo(
      h.state(),
      'jeder Druck braucht 300 Watt',
      answer([value('power:t_druck', 300, 'braucht 300 Watt')]),
    );
    h.run('change.confirm', { id: propose(h, reply) });
    // 50 h * 300 W = 15 000 Wh; 3 h * 300 W = 900 Wh.
    expect(outcomeAfter(h)?.energy).toEqual({ total: 15_000, grid: 900 });
  });

  it('takes the several values of one sentence in turn', async () => {
    const h = j3();
    const reply = await sentenceTo(
      h.state(),
      'drei Drucker, 300 Watt',
      answer([value('count:r_drucker', 3, 'drei Drucker'), value('power:t_druck', 300, '300 Watt')]),
    );
    h.run('change.confirm', { id: propose(h, reply) });
    expect((markingOf(h.state()).r_drucker as unknown[]).length).toBe(3);
    expect(assumptionsOf(h.state()).find((a) => a.kind === 'power')?.value).toBe(300);
  });
});

describe('answers that do not hold (C6)', () => {
  const sentence = 'ein dritter Drucker';
  const good = value('count:r_drucker', 3, 'ein dritter Drucker');
  const unchanged = async (text: string) => {
    const h = j3();
    const before = h.state();
    const reply = await sentenceTo(h.state(), sentence, text);
    expect(h.state()).toBe(before);
    return reply;
  };

  it('is not JSON: badResponse', async () => {
    expect(await unchanged('Ich schlage vor, einen Drucker mehr zu nehmen.')).toMatchObject({
      ok: false,
      reason: 'badResponse',
    });
  });

  it('is JSON of another schema: badResponse with the path', async () => {
    const reply = await unchanged(JSON.stringify({ kind: 'proposal', values: [{ assumption: 'x' }] }));
    expect(reply).toMatchObject({ ok: false, reason: 'badResponse' });
    expect(!reply.ok && reply.detail).toMatch(/\//);
  });

  it('has a quote that is not in the sentence: that value is discarded, the rest kept', async () => {
    const reply = await unchanged(
      answer([good, value('power:t_druck', 300, 'jeder Druck braucht 300 Watt')]),
    );
    expect(reply).toMatchObject({
      ok: true,
      kept: [{ assumption: 'count:r_drucker' }],
      discarded: [{ reason: 'quote', value: { assumption: 'power:t_druck' } }],
    });
  });

  it('names an assumption that is not in the list: everything is rejected', async () => {
    expect(await unchanged(answer([good, value('count:r_nope', 1, 'Drucker')]))).toEqual({
      ok: false,
      reason: 'unknownAssumption',
      detail: "'count:r_nope'",
    });
  });

  it('has a negative value: it is discarded and nothing is proposed', async () => {
    const reply = await unchanged(answer([value('count:r_drucker', -3, 'ein dritter Drucker')]));
    expect(reply).toMatchObject({ ok: true, kept: [], discarded: [{ reason: 'value' }] });
  });

  it('passes a failure of the call on, and calls nobody for the recorded block', async () => {
    const reply = await ask(
      { ...copilotContext(j3().state()), sentence, language: 'de', model: 'm' },
      llms.get('recorded'),
      recorded(),
      'recorded',
    );
    expect(reply).toMatchObject({ ok: false, reason: 'badResponse' });
  });
});

describe('questions and the answer to them (FC-23, EC-6)', () => {
  it('gives a question back, and the next sentence carries it in the request', async () => {
    const h = j3();
    const first = await sentenceTo(
      h.state(),
      'ein neuer Schritt Nachbearbeiten',
      answer([], {
        kind: 'question',
        question: 'Das ändert den Aufbau des Prozesses. Welche Annahme soll sich ändern?',
        note: '',
      }),
    );
    expect(first).toMatchObject({ ok: true, kind: 'question', question: expect.stringContaining('Aufbau') });
    if (!first.ok || first.kind !== 'question') throw new Error('no question');
    const second = await sentenceTo(
      h.state(),
      'Die Leistung beim Drucken: 300 Watt',
      answer([value('power:t_druck', 300, '300 Watt')]),
      [
        { by: 'person', text: 'ein neuer Schritt Nachbearbeiten' },
        { by: 'copilot', text: `asked: ${first.question}` },
      ],
    );
    expect(second).toMatchObject({ ok: true, kind: 'proposal', kept: [{ value: 300 }] });
    if (second.ok) expect(second.llm.request.user).toContain(`- Copilot: asked: ${first.question}`);
  });

  it('takes a value from an earlier sentence of the person, but not from the words of the copilot (H167)', async () => {
    // Fabian's conversation on the server, 07.12.2026: two printers more, and a person instead of the robot.
    const h = j3();
    const conversation: Turn[] = [
      {
        by: 'person',
        text: 'Bitte füge 2 neue Drucker ein. Außerdem soll die Entnahme nicht durch einen Roboter sondern durch einen Menschen geschehen',
      },
      { by: 'copilot', text: 'asked: Soll eine neue Ressource für den Menschen hinzugefügt werden?' },
    ];
    const reply = await sentenceTo(
      h.state(),
      'Ja bitte',
      answer(
        [
          value('count:r_drucker', 4, '2 neue Drucker'),
          value('count:r_roboter', 1, 'eine neue Ressource für den Menschen'),
        ],
        { note: 'Zwei Drucker mehr. Einen Menschen statt des Roboters kann ich hier noch nicht einsetzen.' },
      ),
      conversation,
    );
    expect(reply).toMatchObject({
      ok: true,
      kind: 'proposal',
      kept: [{ assumption: 'count:r_drucker', value: 4 }],
      discarded: [{ value: { assumption: 'count:r_roboter' }, reason: 'quote' }],
    });
  });
});

describe('a saved proposal (FC-15)', () => {
  it('goes through the block `recorded` and gives the same change set, with no call', async () => {
    const h = j3();
    const sentence = 'jeder Druck braucht 300 Watt';
    const reply = await sentenceTo(
      h.state(),
      sentence,
      answer([value('power:t_druck', 300, 'braucht 300 Watt')]),
    );
    if (!reply.ok || reply.kind !== 'proposal') throw new Error('no proposal');
    const llm = { ...reply.llm, at: '2026-12-07T10:00:00.000Z' };
    const first = propose(h, reply);
    const file = JSON.parse(
      JSON.stringify({
        format: 'copilot-proposal',
        version: 1,
        net: { id: 'druckerei-daten', hash: 'x' },
        sentence,
        llm,
      }),
    );
    expect(violation(ProposalFile, file)).toBeUndefined();
    expect(violation(ProposalFile, { ...file, extra: 1 })).toBeDefined();

    // Loaded again: the saved text is the only answer; the fetch of the block would fail the test.
    const other = j3();
    const again = await ask(
      { ...copilotContext(other.state()), sentence: file.sentence, language: 'de', model: file.llm.model },
      llms.get('recorded'),
      recorded(file.llm.answer),
      file.llm.route,
    );
    expect(again).toMatchObject({ ok: true, kind: 'proposal', kept: reply.kept, discarded: reply.discarded });
    const second = h.run('change.propose', {
      target: 'scenario',
      content: withAssumptions(other.state(), [{ kind: 'power', element: 't_druck', value: 300 }]),
      note: reply.note,
      llm: file.llm,
    }) as string;
    expect(h.state().changeSets.find((c) => c.id === second)?.content).toEqual(
      h.state().changeSets.find((c) => c.id === first)?.content,
    );
    expect(h.state().changeSets.find((c) => c.id === second)?.llm).toEqual(llm);
  });

  it('is a proposal without provenance the origin `user`', () => {
    const h = j3();
    h.run('change.propose', { target: 'scenario', content: h.state().scenario });
    expect(h.state().changeSets[0]).toMatchObject({ origin: 'user' });
    expect(h.state().changeSets[0]).not.toHaveProperty('llm');
  });
});
