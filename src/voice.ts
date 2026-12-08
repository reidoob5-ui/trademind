/* Voz do próprio navegador: sem custos. Nem todos os navegadores suportam o microfone. */
const Recognition: any = (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;
export const canListen = !!Recognition;

export function listen(onText: (t: string) => void, onEnd: () => void): () => void {
  const r = new Recognition();
  r.lang = "pt-PT";
  r.interimResults = false;
  r.onresult = (e: any) => onText(Array.from(e.results as ArrayLike<any>).map((x: any) => x[0].transcript).join(" "));
  r.onend = onEnd;
  r.onerror = onEnd;
  r.start();
  return () => r.stop();
}

export function speak(text: string): void {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "pt-PT";
  window.speechSynthesis.speak(u);
}
