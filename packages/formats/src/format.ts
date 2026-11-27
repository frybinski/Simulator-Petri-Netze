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
