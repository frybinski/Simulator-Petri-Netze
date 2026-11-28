import { checkPicture, type PictureNode } from './picture.ts';

const drawn = (shapes: string) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shapes}</svg>`;

/**
 * The built-in symbols (FA-83): pictures a type can name instead of bringing one of its own. They are
 * drawn in the colour of the ink and pass the same check as a picture from a file.
 */
export const SYMBOLS: Record<string, PictureNode> = Object.fromEntries(
  Object.entries({
    parcel:
      '<rect x="3.5" y="6.5" width="17" height="12.5" rx="1.5"/><path d="M3.5 10.5h17M10 6.5v4M14 6.5v4"/>',
    document: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>',
    person: '<circle cx="12" cy="7.5" r="3.5"/><path d="M5 21c0-4 3-7 7-7s7 3 7 7"/>',
    vehicle:
      '<path d="M2.5 6.5h11v10h-11z"/><path d="M13.5 10h4l3 3v3.5h-7z"/><circle cx="7" cy="17.5" r="1.75"/><circle cx="17" cy="17.5" r="1.75"/>',
    gear: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="6.5"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  }).map(([id, shapes]) => [id, checkPicture(drawn(shapes))]),
);

/** Whether a text is exactly one emoji: one character as a reader sees it, and a pictograph. */
export const isEmoji = (text: string): boolean =>
  [...new Intl.Segmenter().segment(text)].length === 1 && /\p{Extended_Pictographic}/u.test(text);
