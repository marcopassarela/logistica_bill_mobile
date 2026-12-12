import Link from "next/link";

const secoes = [
  {
    titulo: "1. Apresentação e compromisso com a privacidade",
    texto: `Esta Política de Privacidade explica como dados pessoais podem ser tratados no contexto da plataforma Logísticas Bill, incluindo acesso, autenticação, gestão administrativa e operações logísticas. O tratamento deverá observar a Lei nº 13.709/2018 (Lei Geral de Proteção de Dados Pessoais — LGPD), o Marco Civil da Internet e demais normas aplicáveis.

A proteção de dados depende das atividades efetivamente realizadas por cada participante. A organização que utiliza e administra a instância normalmente determina as finalidades e os meios essenciais do tratamento dos dados operacionais de seus colaboradores, clientes, motoristas e fornecedores. O fornecedor da plataforma poderá atuar como operador quando tratar dados em nome e segundo as instruções da Organização, ou assumir outro papel quando determinar finalidades próprias. Essa classificação deve refletir a realidade, os contratos e as decisões efetivamente tomadas.

Esta Política deve ser complementada pela identificação da entidade controladora responsável pela instância e, quando aplicável, pelas informações do fornecedor da Plataforma e dos prestadores envolvidos.`,
  },
  {
    titulo: "2. Identificação do controlador e dos agentes de tratamento",
    texto: `Controlador: é a pessoa natural ou jurídica que toma as decisões referentes ao tratamento dos dados pessoais. No contexto dos registros internos de uma instância, essa função tende a caber à organização que utiliza e administra o sistema, devendo sua razão social, CNPJ, endereço e canal de contato ser informados pela própria Organização.

Fornecedor da Plataforma: sua função jurídica deverá ser definida conforme as atividades efetivamente realizadas. Quando tratar dados exclusivamente para disponibilizar a solução e segundo instruções documentadas do controlador, poderá atuar como operador. Se determinar finalidades próprias, poderá ser controlador em relação a essas operações.

Encarregado pelo tratamento de dados pessoais: a identidade e o contato do encarregado, quando indicado ou exigido, deverão ser divulgados pelo controlador de forma clara e acessível, observadas as regras e hipóteses de dispensa previstas pela ANPD. O e-mail naoresponda.logisticasbill@gmail.com foi informado como contato geral, mas ainda precisa ser confirmado como canal apto a receber, monitorar e responder solicitações de titulares. Não se declara, nesta Política, que esse endereço já seja o contato formal de um encarregado designado.

A Organização deve disponibilizar aos titulares a identificação completa do controlador e informar se existe encarregado designado ou canal responsável por atender às solicitações.`,
  },
  {
    titulo: "3. Categorias de dados pessoais que podem ser tratados",
    texto: `Conforme os módulos habilitados, as configurações e as atividades realizadas, poderão ser tratados:

• Dados de identificação e cadastro: nome, nome de usuário, identificadores internos, e-mail e informações de perfil ou cargo, quando fornecidos.
• Dados de vínculo profissional: relação com funcionário, motorista, equipe, função, permissões e situação de acesso.
• Dados operacionais: informações relacionadas a diárias, faltas, escalas, rotas, entregas, carregamentos, veículos, agendamentos, manutenções e relatórios.
• Dados de documentos e anexos: informações constantes de arquivos e documentos inseridos pelos usuários, que podem conter dados pessoais de terceiros.
• Dados de autenticação e segurança: registros técnicos necessários à validação de sessão, controle de acesso, prevenção de fraude, auditoria de eventos e proteção da Plataforma.
• Dados de comunicação: informações fornecidas em solicitações de suporte, denúncias, mensagens e comunicações administrativas.
• Dados de preferências e funcionamento local: configurações de interface e informações técnicas armazenadas no navegador para manter preferências ou apoiar funcionalidades do sistema.
• Dados de idade: data de nascimento, quando solicitada para verificar a regra de elegibilidade e aplicar salvaguardas relacionadas à idade.

A lista descreve categorias possíveis, não significa que todos os dados sejam coletados de todos os usuários. A Organização deverá habilitar e utilizar apenas os campos necessários às finalidades legítimas. Não se deve inserir dados sensíveis ou excessivos em campos livres sem avaliação específica, fundamento legal e controles apropriados.`,
  },
  {
    titulo: "4. Origem dos dados e forma de coleta",
    texto: `Os dados podem ser fornecidos diretamente pelo usuário durante o cadastro, autenticação, preenchimento de formulários, anexação de documentos ou contato com suporte. Também podem ser inseridos por administradores e outros usuários autorizados no exercício de suas funções.

Determinados dados técnicos podem ser gerados automaticamente durante o uso, como informações necessárias à manutenção da sessão, segurança, diagnóstico de falhas e registro de operações. Dados operacionais podem ser produzidos pela utilização dos módulos e pela interação entre usuários autorizados.

A Organização deverá informar seus colaboradores e demais titulares sobre os registros realizados em seu contexto de trabalho, inclusive quando dados forem inseridos por gestores ou administradores. A coleta indireta deverá respeitar a finalidade, a necessidade, a transparência e os direitos dos titulares.`,
  },
  {
    titulo: "5. Finalidades do tratamento",
    texto: `Os dados poderão ser tratados, conforme a funcionalidade utilizada, para:

• Criar, identificar e administrar contas de acesso.
• Autenticar usuários e manter sessões seguras.
• Aplicar permissões, perfis e restrições de acesso.
• Executar processos administrativos e logísticos autorizados pela Organização.
• Registrar e consultar informações de funcionários, veículos, rotas, entregas, carregamentos, diárias, faltas, agendamentos e manutenções.
• Produzir relatórios e indicadores operacionais.
• Manter integridade, rastreabilidade e histórico de operações relevantes.
• Prevenir fraudes, acessos indevidos, abuso e incidentes de segurança.
• Corrigir erros, prestar suporte e manter a disponibilidade da Plataforma.
• Cumprir obrigações legais ou regulatórias e exercer direitos em procedimentos administrativos, judiciais ou arbitrais.
• Verificar a elegibilidade etária e aplicar medidas de proteção adequadas.
• Gerenciar preferências e funcionalidades locais solicitadas pelo usuário.
• Enviar comunicações operacionais necessárias ao serviço.

Dados não deverão ser reutilizados para finalidade incompatível com aquela informada. Qualquer nova finalidade deverá ser avaliada quanto à compatibilidade, base legal, transparência e necessidade de nova informação ou manifestação do titular.`,
  },
  {
    titulo: "6. Bases legais",
    texto: `Cada operação de tratamento deverá estar amparada por uma hipótese legal adequada prevista na LGPD. Conforme o contexto, poderão ser aplicáveis:

• Execução de contrato ou procedimentos preliminares relacionados a contrato, quando o tratamento for necessário à relação da qual o titular participe ou a pedido dele.
• Cumprimento de obrigação legal ou regulatória.
• Exercício regular de direitos em processo judicial, administrativo ou arbitral.
• Legítimo interesse, quando cabível, após avaliação de finalidade, necessidade, expectativa legítima, impactos e salvaguardas, sem prevalecer sobre direitos e liberdades fundamentais do titular.
• Consentimento, quando for a hipótese adequada, específico, informado, livre, inequívoco e demonstrável.
• Outras hipóteses previstas nos artigos 7º, 11 e demais disposições aplicáveis da LGPD, conforme a natureza dos dados e a finalidade.

O aceite dos Termos de Serviço não constitui consentimento genérico para todos os tratamentos. A ciência desta Política também não substitui a identificação da base legal de cada atividade. Quando o tratamento depender de consentimento, a manifestação deverá ser separada, vinculada a finalidade determinada e passível de revogação nos termos da lei.`,
  },
  {
    titulo: "7. Dados de crianças e adolescentes e regra de idade",
    texto: `A Plataforma adota idade mínima operacional de 16 (dezesseis) anos para acesso. Essa regra é uma condição definida para utilização do serviço e não deve ser interpretada como idade mínima geral estabelecida pela LGPD para todo tratamento de dados pessoais.

Quando a verificação de idade estiver implementada, poderá ser solicitada a data de nascimento para verificar a elegibilidade. O acesso de pessoas abaixo da idade mínima será impedido conforme as regras da Plataforma. Usuários de 16 e 17 anos poderão estar sujeitos a procedimento de autorização verificável de responsável legal, conforme a política de acesso adotada e as circunstâncias do tratamento.

A LGPD determina que o tratamento de dados de crianças e adolescentes observe e faça prevalecer seu melhor interesse. A ANPD esclareceu que o tratamento de dados pessoais de crianças e adolescentes pode utilizar as bases legais previstas nos artigos 7º ou 11 da LGPD, desde que o melhor interesse seja avaliado e prevaleça no caso concreto. Para crianças, devem ser observadas também as exigências específicas do artigo 14, inclusive consentimento específico e em destaque de pelo menos um dos pais ou responsável legal, ressalvadas as hipóteses legais.

A Plataforma e a Organização deverão avaliar o contexto concreto, a necessidade do tratamento, a base legal e as salvaguardas aplicáveis. Se houver procedimento de autorização de responsável, deverão ser coletadas apenas as informações estritamente necessárias para verificar a autorização e registrar sua validade. Não se deve presumir que uma simples caixa de seleção, sem mecanismo adequado de verificação, comprove a identidade ou a autoridade de um responsável.`,
  },
  {
    titulo: "8. Consentimento para comunicações de marketing",
    texto: `O envio de comunicações promocionais, ofertas ou conteúdos de marketing, quando realizado com base no consentimento, dependerá de manifestação específica, opcional, livre e destacada. A opção deverá iniciar desmarcada e não poderá ser condição para criação ou manutenção do acesso às funcionalidades essenciais da Plataforma.

A recusa ou revogação do consentimento para marketing não deverá prejudicar o uso regular do sistema. O titular poderá retirar sua autorização por meio de mecanismo disponibilizado na Plataforma ou pelo canal de privacidade, sem prejuízo da licitude do tratamento realizado antes da revogação.

Mensagens estritamente operacionais, de segurança, autenticação, suporte ou comunicação necessária à prestação do serviço não se confundem automaticamente com marketing. A classificação deverá considerar o conteúdo e a finalidade efetiva da mensagem.`,
  },
  {
    titulo: "9. Compartilhamento e destinatários",
    texto: `Os dados poderão ser acessados por usuários e administradores autorizados da Organização, respeitando perfis, permissões e necessidade de acesso. Também poderão ser tratados por prestadores de serviços que sejam efetivamente utilizados para hospedagem, infraestrutura, banco de dados, armazenamento, envio de e-mail, monitoramento técnico ou suporte.

O compartilhamento deverá ser limitado ao mínimo necessário, protegido por obrigações contratuais e instruções compatíveis com a legislação. A Organização deverá manter conhecimento dos prestadores utilizados em sua instância e avaliar as condições de segurança, confidencialidade e proteção de dados.

Não se declara que exista compartilhamento com uma empresa específica sem confirmação técnica e contratual. Os dados não deverão ser vendidos nem compartilhados para publicidade comportamental de terceiros sem base legal adequada e transparência específica.

O compartilhamento com autoridades públicas poderá ocorrer quando houver obrigação legal, ordem válida ou outra hipótese juridicamente autorizada, limitando-se às informações pertinentes à solicitação.`,
  },
  {
    titulo: "10. Transferência internacional",
    texto: `A utilização de provedores de infraestrutura ou serviços externos poderá envolver armazenamento ou acesso a dados a partir de outros países. A existência, o destino e as condições de eventual transferência internacional deverão ser identificados a partir dos fornecedores efetivamente contratados e da arquitetura da instância.

Quando houver transferência internacional, o controlador deverá verificar e aplicar um mecanismo válido previsto na LGPD e na regulamentação da ANPD, incluindo, quando pertinente, decisão de adequação, cláusulas contratuais ou outra hipótese legal autorizada. Esta Política não afirma que haja ou não transferência internacional sem a verificação dos fornecedores e locais de processamento efetivamente utilizados.`,
  },
  {
    titulo: "11. Retenção, conservação e eliminação",
    texto: `Os dados pessoais serão mantidos pelo período necessário às finalidades informadas, observadas as obrigações legais ou regulatórias, as necessidades de segurança, a execução de contratos e o exercício regular de direitos.

Os prazos podem variar conforme a categoria de informação, a natureza da operação, a Organização responsável e os requisitos legais. A eliminação, anonimização ou bloqueio deverá ser avaliada quando os dados deixarem de ser necessários ou quando houver solicitação válida do titular, ressalvadas as hipóteses legais de conservação.

Não se estabelece nesta Política um prazo fixo universal para todos os registros, documentos, sessões, logs ou cópias de segurança. Os prazos específicos deverão ser definidos e documentados pela Organização e pelos responsáveis técnicos, de acordo com a arquitetura real, contratos, obrigações legais e política de retenção aplicável.

A eliminação de dados em cópias de segurança, registros técnicos ou sistemas de terceiros poderá seguir ciclos técnicos próprios, desde que compatíveis com a legislação e com medidas adequadas para impedir uso indevido durante o período de conservação.`,
  },
  {
    titulo: "12. Cookies, armazenamento local e tecnologias semelhantes",
    texto: `A Plataforma poderá utilizar cookies ou tecnologias equivalentes estritamente necessários para autenticação, segurança, manutenção da sessão e funcionamento solicitado pelo usuário. Esses recursos essenciais não devem ser confundidos com rastreamento publicitário.

O navegador também poderá armazenar localmente preferências de interface ou informações operacionais necessárias a funcionalidades próprias, inclusive recursos de continuidade ou funcionamento offline, quando habilitados. A existência de armazenamento local não significa, por si só, que haja publicidade ou rastreamento entre sites.

Cookies e tecnologias não essenciais, como publicidade comportamental, criação de perfis de marketing ou análises não indispensáveis ao serviço, deverão permanecer bloqueados até que exista escolha válida do usuário, quando o consentimento for a base legal aplicável. A interface de escolha deverá permitir aceitar ou rejeitar categorias não essenciais com clareza, sem indução ou prejuízo indevido ao acesso essencial.

O usuário poderá revisar suas escolhas por mecanismo disponibilizado na Plataforma ou pelas configurações do navegador. A Organização deverá manter inventário atualizado das tecnologias efetivamente utilizadas e revisar integrações adicionadas ao sistema.`,
  },
  {
    titulo: "13. Segurança da informação e confidencialidade",
    texto: `Os agentes de tratamento devem adotar medidas técnicas e administrativas aptas a proteger dados pessoais contra acessos não autorizados e situações acidentais ou ilícitas de destruição, perda, alteração, comunicação ou tratamento inadequado.

As medidas deverão ser proporcionais à natureza dos dados, aos riscos, ao contexto e às tecnologias utilizadas. Podem incluir controles de autenticação, gestão de permissões, proteção de sessões, segregação de acessos, atualização de componentes, cópias de segurança, registros de eventos, gestão de vulnerabilidades, treinamento e compromissos de confidencialidade, conforme efetivamente implementados.

O acesso aos dados deverá observar o princípio da necessidade. Usuários não devem compartilhar credenciais, exportar dados sem autorização ou utilizar informações fora das finalidades permitidas. A Organização deverá revisar periodicamente acessos e revogar permissões que deixarem de ser necessárias.

Nenhuma solução conectada à internet pode garantir risco zero ou segurança absoluta. Por isso, os agentes deverão manter procedimentos de prevenção, detecção, resposta e melhoria contínua, sem divulgar como implementado um controle que ainda não tenha sido tecnicamente verificado.`,
  },
  {
    titulo: "14. Incidentes de segurança",
    texto: `Suspeitas de acesso indevido, exposição, perda, alteração ou destruição de dados pessoais deverão ser comunicadas sem demora ao responsável técnico e à Organização controladora, por canal seguro e apropriado.

O controlador deverá avaliar a natureza do incidente, as categorias de dados e titulares afetados, os possíveis danos, as medidas de contenção e os deveres de comunicação à ANPD e aos titulares. Quando o incidente puder acarretar risco ou dano relevante, deverão ser observados os prazos, critérios e procedimentos estabelecidos pela LGPD e pela regulamentação vigente da ANPD.

A comunicação deverá conter as informações exigidas pela legislação e ser atualizada quando necessário. A existência de um incidente não significa automaticamente que todos os dados foram comprometidos; a avaliação deverá se basear em evidências e ser documentada.`,
  },
  {
    titulo: "15. Direitos dos titulares",
    texto: `Nos termos do artigo 18 da LGPD e demais normas aplicáveis, o titular poderá solicitar, conforme o caso:

• Confirmação da existência de tratamento.
• Acesso aos dados pessoais.
• Correção de dados incompletos, inexatos ou desatualizados.
• Anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a lei.
• Portabilidade, observadas a regulamentação da ANPD e as limitações legais.
• Eliminação dos dados tratados com consentimento, ressalvadas as hipóteses legais de conservação.
• Informação sobre entidades públicas e privadas com as quais houve compartilhamento.
• Informação sobre a possibilidade de não fornecer consentimento e suas consequências, quando aplicável.
• Revogação do consentimento, quando essa for a base legal.
• Revisão de decisões tomadas unicamente com base em tratamento automatizado de dados pessoais, nos termos da lei.

As solicitações poderão exigir confirmação proporcional da identidade e da legitimidade do solicitante, a fim de proteger os dados contra divulgação indevida. A resposta observará os prazos e procedimentos legais. Alguns pedidos podem ser limitados quando houver obrigação legal de conservação, proteção de direitos de terceiros, segredo comercial ou outra hipótese legítima prevista em lei, devendo a justificativa ser informada quando cabível.`,
  },
  {
    titulo: "16. Como exercer seus direitos e contato de privacidade",
    texto: `Para solicitar acesso, correção, informação, eliminação, revogação de consentimento ou esclarecimentos sobre o tratamento, o titular deverá procurar inicialmente a Organização responsável por sua conta ou instância, que deverá identificar o controlador e encaminhar a solicitação ao agente competente.

Foi informado o endereço naoresponda.logisticasbill@gmail.com como contato de suporte, denúncias e privacidade. Antes de sua utilização como canal oficial, é necessário confirmar que a caixa está habilitada para receber mensagens, é monitorada e possui fluxo para registrar, encaminhar e responder solicitações. O nome “naoresponda” não garante que o endereço aceite mensagens recebidas.

A Organização deverá divulgar um canal funcional e identificar o encarregado, quando indicado ou exigido. Não se deve enviar senhas, documentos completos ou dados sensíveis por e-mail comum, salvo quando houver procedimento seguro e necessidade justificada. O canal poderá solicitar informações mínimas para confirmar a identidade do titular e evitar fraude.`,
  },
  {
    titulo: "17. Crianças, adolescentes e exercício de direitos por responsáveis",
    texto: `Quando houver tratamento de dados pessoais de crianças ou adolescentes, o controlador deverá avaliar o melhor interesse no caso concreto, a necessidade, a proporcionalidade, a transparência e as salvaguardas específicas aplicáveis.

Nos casos em que a legislação exigir atuação de pai, mãe ou responsável legal, a solicitação deverá ser feita por meio de procedimento adequado para verificar a legitimidade da representação. A Plataforma deverá evitar a coleta indiscriminada de documentos de identificação e limitar os dados ao estritamente necessário.

O responsável poderá exercer os direitos legalmente cabíveis em nome do titular, observadas a comprovação da representação e a proteção dos direitos e da autonomia progressiva do adolescente, conforme a legislação aplicável.`,
  },
  {
    titulo: "18. Decisões automatizadas e registros operacionais",
    texto: `A Plataforma poderá executar validações técnicas e regras automatizadas para autenticação, permissões, consistência de informações, alertas e funcionamento de módulos. Essas operações deverão ser utilizadas para as finalidades informadas e respeitar os direitos dos titulares.

Quando houver decisão tomada unicamente com base em tratamento automatizado que afete os interesses do titular, deverão ser observados os direitos previstos na LGPD, inclusive o direito de solicitar revisão nos termos legais. A Organização deverá manter meios de esclarecimento sobre os critérios utilizados, respeitados os segredos comercial e industrial.`,
  },
  {
    titulo: "19. Links e serviços de terceiros",
    texto: `A Plataforma poderá apresentar links ou integrar serviços externos. Ao acessar um ambiente de terceiro, o usuário estará sujeito às condições e políticas próprias desse serviço. A presença de um link não significa que o terceiro seja controlado pela Logísticas Bill ou pela Organização.

Antes de habilitar integrações, a Organização deverá avaliar os dados compartilhados, a finalidade, os termos do fornecedor, as permissões solicitadas, a localização do processamento e os mecanismos de proteção aplicáveis.`,
  },
  {
    titulo: "20. Alterações desta Política",
    texto: `Esta Política poderá ser atualizada para refletir mudanças na legislação, nas funcionalidades, nos fornecedores, nas operações de tratamento ou nas medidas de segurança. A versão vigente deverá permanecer disponível para consulta, com indicação da data de atualização.

Quando uma alteração modificar de forma relevante as finalidades, categorias de dados, compartilhamentos ou direitos dos titulares, a Organização deverá avaliar a necessidade de comunicação específica e, quando o tratamento depender de consentimento, obter nova manifestação válida. A simples publicação de uma nova versão não substitui consentimento exigido por lei.`,
  },
  {
    titulo: "21. Reclamações e autoridade de proteção de dados",
    texto: `O titular poderá procurar o controlador pelos canais informados e, quando cabível, apresentar petição ou reclamação à Autoridade Nacional de Proteção de Dados (ANPD), sem prejuízo de outros órgãos e mecanismos de defesa de direitos previstos na legislação.

A Organização deverá cooperar com solicitações legítimas de titulares e autoridades, respeitando os procedimentos legais, a segurança das informações e os direitos de terceiros.`,
  },
  {
    titulo: "22. Legislação aplicável e documentos relacionados",
    texto: `Esta Política é interpretada conforme a legislação brasileira, especialmente a Lei nº 13.709/2018 (LGPD), a Lei nº 12.965/2014 (Marco Civil da Internet), a regulamentação da ANPD e demais normas aplicáveis ao contexto do tratamento.

Para as condições de utilização da Plataforma, consulte também os Termos de Serviço em /termos-de-servico. Em caso de dúvida, procure a Organização responsável por sua instância e utilize o canal de privacidade que ela confirmar como funcional.`,
  },
];

export default function PrivacidadePage() {
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-5 py-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">Política de Privacidade</h1>
        <p className="text-sm text-muted-foreground">Versão 2.0 · 12 de dezembro de 2026</p>
        <p className="text-sm leading-7 text-muted-foreground">
          Este documento descreve as categorias de dados pessoais que podem ser tratadas, as finalidades, bases legais, compartilhamentos, períodos de conservação, direitos dos titulares e canais de contato relacionados à plataforma Logísticas Bill.
        </p>
      </header>


      {secoes.map((secao) => (
        <section key={secao.titulo} className="space-y-2">
          <h2 className="text-lg font-semibold">{secao.titulo}</h2>
          <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{secao.texto}</p>
        </section>
      ))}

      <footer className="space-y-3 border-t pt-5 text-sm">
        <Link href="/termos-de-servico" className="text-indigo-600 underline">
          Consultar Termos de Serviço
        </Link>
        <p className="text-muted-foreground">© 2026 Logísticas Bill — Todos os direitos reservados</p>
      </footer>
    </main>
  );
}