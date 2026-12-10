/* Voz do navegador: sem custos adicionais. A qualidade e as vozes disponíveis dependem do dispositivo. */
const Recognition: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
export const canListen = !!Recognition;

export function listen(onText: (t: string) => void, onEnd: (error?: string) => void): () => void {
  const r = new Recognition();
  r.lang = "pt-PT";
  r.interimResults = false;
  r.continuous = false;
  r.onresult = (e: any) => onText(Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join(" "));
  let failure: string | undefined;
  r.onend = () => onEnd(failure);
  r.onerror = (e: any) => { failure = e?.error; };
  r.start();
  return () => r.stop();
}

/** Prefere uma voz portuguesa instalada no aparelho e evita a cadência excessivamente rápida do padrão. */
export function speak(text: string, onEnd?: () => void): void {
  if (!("speechSynthesis" in window)) { onEnd?.(); return; }
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voices = window.speechSynthesis.getVoices();
  const portuguese = voices.filter((voice) => /^pt(-|_)/i.test(voice.lang));
  const selected = portuguese.find((voice) => /pt[-_]AO/i.test(voice.lang))
    ?? portuguese.find((voice) => /pt[-_]PT/i.test(voice.lang))
    ?? portuguese.find((voice) => /pt[-_]BR/i.test(voice.lang))
    ?? portuguese[0];
  if (selected) utterance.voice = selected;
  utterance.lang = selected?.lang ?? "pt-PT";
  utterance.rate = 0.94;
  utterance.pitch = 1.02;
  utterance.volume = 1;
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utterance);
}

/** Espera que a app acabe de falar, para o microfone não ouvir a própria voz. Devolve o cancelamento. */
export function whenSilent(callback: () => void): () => void {
  let timer: ReturnType<typeof setTimeout>;
  const check = () => {
    if ("speechSynthesis" in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) timer = setTimeout(check, 250);
    else callback();
  };
  timer = setTimeout(check, 0);
  return () => clearTimeout(timer);
}

export const canSpeak = "speechSynthesis" in window;
export function stopSpeaking(): void {
  if (canSpeak) window.speechSynthesis.cancel();
}
