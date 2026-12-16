import { tutorialFixtures } from './tutorial-fixtures';
import { drawTutorial } from '../lib/orchard/tutorial-art';

export const orchardArt = new Map(
  tutorialFixtures
    .filter((d) => d.batch === 'orchard')
    .map((d) => [d.slug, { ...drawTutorial(d), capturedAt: d.capturedAt }]),
);
