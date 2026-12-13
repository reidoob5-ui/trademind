import Brand from "../Brand";

export type LegalPage = "terms" | "privacy";

/** E-mail de contacto: definir VITE_CONTACT_EMAIL na Vercel. Sem ele, o texto remete para o e-mail de suporte do site. */
const CONTACT = ((import.meta.env as Record<string, string | undefined>).VITE_CONTACT_EMAIL ?? "").trim();
const contact = CONTACT ? <a href={`mailto:${CONTACT}`}>{CONTACT}</a> : <>o contacto de suporte indicado no site</>;

function Terms() {
  return (
    <>
      <h1>Termos de uso</h1>
      <p className="small">Versão de 13 de dezembro de 2026. Versão beta: o serviço está em teste e pode mudar.</p>
      <h3>1. O que é o TradeMind</h3>
      <p>Uma ferramenta de acompanhamento da disciplina e do controlo emocional de quem opera nos mercados. <b>Não é corretora</b>, não executa ordens, <b>não dá sinais</b> de compra ou venda e <b>não promete lucro</b> nem melhores resultados. Não é um serviço de saúde, nem terapia, e não faz diagnósticos.</p>
      <h3>2. Risco</h3>
      <p>Operar em mercados financeiros, sobretudo opções binárias e com alavancagem, envolve risco de perder todo o capital. As decisões de operar são sempre tuas. Os alertas, vereditos e cálculos são ajudas, não garantias; os pesos e limiares são hipóteses de produto ainda em validação.</p>
      <h3>3. A tua conta</h3>
      <p>Tens de dar um e-mail verdadeiro e guardar a tua palavra-passe. És responsável pelo que se faz com a tua conta. Tens de ser maior de idade na tua jurisdição para operar nos mercados e usar o serviço.</p>
      <h3>4. Planos, pagamento e acesso</h3>
      <p>O uso do TradeMind exige um plano ativo. Cada plano dura 30 dias, não renova sozinho e é pago adiantado. Se renovares antes do fim, os dias que restam contam primeiro e só depois começam os 30 novos. Quando o plano acaba, as funcionalidades ficam bloqueadas até renovares; o teu plano de trading e o teu diário continuam guardados dentro do prazo de retenção, e podes sempre exportar ou apagar os teus dados. Os alertas de segurança e o botão SOS ficam sempre disponíveis.</p>
      <p>Pagamentos em cripto são confirmados na rede; um pagamento parcial ou fora do prazo pode não ativar o plano. O administrador pode oferecer ou retirar planos e suspender contas em caso de abuso. Reembolsos e cancelamentos: pede por {contact}; analisamos cada caso de boa-fé e de acordo com a lei aplicável.</p>
      <h3>5. Uso aceitável</h3>
      <p>Não uses o serviço para fins ilegais, para tentar contornar limites de uso ou quotas, nem para atacar ou sobrecarregar o sistema.</p>
      <h3>6. Disponibilidade e responsabilidade</h3>
      <p>O serviço é fornecido «como está». Pode haver falhas, indisponibilidade ou erros de cálculo, e a IA pode errar. Na medida permitida pela lei, não respondemos por perdas em operações financeiras nem por decisões tomadas com base na app.</p>
      <h3>7. Mudanças</h3>
      <p>Podemos mudar ou suspender funcionalidades e atualizar estes termos. Mudanças relevantes serão avisadas na app.</p>
      <h3>8. Apoio em momentos difíceis</h3>
      <p>Se te sentires sem saída ou a pensar em fazer mal a ti próprio, fala hoje com alguém de confiança ou com um profissional de saúde, e vai a um hospital se estiveres em perigo. A app não substitui esse apoio.</p>
      <h3>9. Contacto</h3>
      <p>Dúvidas, pedidos ou reclamações: {contact}.</p>
    </>
  );
}

