export const speechSupported = () => 'speechSynthesis' in window;

export function speak(text) {
    const clean = String(text || '').trim();
    if (!clean || !speechSupported()) return false;
    try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(clean);
        u.lang = 'en-US';
        u.rate = 0.88;
        const voices = window.speechSynthesis.getVoices();
        const voice = voices.find((v) => v.lang === 'en-US') || voices.find((v) => v.lang.startsWith('en'));
        if (voice) u.voice = voice;
        window.speechSynthesis.speak(u);
        return true;
    } catch {
        return false;
    }
}
