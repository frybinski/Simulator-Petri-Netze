import { readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import '@petri/kernel-pt';
import { fileURLToPath } from 'node:url';
import { checks } from '@petri/checks';
import { batch, createRun, runToEnd, serializeStream } from '@petri/engine';
import { type FormatBlock, formatFor, formats } from '@petri/formats';
import { prepareJsonKernel } from '@petri/kernel-json';
import { type Finding, isJsonNet, type Net, netHash } from '@petri/model';
import { checkScenario, defaultScenario, type Scenario } from '@petri/scenario';
import { analyzeStructure } from '@petri/structure';

const USAGE = `Usage:
  petri validate <net> [--json] [-o <findings>]               all registered checks
  petri analyze <net> [-o <report.json>]                      structure report for the domain view
  petri run <net | scenario> [-o <events.jsonl>]              one run, writes the event stream
  petri batch <net | scenario> --runs <n> [-o <result.json>]  many runs with consecutive seeds
  petri convert <from> <to> [--to <format>]                   between the net formats

A net is a file of a registered format (.wfn, .pnml, .json). A scenario is a JSON file that
names its net. Without a scenario the default applies: one case in the start place, policy
'random', seed 1, at most 10000 steps. Without -o the result goes to standard output.
validate ends with exit code 1 if a finding is an error.
`;

/**
 * Loads Jsonnet, which the kernel for JSON nets and the check of their inscriptions need. Called once
 * before `main`. The file lies in the repository, two folders up from the source and from the built file.
 */
export const prepare = (): Promise<void> =>
  prepareJsonKernel(readFileSync(fileURLToPath(new URL('../../jsonnet/wasm/jsonnet.wasm', import.meta.url))));

function formatOf(path: string, text?: string): FormatBlock {
  const extension = extname(path).toLowerCase();
  const format = formatFor(path, text);
  if (format) return format;
  const known = [...new Set(formats.all().flatMap((f) => f.extensions))];
  throw new Error(`${path}: no net format for the extension '${extension}' (known: ${known.join(', ')})`);
}

function readText(path: string): string {
  try {
    return readFileSync(path, 'utf8');
  } catch (error) {
    throw new Error(`${path}: cannot read the file (${(error as NodeJS.ErrnoException).code})`);
  }
}

function readNet(path: string): Net {
  // The extension is looked at first: a file of no net format is not read.
  formatOf(path);
  const text = readText(path);
  const format = formatOf(path, text);
  try {
    return format.read(text, basename(path, extname(path)));
  } catch (error) {
    throw new Error(`${path}: ${(error as Error).message}`, { cause: error });
  }
}

/** The findings as text: one line per finding and a count. */
function report(findings: Finding[]): string {
  const count = (severity: Finding['severity']) => findings.filter((f) => f.severity === severity).length;
  const lines = findings.map(
    (f) => `${f.severity.padEnd(8)}${f.rule}  [${f.elements.join(', ')}]  ${f.message.en}`,
  );
  const total = `${count('error')} errors, ${count('warning')} warnings, ${count('note')} notes`;
  return `${[...lines, findings.length === 0 ? 'no findings' : total].join('\n')}\n`;
}

/** A scenario file with the net it names, or a net file with the default scenario. */
function readInput(path: string): { net: Net; scenario: Scenario } {
  if (extname(path).toLowerCase() === '.json') {
    let value: unknown;
    try {
      value = JSON.parse(readText(path));
    } catch (error) {
      throw new Error(`${path}: ${(error as Error).message}`, { cause: error });
    }
    if ((value as { format?: unknown } | null)?.format === 'scenario') {
      const scenario = checkScenario(value);
      return { net: readNet(resolve(dirname(path), scenario.net)), scenario };
    }
  }
  const net = readNet(path);
  return { net, scenario: defaultScenario(net, basename(path)) };
}

/**
 * Runs the command line and returns the exit code: 0 done, 1 rejected with a message or findings with
 * an error, 2 wrong usage.
 */
export function main(
  argv: string[],
  out: (text: string) => void = (text) => process.stdout.write(text),
  err: (text: string) => void = (text) => process.stderr.write(text),
): number {
  try {
    const { values, positionals } = parseArgs({
      args: argv,
      allowPositionals: true,
      options: {
        out: { type: 'string', short: 'o' },
        runs: { type: 'string' },
        to: { type: 'string' },
        json: { type: 'boolean' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    const [command, ...files] = positionals;
    const emit = (text: string) => (values.out === undefined ? out(text) : writeFileSync(values.out, text));

    if (command === 'validate' && files.length === 1) {
      const net = readNet(files[0]);
      const findings = checks.all().flatMap((check) => check.run(net, {} as never));
      const result = { format: 'findings', version: 1, net: { id: net.id, hash: netHash(net) }, findings };
      emit(values.json ? `${JSON.stringify(result, null, 2)}\n` : report(findings));
      return findings.some((f) => f.severity === 'error') ? 1 : 0;
    }
    if (command === 'analyze' && files.length === 1) {
      const { report, findings } = analyzeStructure(readNet(files[0]));
      if (!report)
        throw new Error(`no domain view for this net: ${findings.map((f) => f.message.en).join(' ')}`);
      emit(`${JSON.stringify(report, null, 2)}\n`);
      return 0;
    }
    if (command === 'run' && files.length === 1) {
      const { net, scenario } = readInput(files[0]);
      emit(serializeStream(runToEnd(createRun(net, scenario))));
    } else if (command === 'batch' && files.length === 1 && values.runs !== undefined) {
      const { net, scenario } = readInput(files[0]);
      emit(`${JSON.stringify(batch(net, scenario, Number(values.runs)), null, 2)}\n`);
    } else if (command === 'convert' && files.length === 2) {
      const net = readNet(files[0]);
      // '.json' is the simple net unless the net is a JSON net or `--to json-net` asks for one (FB-15).
      const target =
        values.to !== undefined
          ? formats.get(values.to)
          : isJsonNet(net) && extname(files[1]).toLowerCase() === '.json'
            ? formats.get('json-net')
            : formatOf(files[1]);
      writeFileSync(files[1], target.write(net));
    } else {
      (values.help ? out : err)(USAGE);
      return values.help ? 0 : 2;
    }
    return 0;
  } catch (error) {
    err(`error: ${(error as Error).message}\n`);
    return 1;
  }
}