function Privacy() {
  return (
    <>
      <h1>Política de privacidade</h1>
      <p className="small">Versão de 13 de dezembro de 2026. Versão beta.</p>
      <h3>1. Que dados tratamos e para quê</h3>
      <ul>
        <li><b>Conta:</b> nome, e-mail e palavra-passe (cifrada), para entrares e recuperares a conta.</li>
        <li><b>Plano de trading</b> (modo, banca, regras, horários), <b>check-ins</b> (sono, estado emocional, pressão), <b>sessões e diário</b> (entradas, resultados, sentimentos, notas): para o veredicto antes de operar, os alertas e os padrões. Os dados de estado emocional são sensíveis e tratamo-los como tal.</li>
        <li><b>Pessoa de confiança</b> (opcional): só o nome e a confirmação de que ela aceitou. Não guardamos o contacto nem a mensagem enviada.</li>
        <li><b>Conversa com a IA:</b> o texto que escreves ou dizes é enviado ao serviço de IA para responder. Não o guardamos na tua conta depois de saíres.</li>
        <li><b>Prints do histórico</b> (opcional): lidos pela IA; a imagem não fica guardada. Só ficam as operações que confirmares.</li>
        <li><b>Pagamentos:</b> plano, valor, estado e identificador da fatura. Não vemos nem guardamos dados do teu cartão ou da tua carteira cripto.</li>
        <li><b>Uso da IA:</b> uma contagem diária de pedidos, para aplicar limites.</li>
      </ul>
      <p>O administrador vê apenas dados da conta (e-mail, plano, validade, pagamentos e uso da IA). <b>Não vê</b> o teu diário, as tuas emoções nem o teu plano de trading.</p>
      <h3>2. Com quem partilhamos</h3>
      <ul>
        <li><b>Supabase:</b> base de dados e autenticação.</li>
        <li><b>Vercel:</b> alojamento da aplicação.</li>
        <li><b>Groq:</b> serviço de IA que processa a conversa e os prints (modelos abertos como gpt-oss), só quando usas essas funções.</li>
        <li><b>NOWPayments</b> (cripto), <b>AppyPay</b> (Multicaixa Express) e <b>Paddle</b> (cartão): processam os pagamentos, quando os usas.</li>
        <li>O reconhecimento de voz, se o usares, é feito pelo teu navegador.</li>
      </ul>
      <p>Estes fornecedores podem tratar dados fora de Angola. Não vendemos os teus dados nem os usamos para publicidade.</p>
      <h3>3. Quanto tempo guardamos</h3>
      <p>Por defeito, <b>90 dias</b> de sessões, check-ins e banca. Com conta, podes escolher até 365 dias em «Conta &amp; dados». Os registos mais antigos são apagados automaticamente. Cópias de segurança dos fornecedores podem existir por um período limitado.</p>
      <h3>4. Os teus direitos</h3>
      <p>Podes <b>exportar</b> os teus dados (CSV) e <b>apagar tudo</b> em «Conta &amp; dados» e no Diário, mesmo sem plano ativo. Para acesso, correção ou eliminação da conta, escreve para {contact}.</p>
      <h3>5. Segurança</h3>
      <p>Cada utilizador só acede aos seus próprios dados (regras de acesso na base de dados), as ligações são cifradas e as chaves privadas ficam só no servidor. Nenhum sistema é infalível; se houver um incidente que te afete, avisamos-te.</p>
      <h3>6. Corretoras</h3>
      <p>O TradeMind nunca pede nem guarda palavras-passe ou acessos às tuas corretoras. Antes de enviares um print, corta nomes, e-mails e números de conta.</p>
      <h3>7. Contacto</h3>
      <p>{contact}</p>
    </>
  );
}

export default function Legal({ page, onBack }: { page: LegalPage; onBack: () => void }) {
  return (
    <main className="shell">
      <nav className="topbar"><Brand /><button type="button" className="nav-button" onClick={onBack}>Voltar</button></nav>
      <section className="panel legal">{page === "terms" ? <Terms /> : <Privacy />}</section>
    </main>
  );
}
