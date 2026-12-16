import type { EndReason } from "./types.js";
import { tx } from "./t.js";

export const CLOSING: Record<EndReason, { title: string; messages: string[] }> = {
  stop_loss: {
    title: tx("Stop batido. Acabou por hoje."),
    messages: [
      tx("Perder dentro do limite é o plano a funcionar. O que destrói uma banca é o que vem depois do stop, e tu paraste aqui."),
      tx("Um dia de loss não diz quem tu és. O que fazes agora, sim. Fecha a corretora e vai fazer outra coisa."),
      tx("Dói, e é normal que doa. Não tens de resolver isso hoje. A banca que sobrou é a tua próxima oportunidade."),
    ],
  },
  stop_win: {
    title: tx("Meta cumprida. Fecha."),
    messages: [
      tx("Boa. Agora o teste é outro: sair enquanto estás a ganhar. A confiança alta também faz perder."),
      tx("Cumpriste o que tinhas combinado contigo. Não devolvas ao mercado por vontade de mais uma."),
    ],
  },
  stopped_by_trader: {
    title: tx("Paraste por decisão tua."),
    messages: [tx("Saber parar sem ser obrigado é das coisas mais difíceis. Conta como disciplina.")],
  },
  max_entries: {
    title: tx("Fizeste as entradas do dia."),
    messages: [tx("Combinaste um número e cumpriste. Mais uma seria vontade, não plano.")],
  },
  protected: {
    title: tx("Fechei a sessão para te proteger."),
    messages: [tx("Disseste duas vezes que querias recuperar. Isso não é fraqueza, é o corpo em modo de luta. Amanhã o mercado continua lá, e a tua banca também.")],
  },
  no_funds: {
    title: tx("Sem valor para a próxima entrada."),
    messages: [tx("Pára aqui. Não deposites mais hoje. Qualquer decisão sobre dinheiro novo fica para outro dia, de cabeça fria.")],
  },
};
