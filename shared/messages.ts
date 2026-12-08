import type { EndReason } from "./types.js";

export const CLOSING: Record<EndReason, { title: string; messages: string[] }> = {
  stop_loss: {
    title: "Stop batido. Acabou por hoje.",
    messages: [
      "Perder dentro do limite é o plano a funcionar. O que destrói uma banca é o que vem depois do stop, e tu paraste aqui.",
      "Um dia de loss não diz quem tu és. O que fazes agora, sim. Fecha a corretora e vai fazer outra coisa.",
      "Dói, e é normal que doa. Não tens de resolver isso hoje. A banca que sobrou é a tua próxima oportunidade.",
    ],
  },
  stop_win: {
    title: "Meta cumprida. Fecha.",
    messages: [
      "Boa. Agora o teste é outro: sair enquanto estás a ganhar. A confiança alta também faz perder.",
      "Cumpriste o que tinhas combinado contigo. Não devolvas ao mercado por vontade de mais uma.",
    ],
  },
  stopped_by_trader: {
    title: "Paraste por decisão tua.",
    messages: ["Saber parar sem ser obrigado é das coisas mais difíceis. Conta como disciplina."],
  },
  max_entries: {
    title: "Fizeste as entradas do dia.",
    messages: ["Combinaste um número e cumpriste. Mais uma seria vontade, não plano."],
  },
  protected: {
    title: "Fechei a sessão para te proteger.",
    messages: ["Disseste duas vezes que querias recuperar. Isso não é fraqueza, é o corpo em modo de luta. Amanhã o mercado continua lá, e a tua banca também."],
  },
  no_funds: {
    title: "Sem valor para a próxima entrada.",
    messages: ["Pára aqui. Não deposites mais hoje. Qualquer decisão sobre dinheiro novo fica para outro dia, de cabeça fria."],
  },
};
