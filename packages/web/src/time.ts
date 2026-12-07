import type { Scenario } from '@petri/scenario';
import type { Lang, Texts } from './texts.ts';

export type Unit = NonNullable<Scenario['unit']>;

/** Minutes in a day, and the unit that has a clock (days have none). */
const MINUTES_PER_DAY = 1440;
const PER_DAY: Record<Unit, number> = { minutes: 1440, hours: 24, days: 1 };

/**
 * Times of a run for a person (H164). Time 0 is day 1, 0:00. Without a unit every number stays as it was.
 * Display only: the numbers of the run do not change.
 */
export function timeIn(t: Texts, lang: Lang, unit?: Unit) {
  const number = (value: number, digits = 2) =>
    new Intl.NumberFormat(lang, { maximumFractionDigits: digits }).format(value);
  const days = (n: number) => `${number(n)} ${t.dayWord(n)}`;
  /** Whole minutes of a day as `H:MM`. */
  const clockOf = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;

  /** A length of time, with its unit. */
  const duration = (value: number): string => {
    if (!unit) return number(value);
    if (unit === 'days') return days(Math.round(value * 10) / 10);
    if (unit === 'hours') {
      let d = Math.floor(value / 24);
      let rest = Math.round((value - 24 * d) * 10) / 10;
      if (rest >= 24) [d, rest] = [d + 1, 0];
      return [d > 0 && days(d), (rest > 0 || d === 0) && `${number(rest, 1)} h`].filter(Boolean).join(' ');
    }
    const m = Math.round(value);
    const parts = [
      m >= MINUTES_PER_DAY && days(Math.floor(m / MINUTES_PER_DAY)),
      m % MINUTES_PER_DAY >= 60 && `${Math.floor((m % MINUTES_PER_DAY) / 60)} h`,
      m % 60 > 0 && `${m % 60} min`,
    ].filter(Boolean);
    return parts.length ? parts.join(' ') : '0 min';
  };

  /** A point in time, counted from the start: day and clock. */
  const point = (value: number): string => {
    if (!unit) return String(value);
    // Whole minutes since the start, whatever the unit.
    const m = Math.round(value * (MINUTES_PER_DAY / PER_DAY[unit]));
    const day = t.dayPoint(Math.floor(m / MINUTES_PER_DAY) + 1);
    const rest = m % MINUTES_PER_DAY;
    return unit === 'days' && rest === 0 ? day : `${day}, ${clockOf(rest)}`;
  };

  /**
   * A time within a period, like sunrise: the clock if the period is one day, else a length of time.
   * Whole days have no clock.
   */
  const clock = (value: number, period?: number): string =>
    unit && unit !== 'days' && period === PER_DAY[unit]
      ? clockOf(Math.round(value * (MINUTES_PER_DAY / PER_DAY[unit])))
      : duration(value);

  return {
    unit,
    duration,
    point,
    clock,
    /** The unit as a word ("Stunde") for rates, and short ("h") for labels. */
    word: unit && t.unitWord[unit],
    short: unit && t.unitShort[unit],
  };
}

export type Time = ReturnType<typeof timeIn>;
