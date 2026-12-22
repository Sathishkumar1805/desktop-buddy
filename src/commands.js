'use strict';
// Small spoken or typed commands the buddy handles itself, without asking the model:
// "remind me in 10 minutes to call mum", "set a timer for 5 minutes",
// "add milk to my list", "what's on my list", "clear my list".

const UNIT_MS = { second: 1000, minute: 60000, hour: 3600000 };
const WORDS = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty five': 45, sixty: 60 };
const MAX_MS = 24 * 3600000;
const MAX_NOTE = 120;
const MAX_LIST = 50;

const NUM = '(\\d+(?:\\.\\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|fifteen|twenty|thirty|forty five|forty|sixty)';
const UNIT = '(seconds?|secs?|minutes?|mins?|hours?|hrs?)';
const DURATION = `${NUM}\\s*(?:and a half\\s*)?${UNIT}`;

function toMs(amount, unit) {
  const n = /^\d/.test(amount) ? Number(amount) : WORDS[amount];
  const key = unit.startsWith('h') ? 'hour' : unit.startsWith('m') ? 'minute' : 'second';
  const ms = Math.round(n * UNIT_MS[key]);
  return ms >= 1000 && ms <= MAX_MS ? ms : null;
}

const clean = (text) => text.replace(/[.!?]+$/g, '').trim().slice(0, MAX_NOTE);

/** Say how long, in plain words. */
function describe(ms) {
  const minutes = Math.round(ms / 60000);
  if (ms < 60000) return `${Math.round(ms / 1000)} seconds`;
  if (minutes < 60) return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours} hour${hours > 1 ? 's' : ''}${rest ? ` ${rest} minutes` : ''}`;
}

/**
 * Returns null (not a command) or one of
 * { type: 'timer', ms, label } | { type: 'note', text } | { type: 'list' } | { type: 'clear' }.
 */
function parseCommand(input) {
  const text = String(input).trim().replace(/\s+/g, ' ').toLowerCase().replace(/[,]/g, '').replace(/[.!?]+$/, '');
  let m;
  if ((m = new RegExp(`^(?:please )?(?:set (?:a )?)?(?:timer|alarm) (?:for )?${DURATION}$`).exec(text))) {
    const ms = toMs(m[1], m[2]);
    return ms ? { type: 'timer', ms, label: '' } : null;
  }
  if ((m = new RegExp(`^(?:please )?remind me in ${DURATION}(?: to (.+))?$`).exec(text))) {
    const ms = toMs(m[1], m[2]);
    return ms ? { type: 'timer', ms, label: clean(m[3] || '') } : null;
  }
  if ((m = new RegExp(`^(?:please )?remind me to (.+?) in ${DURATION}$`).exec(text))) {
    const ms = toMs(m[2], m[3]);
    return ms ? { type: 'timer', ms, label: clean(m[1]) } : null;
  }
  if ((m = /^(?:please )?(?:add|put) (.+?) (?:to|on) (?:my |the )?(?:shopping |to do |todo )?(?:list|notes)$/.exec(text))) {
    return { type: 'note', text: clean(m[1]) };
  }
  if ((m = /^(?:please )?(?:note|remember) (?:that|to) (.+)$/.exec(text))) {
    return { type: 'note', text: clean(m[1]) };
  }
  if (/^(?:what'?s|what is|read|show) (?:on )?(?:my |the )?(?:list|notes)(?: (?:out )?(?:to me|please))?$/.test(text)
    || /^(?:what'?s|what is) on my (?:shopping )?list$/.test(text)) return { type: 'list' };
  if (/^(?:please )?(?:clear|empty|delete) (?:my |the )?(?:list|notes)$/.test(text)) return { type: 'clear' };
  return null;
}

/** Add a note to a list, newest last, with a cap. */
function addNote(list, text) {
  return [...list, text].slice(-MAX_LIST);
}

/** Read a list out as one sentence. */
function readList(list) {
  if (!list.length) return 'Your list is empty.';
  return `On your list: ${list.join(', ')}.`;
}

module.exports = { MAX_NOTE, MAX_LIST, parseCommand, describe, addNote, readList };
