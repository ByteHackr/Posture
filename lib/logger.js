/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

const DEBUG = globalThis.POSTURE_DEBUG === true;

export function debug(...args) {
    if (DEBUG) {
        console.debug('[Posture]', ...args);
    }
}

export function warn(...args) {
    if (DEBUG) {
        console.warn('[Posture]', ...args);
    }
}

export function error(...args) {
    console.error('[Posture]', ...args);
}

