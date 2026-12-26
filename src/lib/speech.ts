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

// Read the current voices on tap. Mobile browsers may populate them after
// page load, and the language can change from one button to the next.
function speak(text: string, locale: "ja-JP" | "en-US", rate: number, onError?: () => void) {
  if (!canSpeak() || !text.trim()) return false;
  try {
    const synth = window.speechSynthesis;
    const voices = synth.getVoices();
    const tag = (v: SpeechSynthesisVoice) => v.lang.replace("_", "-").toLowerCase();
    const local = voices.filter((v) => tag(v) === locale.toLowerCase());
    // Some platforms list novelty voices before a standard voice alphabetically.
    const standard =
      locale === "en-US"
        ? /Samantha|Ava\b|Allison|Alex\b|Zira|Jenny|Aria|Natural|Premium|Enhanced/i
        : /Kyoko|Otoya|Nanami|Haruka|Natural|Premium|Enhanced/i;
    const voice =
      local.find((v) => v.default && v.localService) ??
      local.find((v) => v.localService && standard.test(v.name)) ??
      local.find((v) => v.default) ??
      local.find((v) => v.localService) ??
      local[0] ??
      voices.find((v) => tag(v).split("-")[0] === locale.substring(0, 2));
    // Some browsers return [] until the very first utterance. In that case
    // leave voice unset and let the browser use the requested locale.
    if (locale === "en-US" && voices.length && !voice) return false;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = locale;
    u.rate = rate;
    if (voice) u.voice = voice;
    if (onError) {
      u.onerror = (e) => {
        if (e.error !== "canceled" && e.error !== "interrupted") onError();
      };
    }
    synth.cancel();
    synth.speak(u);
    return true;
  } catch {
    return false;
  }
}

/** Must be called from a tap handler (iOS Safari blocks speech otherwise). */
export function speakJa(text: string, rate = 0.9) {
  return speak(text, "ja-JP", rate);
}

export function speakEnglish(text: string, onError?: () => void) {
  return speak(text, "en-US", 0.9, onError);
}
