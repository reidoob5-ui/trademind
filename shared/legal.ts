/**
 * Política de Privacidade e Termos de Uso. Descrevem o que o código faz hoje: se o código mudar, estes textos mudam no mesmo PR
 * (tests/legal.test.ts falha se aparecer no código um fornecedor externo que aqui não esteja).
 * Não é aconselhamento jurídico: deve ser revisto por um advogado da jurisdição onde o serviço é oferecido.
 */
/** Versão aceite no registo (guardada nos dados da conta). Mudar quando o texto mudar de forma relevante. */
export const LEGAL_VERSION = "2026-12-13";
/** Decisões jurídicas por defeito. Confirma com o teu advogado antes de publicar. */
export const JURISDICTION = "Angola, foro da comarca de Luanda";
export const MIN_AGE = 18;

export type LegalId = "privacidade" | "termos";
export interface LegalSection { title: string; paras?: string[]; items?: string[]; after?: string[] }
export interface LegalDoc { id: LegalId; title: string; intro: string; sections: LegalSection[] }
export interface Contact { name: string; email: string }

import { t } from "./t.js";

/** Os fornecedores externos que o código contacta. Ver tests/legal.test.ts. */
export const PROVIDERS = ["Supabase", "Vercel", "Groq", "Anthropic", "AppyPay", "Paddle", "NOWPayments", "Resend", "Google Fonts"] as const;

const who = (c: Contact) => c.name.trim() || t("o responsável pelo TradeMind");
const mail = (c: Contact) => c.email.trim() || t("o contacto de suporte indicado no site");

