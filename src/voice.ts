import { locale } from "./i18n";

/* Voz do navegador: sem custos adicionais. A qualidade e as vozes disponíveis dependem do dispositivo. */
const Recognition: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
export const canListen = !!Recognition;

export function listen(onText: (t: string) => void, onEnd: (error?: string) => void): () => void {
  const r = new Recognition();
  r.lang = locale();
  r.interimResults = false;
  r.continuous = false;
  r.onresult = (e: any) => onText(Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join(" "));
  let failure: string | undefined;
  r.onend = () => onEnd(failure);
  r.onerror = (e: any) => { failure = e?.error; };
  r.start();
  return () => r.stop();
}

/** Prefere uma voz instalada no aparelho na língua atual (em português, a ordem pt-AO, pt-PT, pt-BR) e evita a cadência excessivamente rápida do padrão. */
export function speak(text: string, onEnd?: () => void): void {
  if (!("speechSynthesis" in window)) { onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const lang = locale();
  const base = lang.split("-")[0].toLowerCase();
  const matching = voices.filter((voice) => new RegExp(`^${base}([-_]|$)`, "i").test(voice.lang));
  const selected = base === "pt"
    ? matching.find((voice) => /pt[-_]AO/i.test(voice.lang))
      ?? matching.find((voice) => /pt[-_]PT/i.test(voice.lang))
      ?? matching.find((voice) => /pt[-_]BR/i.test(voice.lang))
      ?? matching[0]
    : matching.find((voice) => voice.lang.replace("_", "-").toLowerCase() === lang.toLowerCase()) ?? matching[0];
  if (selected) utterance.voice = selected;
  utterance.lang = selected?.lang ?? lang;
  utterance.rate = 0.94;
  utterance.pitch = 1.02;
  utterance.volume = 1;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

export const canSpeak = "speechSynthesis" in window;
export function stopSpeaking(): void {
  if (canSpeak) window.speechSynthesis.cancel();
}
