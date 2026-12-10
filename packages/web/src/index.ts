export { fit, start } from './Canvas.tsx';
export { type Computed, changeOf, comparisonKey, ResultPage } from './comparison.tsx';
export { layoutNet, type NetLayout } from './netlayout.ts';
export { finishedOf, type Kept, nothingKept, Result, remember } from './result.tsx';
export { Side } from './side.tsx';
export { commandsFor } from './store.ts';
export { type Lang, TEXTS, type Texts } from './texts.ts';
export { availableViews, type ViewBlock, type ViewProps, views } from './views.ts';

import './anthropic.ts';
import './domainview.tsx';
import './netview.tsx';
