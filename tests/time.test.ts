import { TEXTS } from '@petri/web';
import { describe, expect, it } from 'vitest';
import { timeIn, type Unit } from '../packages/web/src/time.ts';

const de = (unit?: Unit) => timeIn(TEXTS.de, 'de', unit);
const en = (unit?: Unit) => timeIn(TEXTS.en, 'en', unit);

describe('time with unit and clock (H164)', () => {
  it('says durations in hours, with days from 24', () => {
    expect([0, 8, 1.25, 23.96, 24, 43, 48, 49.5].map((v) => de('hours').duration(v))).toEqual([
      '0 h',
      '8 h',
      '1,3 h',
      '1 Tag',
      '1 Tag',
      '1 Tag 19 h',
      '2 Tage',
      '2 Tage 1,5 h',
    ]);
    expect(en('hours').duration(43)).toBe('1 day 19 h');
    expect(en('hours').duration(48)).toBe('2 days');
    expect(en('hours').duration(1.25)).toBe('1.3 h');
  });
  it('says durations in minutes and days', () => {
    expect([0, 45, 60, 125, 1440, 1643, 2880, 44.6].map((v) => de('minutes').duration(v))).toEqual([
      '0 min',
      '45 min',
      '1 h',
      '2 h 5 min',
      '1 Tag',
      '1 Tag 3 h 23 min',
      '2 Tage',
      '45 min',
    ]);
    expect(en('minutes').duration(1640)).toBe('1 day 3 h 20 min');
    expect([0, 1, 2, 2.5].map((v) => de('days').duration(v))).toEqual([
      '0 Tage',
      '1 Tag',
      '2 Tage',
      '2,5 Tage',
    ]);
    expect(en('days').duration(2.5)).toBe('2.5 days');
  });
  it('says points in time as day and clock', () => {
    expect([0, 6, 23.999, 24, 43, 48, 55.5].map((v) => de('hours').point(v))).toEqual([
      'Tag 1, 0:00',
      'Tag 1, 6:00',
      'Tag 2, 0:00',
      'Tag 2, 0:00',
      'Tag 2, 19:00',
      'Tag 3, 0:00',
      'Tag 3, 7:30',
    ]);
    expect(en('hours').point(43)).toBe('Day 2, 19:00');
    // Across midnight.
    expect([0, 1439, 1440, 1500, 2879].map((v) => de('minutes').point(v))).toEqual([
      'Tag 1, 0:00',
      'Tag 1, 23:59',
      'Tag 2, 0:00',
      'Tag 2, 1:00',
      'Tag 2, 23:59',
    ]);
    expect([0, 1, 1.5, 2.25].map((v) => de('days').point(v))).toEqual([
      'Tag 1',
      'Tag 2',
      'Tag 2, 12:00',
      'Tag 3, 6:00',
    ]);
    expect(en('days').point(1.5)).toBe('Day 2, 12:00');
  });
  it('says a clock within a day only for a period of one day', () => {
    expect([de('hours').clock(6, 24), de('hours').clock(20, 24), de('minutes').clock(375, 1440)]).toEqual([
      '6:00',
      '20:00',
      '6:15',
    ]);
    expect(de('hours').clock(6, 12)).toBe('6 h');
    expect(de('minutes').clock(60, 24 * 60 + 1)).toBe('1 h');
    expect(de('days').clock(1, 1)).toBe('1 Tag');
  });
  it('names the unit as a word and short', () => {
    expect([de('hours').word, de('minutes').word, de('days').word]).toEqual(['Stunde', 'Minute', 'Tag']);
    expect([de('hours').short, de('minutes').short, de('days').short]).toEqual(['h', 'min', 'Tage']);
    expect([en('hours').word, en('minutes').word, en('days').word]).toEqual(['hour', 'minute', 'day']);
  });
  it('leaves the numbers as they are without a unit', () => {
    const none = de();
    expect([none.point(43), none.duration(35.1666), none.clock(6, 24), none.word, none.short]).toEqual([
      '43',
      '35,17',
      '6',
      undefined,
      undefined,
    ]);
  });
});
