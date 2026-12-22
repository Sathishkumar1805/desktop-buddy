'use strict';
// Spot a finished download in a folder-watch event, as pure functions.

const PARTIAL = /\.(crdownload|download|part|partial|tmp|opdownload)$/i;

/** A file name that looks like a real, complete download (not a browser's temporary one). */
function looksFinished(name) {
  if (typeof name !== 'string' || !name || name.startsWith('.')) return false;
  return !PARTIAL.test(name);
}

/**
 * `seen`: names already announced. Returns true once per name, and only for a
 * finished-looking file whose size has stopped changing (`sizeBefore === sizeNow`).
 */
function shouldCelebrate(seen, name, sizeBefore, sizeNow) {
  if (!looksFinished(name) || seen.has(name)) return false;
  return sizeNow > 0 && sizeBefore === sizeNow;
}

module.exports = { looksFinished, shouldCelebrate };
