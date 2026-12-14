/**
 * Tradução por chave em português. Vive em shared/ para que os motores (que também correm no servidor e nos testes)
 * possam usar t(): sem dicionário carregado devolve o próprio português.
 */
let dict: Record<string, string> = {};
export const setDict = (d: Record<string, string>) => { dict = d; };

/** `{nome}` é substituído pelos valores de `vars`. */
export function t(pt: string, vars?: Record<string, string | number>): string {
  const text = dict[pt] ?? pt;
  return vars ? text.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`)) : text;
}

/** Marca um texto em português que fica numa constante e só é traduzido quando mostrado: `t(valor)` no ecrã. Não faz nada em execução. */
export const tx = (pt: string): string => pt;
