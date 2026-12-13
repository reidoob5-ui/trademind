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

/** Os fornecedores externos que o código contacta. Ver tests/legal.test.ts. */
export const PROVIDERS = ["Supabase", "Vercel", "Groq", "Anthropic", "AppyPay", "Paddle", "NOWPayments", "Resend", "Google Fonts"] as const;

const who = (c: Contact) => c.name.trim() || "o responsável pelo TradeMind";
const mail = (c: Contact) => c.email.trim() || "o contacto de suporte indicado no site";

export function privacyDoc(c: Contact): LegalDoc {
  return {
    id: "privacidade",
    title: "Política de Privacidade",
    intro: `Versão de ${LEGAL_VERSION}. Escrevemos isto em linguagem simples porque o TradeMind lida com coisas pessoais: como te sentes, o teu dinheiro e as pessoas à tua volta.`,
    sections: [
      {
        title: "1. Quem somos",
        paras: [`O TradeMind é operado por ${who(c)}. Para qualquer questão sobre os teus dados, escreve para ${mail(c)}.`],
      },
      {
        title: "2. O que o TradeMind é e não é",
        items: [
          "É uma ferramenta de acompanhamento da disciplina de quem opera nos mercados.",
          "Não é corretora, não executa ordens, não dá sinais de compra ou venda e não promete lucro.",
          "Não é um serviço de saúde, de psicologia nem de terapia, e não faz diagnósticos. O veredicto do check-in é uma indicação baseada no que respondeste.",
        ],
      },
      {
        title: "3. Os dados que tratamos e porquê",
        items: [
          "Conta: nome, e-mail, palavra-passe e plano escolhido. A palavra-passe fica cifrada no serviço de autenticação e nós não a vemos. Serve para criar e proteger a tua conta.",
          "Plano de trading: modo (binárias ou forex), banca, regras de entrada, limites e horários. Serve para calcular valores de entrada, limites e alertas.",
          "Check-ins: o que respondes sobre sono, álcool ou substâncias, como te sentes, problemas que pesam (dinheiro, família ou relacionamento, saúde, trabalho, luto, perdas recentes) e pressão para ganhar. Servem para o veredicto antes de operares. Descrevem o teu estado emocional e podem revelar informação de saúde ou da tua vida privada: tratamo-los como dados sensíveis.",
          "Sessões e diário: entradas, resultados, banca, o que sentiste, notas, a carta ao teu eu e a regra que escolheste proteger. Servem para os alertas, padrões, revisões e simulações (Noite 1001 e Duplo).",
          "Conversas com a IA (plano, check-in e «Conversar»): o texto que escreves ou dizes, para conduzir a conversa. A conversa em si não fica guardada na tua conta: ficam só o plano, os check-ins e as notas que ela ajudou a preencher.",
          "Prints do histórico (opcional): a imagem é lida pela IA para extrair operações e não fica guardada. Só ficam as operações que confirmares. O CSV é lido no teu aparelho.",
          "Pessoa de confiança (opcional): só o nome que escolheres e a tua confirmação de que a pessoa aceitou. Não guardamos telefone nem e-mail.",
          "Pagamentos: plano, valor, estado e datas. No Multicaixa Express, o número que escreves é enviado ao AppyPay para pedir o pagamento e não fica guardado por nós. Cartão e cripto são tratados pelo Paddle e pela NOWPayments: nós não vemos nem guardamos dados do teu cartão.",
          "E-mails de serviço: o teu e-mail é usado para confirmar a conta, recuperar a palavra-passe e avisar-te cinco dias antes de o plano acabar.",
          "Dados técnicos: a contagem diária de uso da IA (para os limites) e os registos técnicos do alojamento. Nos nossos registos de erros não guardamos o que escreves.",
        ],
      },
      {
        title: "4. Outras pessoas e emoções que não são só tuas",
        paras: [
          "Ao falares de ti, é natural falares de outras pessoas: família, parceiro ou parceira, amigos, colegas. Pedimos-te que partilhes o mínimo: sem nomes completos, contactos, moradas nem pormenores de saúde de terceiros.",
        ],
        items: [
          "Os check-ins guardam categorias («Família ou relacionamento»), não nomes nem histórias.",
          "O que escreveres em notas, diário, carta ou conversas fica na tua conta e só tu o vês. Não o usamos para criar perfis dessas pessoas nem para as contactar. Se usares a conversa com a IA, esse texto passa pelo serviço de IA como o resto da conversa.",
          "A pessoa de confiança é uma escolha tua e tem de ter aceitado. A app nunca envia nada sozinha: só abre a partilha do aparelho quando tocas no botão, e és tu a escolher o destinatário.",
          `Se és a pessoa de confiança de alguém e não queres que o teu nome conste, pede-lhe que o retire em «Conta & dados» ou escreve para ${mail(c)}.`,
          "O painel de administração da app não mostra o conteúdo dos diários, check-ins nem conversas. Quem administra a base de dados tem, por necessidade técnica, um acesso possível aos registos; esse acesso é limitado e não é usado para ler o teu conteúdo.",
        ],
      },
      {
        title: "5. Consentimento e bases legais",
        items: [
          "Guardar o plano, os check-ins e o diário (no aparelho e, se escolheres, na conta) e usar a IA dependem do teu consentimento explícito, que dás ao criar o plano. Podes aceitar uma coisa sem a outra («Aceito, sem IA»).",
          "Podes retirar o consentimento quando quiseres, em «Conta & dados»: desligar a IA, apagar os teus dados ou eliminar a conta. Retirar o consentimento não afeta o que já foi tratado antes.",
          "A conta e os pagamentos são necessários para te prestar o serviço. Os registos de pagamento também servem obrigações legais e contabilísticas.",
        ],
      },
      {
        title: "6. Inteligência artificial e voz",
        items: [
          "Quando aceitas a IA, o texto das conversas e os prints que decidires importar são enviados a um serviço de IA para gerar a resposta. Consoante a configuração do serviço, é a Groq ou o Vercel AI Gateway com modelos da Anthropic.",
          "Não enviamos o teu nome, e-mail nem o identificador da tua conta ao serviço de IA. O fornecedor trata o texto segundo os seus próprios termos.",
          "A IA só conversa e recolhe respostas. O veredicto, os alertas, os limites e as simulações são calculados por código da app, não pela IA. A IA está instruída a nunca dar sinais de compra ou venda.",
          "O que escreves à IA pode conter dados sensíveis. Não escrevas dados de terceiros, nem números de documentos, contas ou cartões.",
          "Se usares o microfone ou a leitura em voz alta, é o teu navegador ou sistema que faz a voz e o texto, e pode enviar o áudio ao fabricante (por exemplo Google ou Apple). O TradeMind não grava áudio.",
        ],
      },
      {
        title: "7. Com quem partilhamos",
        items: [
          "Supabase: base de dados e autenticação.",
          "Vercel: alojamento e funções do servidor; também o AI Gateway, quando é ele a ligar à IA.",
          "Groq e Anthropic: serviço e modelos de IA, só se aceitares a IA.",
          "Resend: envio dos e-mails de aviso do plano (o teu e-mail e a data em que o plano acaba).",
          "AppyPay (Multicaixa Express), Paddle (cartão) e NOWPayments (cripto): pagamentos.",
          "Google Fonts: os tipos de letra carregam dos servidores da Google, que recebem o endereço IP do teu aparelho.",
        ],
        after: [
          "Enviamos a cada fornecedor só o necessário para a sua função. Não vendemos os teus dados nem os usamos para publicidade. Só os divulgamos a uma autoridade quando a lei o exigir.",
          "Estes fornecedores têm servidores fora de Angola, por isso os teus dados podem ser tratados fora do país.",
        ],
      },
      {
        title: "8. Quanto tempo guardamos",
        items: [
          "Sessões, check-ins e banca: 90 dias por padrão, no aparelho e na conta. Com conta, podes escolher até 365 dias em «Conta & dados». A cópia na conta é apagada automaticamente depois desse prazo sem atividade.",
          "A conta (nome e e-mail) mantém-se até a eliminares.",
          "Registos de pagamento: enquanto a conta existir. Se eliminares a conta, apagamos os nossos; os fornecedores de pagamento guardam os deles como a lei lhes exige.",
          "Prints: não são guardados.",
          "O fornecedor da base de dados pode manter cópias de segurança com um prazo próprio.",
        ],
      },
      {
        title: "9. Os teus direitos",
        items: [
          "Acesso e portabilidade: em «Conta & dados», «Descarregar os meus dados»; e o CSV na aba Evolução.",
          "Apagar: em «Conta & dados», «Apagar todos os meus dados» ou «Eliminar a minha conta». Fica feito de imediato.",
          "Corrigir: as regras do plano ficam bloqueadas depois do primeiro dia, de propósito, para não as mudares a quente. Se um dado estiver errado, apaga os dados e recomeça, ou escreve-nos.",
          "Retirar o consentimento, opor-te ao tratamento ou pedir-nos que o limitemos.",
          `Para exercer qualquer direito, escreve para ${mail(c)}. Respondemos, em regra, até 30 dias.`,
          "Queixa: em Angola, à Agência de Proteção de Dados (APD). Se estás noutro país, à autoridade de proteção de dados do teu país.",
        ],
      },
      {
        title: "10. Segurança",
        paras: [
          "Cada pessoa só acede aos seus dados (regras de acesso por utilizador na base de dados). As ligações são cifradas. As chaves privilegiadas ficam só no servidor, nunca no navegador. Os pagamentos só são ativados pelo servidor depois de o fornecedor os confirmar com assinatura verificada. Há limites diários de uso da IA.",
          "Nenhum sistema é infalível. Se houver um incidente que te afete, avisamos-te e comunicamos à autoridade competente, como a lei exigir.",
        ],
      },
      {
        title: "11. Idade",
        paras: [`O TradeMind é só para maiores de ${MIN_AGE} anos. Se soubermos que uma conta é de um menor, eliminamo-la.`],
      },
      {
        title: "12. Alterações a esta política",
        paras: ["Quando mudarmos algo importante, avisamos na app antes de entrar em vigor e atualizamos a versão e a data no topo."],
      },
      {
        title: "13. Apoio em momentos difíceis",
        paras: ["Se te sentires sem saída ou a pensar em fazer mal a ti próprio, fala hoje com alguém de confiança ou com um profissional de saúde, e vai a um hospital se estiveres em perigo. O TradeMind não substitui esse apoio."],
      },
    ],
  };
}

