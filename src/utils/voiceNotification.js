const SUNDANESE_SPEECH_TEXT =
  'Alhamdulillah! Pesanan Anda telah berhasil. Terima kasih telah menggunakan jasa JASA KARTA. Mohon tunggu sebentar, admin kami akan segera menghubungi Anda. JASA KARTA siap melayani!';

export const SUNDANESE_DISPLAY_TEXT =
  'Alhamdulillah, pesanan Anda telah berhasil! Terima kasih telah menggunakan jasa JASA KARTA. Mohon tunggu sebentar, admin kami akan segera menghubungi Anda. JASA KARTA siap melayani!';

const FEMALE_HINT_RE =
  /(gadis|damayanti|siti|indah|lina|putri|ayu|female|woman|perempuan|google bahasa indonesia)/i;

function selectFemaleIndonesianVoice(voices) {
  if (!voices || voices.length === 0) return null;

  const idOrSu = voices.filter((v) =>
    /^(id|su)/i.test(v.lang || '')
  );

  // 1. Prefer Indonesian/Sundanese female voice
  const femaleId = idOrSu.find((v) => FEMALE_HINT_RE.test(v.name || ''));
  if (femaleId) return femaleId;

  // 2. Any Indonesian/Sundanese voice (avoid explicitly male names if possible)
  const nonMaleId = idOrSu.find(
    (v) => !/(ardi|andika|male|pria|laki)/i.test(v.name || '')
  );
  if (nonMaleId) return nonMaleId;

  if (idOrSu.length > 0) return idOrSu[0];

  // 3. Fallback to any female voice
  return voices.find((v) => FEMALE_HINT_RE.test(v.name || '')) || voices[0];
}

export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance !== 'undefined'
  );
}

/**
 * Call synchronously inside user click/submit gesture so mobile browsers
 * (iOS Safari / Android Chrome) allow playback after async API resolution.
 */
export function primeVoiceEngine() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.getVoices();
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  } catch {
    // ignore browser speech restrictions
  }
}

export function stopVoiceNotification() {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakOrderSuccessVoice({ onStart, onEnd, onError } = {}) {
  if (!isSpeechSupported()) {
    onError?.('Browser tidak mendukung fitur suara TTS.');
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const runSpeak = () => {
      const voices = synth.getVoices();
      const chosen = selectFemaleIndonesianVoice(voices);
      const utterance = new window.SpeechSynthesisUtterance(
        SUNDANESE_SPEECH_TEXT
      );
      utterance.lang = chosen?.lang || 'id-ID';
      if (chosen) utterance.voice = chosen;
      utterance.rate = 1.08;
      utterance.pitch = 1.0;
      utterance.volume = 1;

      utterance.onstart = () => onStart?.();
      utterance.onend = () => onEnd?.();
      utterance.onerror = () => onEnd?.();

      // Chrome occasionally pauses synth after cancel()
      if (synth.paused) synth.resume();
      synth.speak(utterance);
    };

    if (synth.getVoices().length > 0) {
      runSpeak();
    } else {
      let fired = false;
      const onVoices = () => {
        if (fired) return;
        fired = true;
        synth.removeEventListener?.('voiceschanged', onVoices);
        runSpeak();
      };
      synth.addEventListener?.('voiceschanged', onVoices);
      // Fallback if voiceschanged doesn't fire within 220ms
      window.setTimeout(onVoices, 220);
    }

    return true;
  } catch {
    onEnd?.();
    return false;
  }
}

