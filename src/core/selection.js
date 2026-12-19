'use strict';

/**
 * "Untick to leave out": the user may leave items of a reviewed plan out of an operation.
 *
 * Safety rule: a selection can only make an operation SMALLER. It is a list of items to leave
 * out, and every one of them must be an item of the plan the user saw. Anything else (an unknown
 * id, a wrong type) refuses the whole operation, so a selection can never add a file or point
 * somewhere new.
 */

const { SafetyError } = require('./fsutil');

const MAX_EXCLUDE = 200000;

/** Returns the set of ids to leave out. `exclude` may be missing (= leave nothing out). */
function excludedSet(planIds, exclude) {
  if (exclude === undefined || exclude === null) return new Set();
  if (!Array.isArray(exclude) || exclude.length > MAX_EXCLUDE) throw new SafetyError('SELECTION_INVALID');
  const known = new Set(planIds);
  const out = new Set();
  for (const id of exclude) {
    if (typeof id !== 'string' || !known.has(id)) throw new SafetyError('SELECTION_INVALID');
    out.add(id);
  }
  return out;
}

module.exports = { excludedSet };
