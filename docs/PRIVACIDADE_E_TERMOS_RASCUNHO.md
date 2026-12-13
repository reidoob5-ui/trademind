# Privacidade e termos de uso — RASCUNHO

> O texto mostrado na app vive em `shared/legal.ts` (versão `LEGAL_VERSION`, jurisdição `JURISDICTION`, idade mínima `MIN_AGE`, lista `PROVIDERS`) e é desenhado por `src/screens/Legal.tsx`. O aceite fica nos metadados da conta (`terms_version`, `terms_accepted_at`). Contacto: `VITE_LEGAL_NAME` e `VITE_CONTACT_EMAIL`. Este ficheiro é o resumo para o jurista rever; o texto final é o do código.

> **Estado: rascunho técnico, não é aconselhamento jurídico.** Descreve o que o código faz hoje. Antes de lançar, tem de ser revisto por um advogado da jurisdição onde o serviço é oferecido (por exemplo, a legislação de proteção de dados de Angola) e os campos `[PREENCHER]` completados. Se o código mudar, este texto tem de mudar no mesmo PR.

## 1. Quem somos
Responsável pelo serviço: **[PREENCHER: nome ou empresa, morada, e-mail de contacto]**.

## 2. O que o TradeMind é e não é
- É uma ferramenta de acompanhamento da disciplina de quem opera nos mercados.
- **Não** é corretora, não executa ordens, não dá sinais de compra ou venda e não promete lucro nem melhores resultados.
- **Não** é um serviço de saúde nem terapia, e não faz diagnósticos. O veredicto do check-in é uma indicação baseada nas tuas respostas.
- Operar em mercados financeiros, sobretudo opções binárias e alavancagem, envolve risco de perder todo o capital.

## 3. Que dados tratamos
| Dados | Para quê | Onde ficam |
|---|---|---|
| E-mail e palavra-passe (conta) | Entrar e recuperar a conta | Supabase Auth |
| Plano (modo, banca, regras, horários) | Calcular entradas e alertas | No teu aparelho; na conta, só se aceitares |
| Check-ins (respostas sobre sono, estado emocional, pressão) | Veredicto antes de operar | Idem |
| Sessões e diário (entradas, resultados, sentimentos, notas, carta ao teu eu) | Alertas, padrões e revisão semanal | Idem |
| Nome de uma pessoa de confiança (opcional) | Preparar um pedido de apoio manual depois de um stop | No teu aparelho e, se aceitares, na tua conta |
| Mensagens da conversa com a IA | Conduzir o plano e o check-in | Enviadas ao serviço de IA; **[CONFIRMAR]** se alguma fica registada |
| Prints do histórico (opcional) | Ler operações | Enviados ao serviço de IA; **não ficam guardados** por nós. Só ficam as operações que confirmares |
| CSV do histórico (opcional) | Importar operações | Lido localmente no aparelho; não é enviado à IA |

Os dados do check-in descrevem o teu estado emocional. Tratamo-los como dados sensíveis.

## 4. Com quem partilhamos
- **Supabase** (base de dados e autenticação).
- **Vercel** (alojamento) e **Groq** (modelos de IA abertos, como gpt-oss), apenas quando aceitas a IA. Se o AI Gateway for usado em vez do Groq, trocar aqui.
- O reconhecimento de voz, se o usares, é feito pelo teu navegador.
- Se configurares uma pessoa de confiança, guardamos só o nome e a confirmação de consentimento. Depois de um stop, só partilhamos uma mensagem genérica quando tocares no botão; o diálogo do aparelho deixa-te escolher o destinatário e confirmar. O TradeMind não recebe confirmação nem guarda o contacto, o destinatário ou a mensagem enviada.
- **[CONFIRMAR]** lista completa de subprocessadores e países onde os dados são tratados.
- Não vendemos os teus dados nem os usamos para publicidade.

## 5. Quanto tempo guardamos
- No aparelho e na conta, por padrão **90 dias** de sessões, check-ins e banca. Com conta, podes escolher explicitamente até **365 dias** em «Conta & dados»; os registos e contas inativas são apagados automaticamente (`supabase/retention.sql`).
- **[CONFIRMAR]** retenção de cópias de segurança do fornecedor.

## 6. Os teus direitos e controlo
- **Apagar tudo**: o botão «Apagar todos os meus dados» no Diário apaga o plano, os check-ins e o diário.
- **Exportar**: CSV na aba Evolução.
- **Sem IA**: podes aceitar guardar o plano sem aceitar a IA; o fluxo guiado funciona sem ela.
- Pedidos de acesso, correção ou eliminação da conta: **[PREENCHER: contacto]**.

## 7. Segurança
Isolamento por utilizador (RLS) na base de dados, ligações cifradas, sem chaves privilegiadas no navegador, quotas diárias de IA. Nenhum sistema é infalível; avisaremos em caso de incidente que te afete **[PREENCHER: prazo e canal]**.

## 8. Corretoras
O TradeMind **não pede nem guarda** palavras-passe, tokens ou acessos às tuas corretoras. Os resultados entram por registo manual, CSV lido localmente ou por print que tu confirmas. Para te protegeres, corta nomes, e-mails e números de conta dos prints antes de os enviar.

## 9. Termos de uso (resumo)
1. Usas o serviço por tua conta e risco; as decisões de operar são tuas.
2. Os alertas e vereditos são ajudas, não garantias. Os pesos e limiares são hipóteses de produto ainda em validação.
3. Não podes usar o serviço para fins ilegais nem tentar contornar os limites de uso.
4. Podemos mudar ou suspender funcionalidades. Mudanças relevantes serão avisadas.
5. Preços, subscrição, reembolso e cancelamento: **[PREENCHER quando houver cobrança]**.
6. Lei aplicável e foro: **[PREENCHER]**.

## 10. Apoio em momentos difíceis
Se te sentires sem saída ou a pensar em fazer mal a ti próprio, fala hoje com alguém de confiança ou com um profissional de saúde, e vai a um hospital se estiveres em perigo. A app não substitui esse apoio.


## Acrescentado em 13/12/2026 (ver `shared/legal.ts`)
- **Outras pessoas e emoções**: o trader pode falar de familiares, parceiros ou colegas no diário e nas conversas. O texto diz que isso é escrito por ele, que não é partilhado e que só vai à IA se ele aceitar; pede que não escreva dados que identifiquem terceiros (nomes completos, contactos, saúde de outros).
- **Idade**: 18+ declarado no registo e nos termos.
- **Prestadores**: também Anthropic (AI Gateway, se usado), Resend (aviso de renovação por email) e Google Fonts (o IP do visitante chega à Google).
- **Direitos**: descarregar, apagar dados e eliminar a conta dentro da app (`api/account.ts`); queixa à Agência de Proteção de Dados (APD).
- **Angola**: a Lei n.º 22/11 (proteção de dados pessoais) e a APD exigem notificação/autorização prévia para tratar dados sensíveis e para transferências internacionais. Isto não se resolve com código: confirma com um advogado angolano antes de publicar. Os valores por defeito do foro (comarca de Luanda) e dos reembolsos (período iniciado não reembolsável, salvo erro de cobrança, duplicado ou plano não ativado) são sugestões a confirmar.
- **Retenção**: `supabase/retention.sql` apaga só a cópia do estado (`user_state`) por inatividade; o email da conta fica até o utilizador a eliminar. O script tem de ser corrido à mão no SQL Editor.