export function termsDoc(c: Contact): LegalDoc {
  return {
    id: "termos",
    title: "Termos de Uso",
    intro: `Versão de ${LEGAL_VERSION}. Ao criares conta ou usares o TradeMind, aceitas estes termos.`,
    sections: [
      {
        title: "1. Quem pode usar",
        paras: [`Tens de ter ${MIN_AGE} anos ou mais e capacidade legal. És responsável por manter a tua palavra-passe em segredo e pelo que acontece na tua conta.`],
      },
      {
        title: "2. O que o serviço é",
        items: [
          "Uma ferramenta de acompanhamento da disciplina de quem opera nos mercados: check-in, plano, limites, alertas, diário e simulações.",
          "Não é corretora, não executa ordens, não dá sinais de compra ou venda, e não é aconselhamento financeiro, de investimento, jurídico ou fiscal.",
          "Não é um serviço de saúde, psicologia ou terapia, e não faz diagnósticos. Em caso de sofrimento ou crise, procura um profissional ou alguém de confiança.",
        ],
      },
      {
        title: "3. Aviso de risco",
        items: [
          "Operar opções binárias e forex, sobretudo com alavancagem, pode fazer-te perder todo o capital. Só deves operar dinheiro que possas perder.",
          "Em vários países as opções binárias são proibidas ou restritas. Cumprir a lei do teu país é responsabilidade tua.",
          "As simulações (Noite 1001, Duplo e outras) são contas matemáticas com os teus números e hipóteses explicadas no ecrã. Não são previsões nem promessas de resultado.",
          "Os vereditos e alertas são ajudas, não garantias. Os pesos e limiares são hipóteses de produto ainda em validação.",
          "As decisões de operar, e os seus resultados, são sempre tuas.",
        ],
      },
      {
        title: "4. Como deves usar",
        items: [
          "Usa o serviço só para ti e de forma legal.",
          "Não tentes contornar os limites, os planos pagos, as quotas ou a segurança do serviço.",
          "Não escrevas dados de outras pessoas além do mínimo necessário (ver a Política de Privacidade).",
          "Podemos limitar ou fechar uma conta que abuse do serviço, com aviso quando possível.",
        ],
      },
      {
        title: "5. Planos e pagamentos",
        items: [
          "Os planos (Básico, Profissional e Premium) e os preços aparecem na página de planos. Sem plano ativo, as funcionalidades do serviço ficam fechadas; os teus dados continuam disponíveis para exportares ou apagares, dentro dos prazos de retenção.",
          "Multicaixa Express (Angola) e cripto: pagas 30 dias de cada vez, sem renovação automática. Os dias que sobram somam-se aos novos quando renovas.",
          "Cartão: subscrição mensal, que se renova até a cancelares. Cancelas a qualquer momento, pelo link de gestão que o Paddle envia no recibo ou escrevendo-nos, e manténs o acesso até ao fim do período já pago.",
          "O plano só é ativado depois de o fornecedor de pagamento confirmar o pagamento.",
          `Reembolsos: o período já iniciado não é reembolsável, salvo erro de cobrança, cobrança duplicada ou plano que não tenha sido ativado, casos em que devolvemos ou corrigimos. Pede em ${mail(c)}. Para pagamentos por cartão aplicam-se também as regras do Paddle.`,
          "Se eliminares a conta com plano ativo, perdes os dias que restam.",
        ],
      },
      {
        title: "6. Disponibilidade e alterações",
        paras: ["Fazemos por manter o serviço disponível mas não o garantimos sem interrupções. Podemos mudar, suspender ou terminar funcionalidades; mudanças relevantes são avisadas na app."],
      },
      {
        title: "7. Propriedade intelectual",
        paras: ["A marca, o código e o desenho do TradeMind pertencem ao responsável pelo serviço. Os teus dados continuam a ser teus. Dás-nos apenas a licença necessária para os tratar e prestar o serviço, nos termos da Política de Privacidade."],
      },
      {
        title: "8. Limitação de responsabilidade",
        paras: ["O serviço é prestado «como está». Na medida permitida pela lei, não respondemos por perdas de trading, lucros que não se verificaram, decisões tomadas com base na app, ou falhas de serviços de terceiros (corretoras, fornecedores de pagamento, IA). Nada aqui limita direitos que a lei não permita limitar."],
      },
      {
        title: "9. Privacidade",
        paras: ["O tratamento dos teus dados está descrito na Política de Privacidade, que faz parte destes termos."],
      },
      {
        title: "10. Lei aplicável",
        paras: [`Estes termos regem-se pela lei de ${JURISDICTION}, sem prejuízo dos direitos que a lei do teu país te dê como consumidor.`],
      },
      {
        title: "11. Contacto",
        paras: [`${who(c)}: ${mail(c)}.`],
      },
    ],
  };
}

export const legalDoc = (id: LegalId, c: Contact): LegalDoc => (id === "privacidade" ? privacyDoc(c) : termsDoc(c));

/** Texto simples do documento (para exportar, procurar e testar). */
export function legalText(doc: LegalDoc): string {
  return [doc.title, doc.intro, ...doc.sections.flatMap((s) => [s.title, ...(s.paras ?? []), ...(s.items ?? []), ...(s.after ?? [])])].join("\n");
}
