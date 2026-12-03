import { type Block, createRegistry, type Net } from '@petri/model';

export interface FormatBlock extends Block {
  /** File extensions with the dot, in lower case. */
  extensions: string[];
  /** Reads a net. `fallbackId` names the net if the format carries no id. Throws a FormatError. */
  read(text: string, fallbackId: string): Net;
  /** Writes a net. Throws a FormatError if the format cannot carry the net. */
  write(net: Net): string;
}

/** Extension point for net formats. */
export const formats = createRegistry<FormatBlock>('format');

/**
 * The format of a file by its extension. Two formats share '.json': a file that is read names its own in
 * its field `format`, and the first registered holds otherwise.
 */
export function formatFor(file: string, text?: string): FormatBlock | undefined {
  const extension = file.slice(file.lastIndexOf('.')).toLowerCase();
  const candidates = formats.all().filter((block) => block.extensions.includes(extension));
  let named: unknown;
  try {
    if (extension === '.json' && text !== undefined)
      named = (JSON.parse(text) as { format?: unknown } | null)?.format;
  } catch {
    // Not JSON: the format says so when it reads the file.
  }
  return candidates.find((block) => block.id === named) ?? candidates[0];
}

/** A file is rejected. Names the element and, where the format has lines, the line (FA-05). */
export class FormatError extends Error {
  readonly line?: number;
  readonly element?: string;

  constructor(message: string, line?: number, element?: string) {
    super(line === undefined ? message : `line ${line}: ${message}`);
    this.name = 'FormatError';
    this.line = line;
    this.element = element;
  }
}
