import { bindTee } from './tee-fit.js';
import { bindOuterwear } from './outerwear-fit.js';

// Long sleeves follow the forearm axis of the neutral A-pose. Sleeveless
// and short-sleeve patterns share the shoulder cap of the core tee block.
const wristLengthPatterns = new Set(['longsleeve', 'henley']);

export function bindLibraryTop(garment, body, entry) {
  return wristLengthPatterns.has(entry.key)
    ? bindOuterwear(garment, body, entry)
    : bindTee(garment, body, entry);
}