export function privacyDoc(c: Contact): LegalDoc {
  return {
    id: "privacidade",
    title: t("Política de Privacidade"),
    intro: t("Versão de {versao}. Escrevemos isto em linguagem simples porque o TradeMind lida com coisas pessoais: como te sentes, o teu dinheiro e as pessoas à tua volta.", { versao: LEGAL_VERSION }),
    sections: [
      {
        title: t("1. Quem somos"),
        paras: [t("O TradeMind é operado por {responsavel}. Para qualquer questão sobre os teus dados, escreve para {email}.", { responsavel: who(c), email: mail(c) })],
      },
      {
        title: t("2. O que o TradeMind é e não é"),
        items: [
          t("É uma ferramenta de acompanhamento da disciplina de quem opera nos mercados."),
          t("Não é corretora, não executa ordens, não dá sinais de compra ou venda e não promete lucro."),
          t("Não é um serviço de saúde, de psicologia nem de terapia, e não faz diagnósticos. O veredicto do check-in é uma indicação baseada no que respondeste."),
        ],
      },
      {
        title: t("3. Os dados que tratamos e porquê"),
        items: [
          t("Conta: nome, e-mail, palavra-passe e plano escolhido. A palavra-passe fica cifrada no serviço de autenticação e nós não a vemos. Serve para criar e proteger a tua conta."),
          t("Plano de trading: modo (binárias ou forex), banca, regras de entrada, limites e horários. Serve para calcular valores de entrada, limites e alertas."),
          t("Check-ins: o que respondes sobre sono, álcool ou substâncias, como te sentes, problemas que pesam (dinheiro, família ou relacionamento, saúde, trabalho, luto, perdas recentes) e pressão para ganhar. Servem para o veredicto antes de operares. Descrevem o teu estado emocional e podem revelar informação de saúde ou da tua vida privada: tratamo-los como dados sensíveis."),
          t("Sessões e diário: entradas, resultados, banca, o que sentiste, notas, a carta ao teu eu e a regra que escolheste proteger. Servem para os alertas, padrões, revisões e simulações (Noite 1001 e Duplo)."),
          t("Conversas com a IA (plano, check-in e «Conversar»): o texto que escreves ou dizes, para conduzir a conversa. A conversa em si não fica guardada na tua conta: ficam só o plano, os check-ins e as notas que ela ajudou a preencher."),
          t("Prints do histórico (opcional): a imagem é lida pela IA para extrair operações e não fica guardada. Só ficam as operações que confirmares. O CSV é lido no teu aparelho."),
          t("Pessoa de confiança (opcional): só o nome que escolheres e a tua confirmação de que a pessoa aceitou. Não guardamos telefone nem e-mail."),
          t("Pagamentos: plano, valor, estado e datas. No Multicaixa Express, o número que escreves é enviado ao AppyPay para pedir o pagamento e não fica guardado por nós. Cartão e cripto são tratados pelo Paddle e pela NOWPayments: nós não vemos nem guardamos dados do teu cartão."),
          t("E-mails de serviço: o teu e-mail é usado para confirmar a conta, recuperar a palavra-passe e avisar-te cinco dias antes de o plano acabar."),
          t("Dados técnicos: a contagem diária de uso da IA (para os limites) e os registos técnicos do alojamento. Nos nossos registos de erros não guardamos o que escreves."),
        ],
      },
      {
        title: t("4. Outras pessoas e emoções que não são só tuas"),
        paras: [
          t("Ao falares de ti, é natural falares de outras pessoas: família, parceiro ou parceira, amigos, colegas. Pedimos-te que partilhes o mínimo: sem nomes completos, contactos, moradas nem pormenores de saúde de terceiros."),
        ],
        items: [
          t("Os check-ins guardam categorias («Família ou relacionamento»), não nomes nem histórias."),
          t("O que escreveres em notas, diário, carta ou conversas fica na tua conta e só tu o vês. Não o usamos para criar perfis dessas pessoas nem para as contactar. Se usares a conversa com a IA, esse texto passa pelo serviço de IA como o resto da conversa."),
          t("A pessoa de confiança é uma escolha tua e tem de ter aceitado. A app nunca envia nada sozinha: só abre a partilha do aparelho quando tocas no botão, e és tu a escolher o destinatário."),
          t("Se és a pessoa de confiança de alguém e não queres que o teu nome conste, pede-lhe que o retire em «Conta & dados» ou escreve para {email}.", { email: mail(c) }),
          t("O painel de administração da app não mostra o conteúdo dos diários, check-ins nem conversas. Quem administra a base de dados tem, por necessidade técnica, um acesso possível aos registos; esse acesso é limitado e não é usado para ler o teu conteúdo."),
        ],
      },
      {
        title: t("5. Consentimento e bases legais"),
        items: [
          t("Guardar o plano, os check-ins e o diário (no aparelho e, se escolheres, na conta) e usar a IA dependem do teu consentimento explícito, que dás ao criar o plano. Podes aceitar uma coisa sem a outra («Aceito, sem IA»)."),
          t("Podes retirar o consentimento quando quiseres, em «Conta & dados»: desligar a IA, apagar os teus dados ou eliminar a conta. Retirar o consentimento não afeta o que já foi tratado antes."),
          t("A conta e os pagamentos são necessários para te prestar o serviço. Os registos de pagamento também servem obrigações legais e contabilísticas."),
        ],
      },
      {
        title: t("6. Inteligência artificial e voz"),
        items: [
          t("Quando aceitas a IA, o texto das conversas e os prints que decidires importar são enviados a um serviço de IA para gerar a resposta. Consoante a configuração do serviço, é a Groq ou o Vercel AI Gateway com modelos da Anthropic."),
          t("Não enviamos o teu nome, e-mail nem o identificador da tua conta ao serviço de IA. O fornecedor trata o texto segundo os seus próprios termos."),
          t("A IA só conversa e recolhe respostas. O veredicto, os alertas, os limites e as simulações são calculados por código da app, não pela IA. A IA está instruída a nunca dar sinais de compra ou venda."),
          t("O que escreves à IA pode conter dados sensíveis. Não escrevas dados de terceiros, nem números de documentos, contas ou cartões."),
          t("Se usares o microfone ou a leitura em voz alta, é o teu navegador ou sistema que faz a voz e o texto, e pode enviar o áudio ao fabricante (por exemplo Google ou Apple). O TradeMind não grava áudio."),
        ],
      },
      {
        title: t("7. Com quem partilhamos"),
        items: [
          t("Supabase: base de dados e autenticação."),
          t("Vercel: alojamento e funções do servidor; também o AI Gateway, quando é ele a ligar à IA."),
          t("Groq e Anthropic: serviço e modelos de IA, só se aceitares a IA."),
          t("Resend: envio dos e-mails de aviso do plano (o teu e-mail e a data em que o plano acaba)."),
          t("AppyPay (Multicaixa Express), Paddle (cartão) e NOWPayments (cripto): pagamentos."),
          t("Google Fonts: os tipos de letra carregam dos servidores da Google, que recebem o endereço IP do teu aparelho."),
        ],
        after: [
          t("Enviamos a cada fornecedor só o necessário para a sua função. Não vendemos os teus dados nem os usamos para publicidade. Só os divulgamos a uma autoridade quando a lei o exigir."),
          t("Estes fornecedores têm servidores fora de Angola, por isso os teus dados podem ser tratados fora do país."),
        ],
      },
      {
        title: t("8. Quanto tempo guardamos"),
        items: [
          t("Sessões, check-ins e banca: 90 dias por padrão, no aparelho e na conta. Com conta, podes escolher até 365 dias em «Conta & dados». A cópia na conta é apagada automaticamente depois desse prazo sem atividade."),
          t("A conta (nome e e-mail) mantém-se até a eliminares."),
          t("Registos de pagamento: enquanto a conta existir. Se eliminares a conta, apagamos os nossos; os fornecedores de pagamento guardam os deles como a lei lhes exige."),
          t("Prints: não são guardados."),
          t("O fornecedor da base de dados pode manter cópias de segurança com um prazo próprio."),
        ],
      },
      {
        title: t("9. Os teus direitos"),
        items: [
          t("Acesso e portabilidade: em «Conta & dados», «Descarregar os meus dados»; e o CSV na aba Evolução."),
          t("Apagar: em «Conta & dados», «Apagar todos os meus dados» ou «Eliminar a minha conta». Fica feito de imediato."),
          t("Corrigir: as regras do plano ficam bloqueadas depois do primeiro dia, de propósito, para não as mudares a quente. Se um dado estiver errado, apaga os dados e recomeça, ou escreve-nos."),
          t("Retirar o consentimento, opor-te ao tratamento ou pedir-nos que o limitemos."),
          t("Para exercer qualquer direito, escreve para {email}. Respondemos, em regra, até 30 dias.", { email: mail(c) }),
          t("Queixa: em Angola, à Agência de Proteção de Dados (APD). Se estás noutro país, à autoridade de proteção de dados do teu país."),
        ],
      },
      {
        title: t("10. Segurança"),
        paras: [
          t("Cada pessoa só acede aos seus dados (regras de acesso por utilizador na base de dados). As ligações são cifradas. As chaves privilegiadas ficam só no servidor, nunca no navegador. Os pagamentos só são ativados pelo servidor depois de o fornecedor os confirmar com assinatura verificada. Há limites diários de uso da IA."),
          t("Nenhum sistema é infalível. Se houver um incidente que te afete, avisamos-te e comunicamos à autoridade competente, como a lei exigir."),
        ],
      },
      {
        title: t("11. Idade"),
        paras: [t("O TradeMind é só para maiores de {idade} anos. Se soubermos que uma conta é de um menor, eliminamo-la.", { idade: MIN_AGE })],
      },
      {
        title: t("12. Alterações a esta política"),
        paras: [t("Quando mudarmos algo importante, avisamos na app antes de entrar em vigor e atualizamos a versão e a data no topo.")],
      },
      {
        title: t("13. Apoio em momentos difíceis"),
        paras: [t("Se te sentires sem saída ou a pensar em fazer mal a ti próprio, fala hoje com alguém de confiança ou com um profissional de saúde, e vai a um hospital se estiveres em perigo. O TradeMind não substitui esse apoio.")],
      },
    ],
  };
}

