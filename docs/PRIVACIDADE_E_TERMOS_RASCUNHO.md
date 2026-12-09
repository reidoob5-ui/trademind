# Privacidade e termos de uso — RASCUNHO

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
| Mensagens da conversa com a IA | Conduzir o plano e o check-in | Enviadas ao serviço de IA; **[CONFIRMAR]** se alguma fica registada |
| Prints do histórico (opcional) | Ler operações | Enviados ao serviço de IA; **não ficam guardados** por nós. Só ficam as operações que confirmares |

Os dados do check-in descrevem o teu estado emocional. Tratamo-los como dados sensíveis.

## 4. Com quem partilhamos
- **Supabase** (base de dados e autenticação).
- **Vercel** (alojamento e AI Gateway) e **Anthropic** (modelo de IA), apenas quando aceitas a IA.
- O reconhecimento de voz, se o usares, é feito pelo teu navegador.
- **[CONFIRMAR]** lista completa de subprocessadores e países onde os dados são tratados.
- Não vendemos os teus dados nem os usamos para publicidade.

## 5. Quanto tempo guardamos
- No aparelho e na conta, no máximo **90 dias** de sessões e check-ins; os mais antigos são apagados automaticamente (`supabase/retention.sql`).
- **[CONFIRMAR]** retenção de cópias de segurança do fornecedor.

## 6. Os teus direitos e controlo
- **Apagar tudo**: o botão «Apagar todos os meus dados» no Diário apaga o plano, os check-ins e o diário.
- **Exportar**: CSV na aba Evolução.
- **Sem IA**: podes aceitar guardar o plano sem aceitar a IA; o fluxo guiado funciona sem ela.
- Pedidos de acesso, correção ou eliminação da conta: **[PREENCHER: contacto]**.

## 7. Segurança
Isolamento por utilizador (RLS) na base de dados, ligações cifradas, sem chaves privilegiadas no navegador, quotas diárias de IA. Nenhum sistema é infalível; avisaremos em caso de incidente que te afete **[PREENCHER: prazo e canal]**.

## 8. Corretoras
O TradeMind **não pede nem guarda** palavras-passe, tokens ou acessos às tuas corretoras. Os resultados entram por registo manual ou por print que tu confirmas. Para te protegeres, corta nomes, e-mails e números de conta dos prints antes de os enviar.

## 9. Termos de uso (resumo)
1. Usas o serviço por tua conta e risco; as decisões de operar são tuas.
2. Os alertas e vereditos são ajudas, não garantias. Os pesos e limiares são hipóteses de produto ainda em validação.
3. Não podes usar o serviço para fins ilegais nem tentar contornar os limites de uso.
4. Podemos mudar ou suspender funcionalidades. Mudanças relevantes serão avisadas.
5. Preços, subscrição, reembolso e cancelamento: **[PREENCHER quando houver cobrança]**.
6. Lei aplicável e foro: **[PREENCHER]**.

## 10. Apoio em momentos difíceis
Se te sentires sem saída ou a pensar em fazer mal a ti próprio, fala hoje com alguém de confiança ou com um profissional de saúde, e vai a um hospital se estiveres em perigo. A app não substitui esse apoio.
