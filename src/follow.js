'use strict';
// Pure movement logic. All coordinates are Electron DIPs, so display scaling
// is already accounted for by the caller.

const OFFSET = { x: 24, y: 16 }; // gap between cursor and buddy window

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

/** Keep a window of `size` fully inside `area` ({x, y, width, height}). */
function clampToArea(pos, size, area) {
  return {
    x: clamp(pos.x, area.x, area.x + area.width - size.width),
    y: clamp(pos.y, area.y, area.y + area.height - size.height),
  };
}

/** Parking spot for "Stay put": bottom right, just above the Dock or taskbar. */
function homePosition(size, area) {
  return clampToArea({ x: area.x + area.width - size.width - OFFSET.x, y: area.y + area.height }, size, area);
}

/** Where to come down: straight below, on top of the Dock or taskbar. */
function landingPosition(pos, size, area) {
  return clampToArea({ x: pos.x, y: area.y + area.height }, size, area);
}

/** A speech bubble sits centred above the buddy, or below it at the top of the screen. */
function bubblePosition(buddy, size, area) {
  const below = buddy.y - size.height < area.y;
  const pos = {
    x: Math.round(buddy.x + (buddy.width - size.width) / 2),
    y: below ? buddy.y + buddy.height : buddy.y - size.height,
  };
  return { ...clampToArea(pos, size, area), below };
}

/** Where the buddy wants to be: beside the cursor, on the other side if there is no room. */
function targetFor(cursor, size, area) {
  let x = cursor.x + OFFSET.x;
  if (x + size.width > area.x + area.width) x = cursor.x - OFFSET.x - size.width;
  return clampToArea({ x, y: cursor.y + OFFSET.y }, size, area);
}

/** Ease from `pos` toward `target`. Frame-rate independent; snaps when close. */
function step(pos, target, dtMs) {
  const k = 1 - Math.exp(-Math.max(0, dtMs) / 180);
  const x = pos.x + (target.x - pos.x) * k;
  const y = pos.y + (target.y - pos.y) * k;
  if (Math.hypot(target.x - x, target.y - y) < 0.5) return { x: target.x, y: target.y };
  return { x, y };
}

module.exports = { OFFSET, bubblePosition, clampToArea, homePosition, landingPosition, targetFor, step };