export function termsDoc(c: Contact): LegalDoc {
  return {
    id: "termos",
    title: t("Termos de Uso"),
    intro: t("Versão de {versao}. Ao criares conta ou usares o TradeMind, aceitas estes termos.", { versao: LEGAL_VERSION }),
    sections: [
      {
        title: t("1. Quem pode usar"),
        paras: [t("Tens de ter {idade} anos ou mais e capacidade legal. És responsável por manter a tua palavra-passe em segredo e pelo que acontece na tua conta.", { idade: MIN_AGE })],
      },
      {
        title: t("2. O que o serviço é"),
        items: [
          t("Uma ferramenta de acompanhamento da disciplina de quem opera nos mercados: check-in, plano, limites, alertas, diário e simulações."),
          t("Não é corretora, não executa ordens, não dá sinais de compra ou venda, e não é aconselhamento financeiro, de investimento, jurídico ou fiscal."),
          t("Não é um serviço de saúde, psicologia ou terapia, e não faz diagnósticos. Em caso de sofrimento ou crise, procura um profissional ou alguém de confiança."),
        ],
      },
      {
        title: t("3. Aviso de risco"),
        items: [
          t("Operar opções binárias e forex, sobretudo com alavancagem, pode fazer-te perder todo o capital. Só deves operar dinheiro que possas perder."),
          t("Em vários países as opções binárias são proibidas ou restritas. Cumprir a lei do teu país é responsabilidade tua."),
          t("As simulações (Noite 1001, Duplo e outras) são contas matemáticas com os teus números e hipóteses explicadas no ecrã. Não são previsões nem promessas de resultado."),
          t("Os vereditos e alertas são ajudas, não garantias. Os pesos e limiares são hipóteses de produto ainda em validação."),
          t("As decisões de operar, e os seus resultados, são sempre tuas."),
        ],
      },
      {
        title: t("4. Como deves usar"),
        items: [
          t("Usa o serviço só para ti e de forma legal."),
          t("Não tentes contornar os limites, os planos pagos, as quotas ou a segurança do serviço."),
          t("Não escrevas dados de outras pessoas além do mínimo necessário (ver a Política de Privacidade)."),
          t("Podemos limitar ou fechar uma conta que abuse do serviço, com aviso quando possível."),
        ],
      },
      {
        title: t("5. Planos e pagamentos"),
        items: [
          t("Os planos (Básico, Profissional e Premium) e os preços aparecem na página de planos. Sem plano ativo, as funcionalidades do serviço ficam fechadas; os teus dados continuam disponíveis para exportares ou apagares, dentro dos prazos de retenção."),
          t("Multicaixa Express (Angola) e cripto: pagas 30 dias de cada vez, sem renovação automática. Os dias que sobram somam-se aos novos quando renovas."),
          t("Cartão: subscrição mensal, que se renova até a cancelares. Cancelas a qualquer momento, pelo link de gestão que o Paddle envia no recibo ou escrevendo-nos, e manténs o acesso até ao fim do período já pago."),
          t("O plano só é ativado depois de o fornecedor de pagamento confirmar o pagamento."),
          t("Reembolsos: o período já iniciado não é reembolsável, salvo erro de cobrança, cobrança duplicada ou plano que não tenha sido ativado, casos em que devolvemos ou corrigimos. Pede em {email}. Para pagamentos por cartão aplicam-se também as regras do Paddle.", { email: mail(c) }),
          t("Se eliminares a conta com plano ativo, perdes os dias que restam."),
        ],
      },
      {
        title: t("6. Disponibilidade e alterações"),
        paras: [t("Fazemos por manter o serviço disponível mas não o garantimos sem interrupções. Podemos mudar, suspender ou terminar funcionalidades; mudanças relevantes são avisadas na app.")],
      },
      {
        title: t("7. Propriedade intelectual"),
        paras: [t("A marca, o código e o desenho do TradeMind pertencem ao responsável pelo serviço. Os teus dados continuam a ser teus. Dás-nos apenas a licença necessária para os tratar e prestar o serviço, nos termos da Política de Privacidade.")],
      },
      {
        title: t("8. Limitação de responsabilidade"),
        paras: [t("O serviço é prestado «como está». Na medida permitida pela lei, não respondemos por perdas de trading, lucros que não se verificaram, decisões tomadas com base na app, ou falhas de serviços de terceiros (corretoras, fornecedores de pagamento, IA). Nada aqui limita direitos que a lei não permita limitar.")],
      },
      {
        title: t("9. Privacidade"),
        paras: [t("O tratamento dos teus dados está descrito na Política de Privacidade, que faz parte destes termos.")],
      },
      {
        title: t("10. Lei aplicável"),
        paras: [t("Estes termos regem-se pela lei de {jurisdicao}, sem prejuízo dos direitos que a lei do teu país te dê como consumidor.", { jurisdicao: JURISDICTION })],
      },
      {
        title: t("11. Contacto"),
        paras: [t("{responsavel}: {email}.", { responsavel: who(c), email: mail(c) })],
      },
    ],
  };
}

export const legalDoc = (id: LegalId, c: Contact): LegalDoc => (id === "privacidade" ? privacyDoc(c) : termsDoc(c));

/** Texto simples do documento (para exportar, procurar e testar). */
export function legalText(doc: LegalDoc): string {
  return [doc.title, doc.intro, ...doc.sections.flatMap((s) => [s.title, ...(s.paras ?? []), ...(s.items ?? []), ...(s.after ?? [])])].join("\n");
}
