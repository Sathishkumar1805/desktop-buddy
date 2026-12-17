'use strict';
// Pure drag-and-drop logic, in Electron DIPs.
const { clampToArea } = require('./follow');

const DRAG_THRESHOLD = 4; // movement below this is a click, not a drag

/** Remember where on the buddy it was grabbed. */
function startDrag(cursor, pos) {
  return { from: { ...cursor }, grab: { x: cursor.x - pos.x, y: cursor.y - pos.y }, moved: false };
}

/** Where the buddy goes now. It stays still until the press becomes a drag. */
function dragTo(drag, cursor, pos, size, area) {
  const moved = drag.moved
    || Math.hypot(cursor.x - drag.from.x, cursor.y - drag.from.y) >= DRAG_THRESHOLD;
  const next = moved
    ? clampToArea({ x: cursor.x - drag.grab.x, y: cursor.y - drag.grab.y }, size, area)
    : pos;
  return { drag: { ...drag, moved }, pos: next };
}

module.exports = { DRAG_THRESHOLD, startDrag, dragTo };
