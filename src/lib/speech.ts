let cachedVoice: SpeechSynthesisVoice | null | undefined;

function jaVoice(): SpeechSynthesisVoice | null {
  if (cachedVoice) return cachedVoice;
  const voices = window.speechSynthesis.getVoices();
  cachedVoice =
    voices.find((v) => v.lang === "ja-JP") ?? voices.find((v) => v.lang.startsWith("ja")) ?? null;
  return cachedVoice;
}

export function canSpeak() {
  return (
    typeof window !== "undefined" &&
    !!window.speechSynthesis &&
    typeof SpeechSynthesisUtterance !== "undefined"
  );
}

export function stopSpeaking() {
  if (canSpeak()) window.speechSynthesis.cancel();
}

/** Must be called from a tap handler (iOS Safari blocks speech otherwise). */
export function speakJa(text: string, rate = 0.9) {
  if (!canSpeak() || !text) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  u.rate = rate;
  const v = jaVoice();
  if (v) u.voice = v;
  synth.speak(u);
  return true;
}
