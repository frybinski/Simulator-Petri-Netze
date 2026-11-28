import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ViewBlock, ViewProps } from './views.ts';

/** The content of a view as markup. It is content of an SVG, so it is rendered inside one. */
const markup = (content: ReactNode) => renderToStaticMarkup(createElement('svg', null, content));

/** Contract test of the extension point "view". Every view block passes it, for any state it is available for. */
export function viewContract(block: ViewBlock, props: ViewProps): void {
  describe(`view contract: ${block.id} on ${props.state.net?.id}`, () => {
    it('registers with an id, names in both languages, an options schema and a rank', () => {
      expect(block.id).toMatch(/^[a-z-]+$/);
      expect(block.names.de).toMatch(/\S/);
      expect(block.names.en).toMatch(/\S/);
      expect(block.optionsSchema).toBeTypeOf('object');
      expect(block.rank).toBeTypeOf('number');
    });

    it('says whether it can show a state, and draws a picture with a size if it can', () => {
      expect(block.available(props.state)).toBe(true);
      const { width, height, content } = block.draw(props);
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(markup(content)).toMatch(/<\w/);
    });

    it('draws the same picture for the same state and changes nothing by drawing', () => {
      const sent: string[] = [];
      const watched = { ...props, send: (name: string) => sent.push(name) };
      const picture = () => markup(block.draw(watched).content);
      expect(picture()).toBe(picture());
      expect(sent).toEqual([]);
    });

    it('lists its elements as text (NF-05)', () => {
      const lines = block.describe(props);
      expect(lines.length).toBeGreaterThan(0);
      for (const line of lines) expect(line).toMatch(/\S/);
    });
  });
}
