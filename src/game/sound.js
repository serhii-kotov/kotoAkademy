import { app } from './app.js';

let ctx = null;

const TUNES = {
    click: [[520, 0, 0.06, 'triangle', 0.08]],
    correct: [[523, 0, 0.11, 'sine', 0.13], [659, 0.08, 0.14, 'sine', 0.13]],
    wrong: [[240, 0, 0.16, 'sawtooth', 0.09], [190, 0.12, 0.2, 'sawtooth', 0.08]],
    win: [523, 659, 784, 1046].map((f, i) => [f, i * 0.09, 0.2, 'triangle', 0.13])
};

export function playSound(name) {
    if (!app.progress.soundOn) return;
    try {
        ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
        if (ctx.state === 'suspended') ctx.resume();
        for (const [freq, start, dur, wave, volume] of TUNES[name]) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            const at = ctx.currentTime + start;
            osc.type = wave;
            osc.frequency.setValueAtTime(freq, at);
            gain.gain.setValueAtTime(volume, at);
            gain.gain.exponentialRampToValueAtTime(0.001, at + dur);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(at);
            osc.stop(at + dur);
        }
    } catch { /* звук недоступен */ }
}
