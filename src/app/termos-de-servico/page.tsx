import Link from "next/link";

const secoes = [
  {
    titulo: "1. Identificação, abrangência e definições",
    texto: `O Logísticas Bill é uma plataforma de software destinada ao apoio de processos administrativos, gerenciais e operacionais de logística. Estes Termos regulam o acesso e a utilização da plataforma por usuários autorizados pela organização que contrata, administra ou disponibiliza a respectiva instância.

Para estes Termos, considera-se: (a) Plataforma: o software Logísticas Bill e seus módulos disponibilizados; (b) Organização: a pessoa física ou jurídica que contrata, administra ou autoriza o uso da instância; (c) Usuário: a pessoa que recebe credenciais e autorização de acesso; (d) Administrador: o usuário autorizado a gerir contas, permissões e configurações; e (e) Dados: informações inseridas, consultadas, geradas ou armazenadas durante a utilização.

A identificação jurídica da entidade responsável pela disponibilização comercial ou institucional da plataforma, quando aplicável, deverá constar do instrumento contratual, proposta comercial ou identificação oficial fornecida à Organização. A identificação da Organização controladora dos dados deverá ser informada aos titulares pelos canais próprios da instância.`,
  },
  {
    titulo: "2. Aceitação e vigência",
    texto: `O acesso depende da leitura e aceitação expressa destes Termos, quando solicitada pela Plataforma. O registro de aceite deverá identificar a versão do documento, a data e hora e a conta à qual a manifestação estiver vinculada, conforme os recursos técnicos efetivamente implementados.

A recusa impede a utilização das funcionalidades que dependam da aceitação. O usuário poderá interromper o uso e solicitar orientações à Organização responsável. A aceitação destes Termos não substitui a Política de Privacidade, não constitui consentimento genérico para qualquer tratamento de dados e não autoriza comunicações promocionais.

Quando houver alteração material, a versão atualizada será disponibilizada para consulta. Se a natureza da alteração exigir nova manifestação, a Plataforma solicitará novo aceite antes da continuidade do uso abrangido pela mudança.`,
  },
  {
    titulo: "3. Elegibilidade e regras de idade",
    texto: `A Plataforma adota, como regra de elegibilidade de acesso, idade mínima de 16 (dezesseis) anos. Essa é uma condição de utilização definida para o serviço, não uma afirmação de que a legislação brasileira estabeleça 16 anos como idade mínima geral para todo tratamento de dados ou serviço digital.

A idade poderá ser verificada mediante informação da data de nascimento, limitada à finalidade de verificar a elegibilidade e aplicar as salvaguardas correspondentes. Usuários com 16 ou 17 anos estarão sujeitos ao procedimento adicional de autorização de responsável legal definido pela Plataforma e pela Organização, quando aplicável. A autorização deverá ser verificável e registrada de forma adequada, sem coleta excessiva de documentos ou informações.

A Plataforma poderá impedir ou suspender o acesso quando a idade mínima não for atendida, houver inconsistência relevante ou não for concluído o procedimento de autorização exigido. A Organização deverá avaliar, em cada contexto, a necessidade e a base legal do tratamento de dados de crianças e adolescentes, sempre observando o melhor interesse e a legislação aplicável.`,
  },
  {
    titulo: "4. Cadastro, credenciais e segurança da conta",
    texto: `O acesso é individual e condicionado à autorização da Organização. O usuário deve fornecer informações corretas e atualizadas quando solicitadas, manter suas credenciais em sigilo, utilizar apenas a própria conta e encerrar a sessão em dispositivos compartilhados.

É proibido compartilhar senhas, emprestar contas, permitir acesso por terceiros não autorizados, tentar contornar controles de autenticação, explorar vulnerabilidades ou utilizar credenciais de outra pessoa. O usuário deverá comunicar prontamente à Organização qualquer suspeita de perda de credenciais, acesso indevido ou comprometimento da conta.

A Organização é responsável por conceder, revisar e revogar permissões de seus usuários. A Plataforma poderá adotar controles técnicos de autenticação, sessão, autorização por perfil e validação de dispositivo, conforme a configuração disponível. Nenhum usuário deve presumir que a existência de uma sessão autenticada autoriza o acesso a todos os módulos ou dados.`,
  },
  {
    titulo: "5. Finalidade e uso permitido",
    texto: `A Plataforma deve ser utilizada exclusivamente para atividades legítimas e autorizadas relacionadas à gestão e operação logística, de acordo com os módulos contratados ou habilitados. Entre os recursos que podem estar disponíveis estão gestão de usuários, funcionários, veículos, rotas, entregas, carregamentos, diárias, faltas, agendamentos, manutenções, relatórios e comunicações operacionais.

O usuário compromete-se a observar a legislação aplicável, as políticas internas da Organização, as instruções administrativas e os limites das permissões concedidas. O uso deve respeitar a finalidade profissional da conta e os direitos de colegas, clientes, motoristas, fornecedores e demais titulares de dados.

É vedado utilizar a Plataforma para fins ilícitos, discriminatórios, fraudulentos, ofensivos ou alheios à autorização recebida; introduzir código malicioso; realizar engenharia reversa ou testes de segurança sem autorização; interferir na disponibilidade do serviço; acessar, copiar, alterar ou eliminar dados sem permissão; ou tentar identificar vulnerabilidades para exploração indevida.`,
  },
  {
    titulo: "6. Dados inseridos e responsabilidade pelas informações",
    texto: `O usuário deverá inserir somente informações necessárias, pertinentes, corretas e compatíveis com as atividades autorizadas. Antes de registrar dados pessoais de terceiros, a Organização deverá assegurar que possui finalidade legítima, base legal adequada, transparência e autorização interna para a operação.

Não devem ser inseridos dados pessoais sensíveis, documentos particulares, informações médicas, dados de crianças ou outras informações de alto risco em campos livres, anexos ou observações, salvo quando houver necessidade legítima, fundamento jurídico, controles adequados e autorização da Organização.

A Organização é responsável por definir as finalidades operacionais, orientar seus colaboradores, revisar permissões, corrigir informações inexatas e estabelecer procedimentos para retenção e descarte. O usuário deve comunicar erros ou registros indevidos assim que identificados. A Plataforma não transforma automaticamente em verdadeira, correta ou legal uma informação inserida por seus usuários.`,
  },
  {
    titulo: "7. Propriedade intelectual e licença de uso",
    texto: `Salvo indicação expressa em contrário, os elementos próprios da Plataforma, incluindo código, arquitetura, identidade visual, marcas, textos, interfaces, documentação e organização dos módulos, são protegidos pela legislação aplicável de propriedade intelectual, inclusive pela Lei nº 9.609/1998 e pela Lei nº 9.610/1998.

Enquanto houver autorização válida, é concedido ao usuário acesso limitado, pessoal, não exclusivo, intransferível e revogável, restrito às finalidades operacionais permitidas. Nenhuma disposição transfere ao usuário a titularidade do software ou de seus elementos.

É proibido copiar, sublicenciar, comercializar, distribuir, modificar, descompilar, realizar engenharia reversa ou explorar componentes próprios da Plataforma fora das hipóteses autorizadas por escrito ou permitidas pela legislação. Componentes de terceiros permanecem sujeitos às respectivas licenças e avisos de direitos autorais, que prevalecem quanto a esses componentes.`,
  },
  {
    titulo: "8. Dados da Organização e conteúdo de terceiros",
    texto: `Os registros operacionais, documentos e demais conteúdos inseridos pela Organização ou por seus usuários permanecem sujeitos aos direitos e responsabilidades de seus respectivos titulares e às relações contratuais aplicáveis. A Organização declara possuir legitimidade para utilizar e registrar tais conteúdos na Plataforma.

A Organização deverá respeitar direitos autorais, marcas, sigilo comercial, confidencialidade e direitos de terceiros. Não deverá carregar conteúdo ilícito, obtido irregularmente ou que viole obrigações de confidencialidade.

A Plataforma poderá processar os conteúdos estritamente para disponibilizar as funcionalidades solicitadas, manter a segurança, prestar suporte autorizado e cumprir obrigações legais ou contratuais, conforme os papéis de cada agente de tratamento e a Política de Privacidade.`,
  },
  {
    titulo: "9. Disponibilidade, manutenção e alterações",
    texto: `São envidados esforços razoáveis para manter a Plataforma funcional e segura, mas não se promete disponibilidade ininterrupta, ausência absoluta de falhas ou compatibilidade permanente com todos os dispositivos, navegadores, redes e sistemas externos.

Podem ocorrer interrupções ou limitações por manutenção, atualização, falha de infraestrutura, indisponibilidade de provedores, problemas de conectividade, eventos de segurança, caso fortuito, força maior ou determinação legal. Sempre que viável, manutenções programadas e alterações relevantes serão comunicadas à Organização.

Os módulos, telas e funcionalidades podem ser corrigidos, aprimorados, substituídos ou descontinuados por razões técnicas, operacionais, comerciais ou legais. Alterações relevantes não afastam direitos obrigatórios previstos na legislação e deverão respeitar as condições contratuais aplicáveis.`,
  },
  {
    titulo: "10. Integrações, serviços externos e conectividade",
    texto: `Algumas funcionalidades podem depender de serviços externos, APIs, mapas, provedores de hospedagem, armazenamento, envio de mensagens ou outros recursos de terceiros. A disponibilidade e as condições desses serviços podem depender de seus próprios fornecedores, contratos e políticas.

Quando houver integração, os dados compartilhados deverão limitar-se ao necessário para a finalidade correspondente e observar a Política de Privacidade, as configurações da Organização e a legislação aplicável. A Organização deverá avaliar os termos dos serviços externos que contratar ou habilitar diretamente.

O usuário é responsável por utilizar dispositivo, navegador e conexão compatíveis, manter o sistema atualizado e observar as orientações de segurança da Organização. Custos de internet, telefonia, equipamentos ou serviços de terceiros não estão incluídos, salvo previsão contratual expressa.`,
  },
  {
    titulo: "11. Privacidade e proteção de dados",
    texto: `O tratamento de dados pessoais relacionado à Plataforma deve observar a Lei nº 13.709/2018 (LGPD), o Marco Civil da Internet e demais normas aplicáveis. A Política de Privacidade apresenta informações sobre categorias de dados, finalidades, bases legais, compartilhamentos, retenção, direitos dos titulares e canais de contato.

A Organização deverá informar aos seus usuários e demais titulares quem determina as finalidades do tratamento e como exercer seus direitos. O fornecedor da Plataforma poderá atuar como operador ou assumir outro papel, conforme as decisões efetivamente tomadas e as operações que realizar. A qualificação jurídica depende da realidade do tratamento, não apenas do nome atribuído em contrato.

O aceite destes Termos não representa autorização irrestrita para coleta ou compartilhamento de dados. Consentimentos específicos, como marketing, devem ser obtidos separadamente, quando essa for a base legal aplicável, e não podem ser presumidos a partir do uso da Plataforma.`,
  },
  {
    titulo: "12. Condutas proibidas e resposta a incidentes",
    texto: `Constituem violações destes Termos: acesso não autorizado; uso de conta alheia; fraude; manipulação indevida de registros; tentativa de obtenção de dados sem permissão; violação de controles de segurança; disseminação de malware; sobrecarga intencional; utilização da Plataforma para violar direitos de terceiros; e descumprimento reiterado das políticas da Organização.

Ao identificar possível incidente, o usuário deverá comunicar imediatamente o administrador da Organização e, quando apropriado, utilizar o canal de contato informado na Política de Privacidade. Não deverá apagar evidências, divulgar informações do incidente publicamente ou realizar investigações técnicas por conta própria que possam ampliar o risco.

A Organização e os responsáveis técnicos deverão avaliar o evento, adotar medidas de contenção, preservar informações necessárias e cumprir os deveres legais de comunicação, quando aplicáveis.`,
  },
  {
    titulo: "13. Suspensão, bloqueio e encerramento",
    texto: `O acesso poderá ser limitado, suspenso ou encerrado quando houver solicitação da Organização, encerramento do vínculo do usuário, violação destes Termos, risco concreto à segurança, suspeita fundamentada de fraude, determinação legal ou necessidade de proteger dados, pessoas ou a integridade da Plataforma.

Sempre que possível e compatível com a segurança, a investigação e as obrigações legais, a medida será comunicada à Organização ou ao usuário, com indicação geral do motivo e dos meios disponíveis para esclarecimento. A suspensão não deverá ser utilizada de forma arbitrária ou discriminatória.

O encerramento de uma conta não implica necessariamente eliminação imediata de todos os registros relacionados. Dados poderão ser conservados pelo período necessário ao cumprimento de obrigações legais, exercício regular de direitos, segurança ou outras hipóteses admitidas pela LGPD, conforme explicado na Política de Privacidade.`,
  },
  {
    titulo: "14. Responsabilidades e limitações",
    texto: `O usuário responde por suas ações, pelo sigilo de suas credenciais e pela observância das permissões recebidas. A Organização responde pelas decisões de uso da Plataforma, pelas instruções dadas aos usuários, pela legitimidade dos dados inseridos, pela gestão de acessos e pelas obrigações que lhe couberem como agente de tratamento.

O fornecedor da Plataforma responde na medida de suas obrigações legais e contratuais e conforme sua atuação efetiva no tratamento e na prestação do serviço. Nenhuma cláusula exclui ou limita responsabilidade que não possa ser afastada por lei, inclusive responsabilidades decorrentes de dolo, culpa ou violação de direitos legalmente protegidos, quando aplicáveis.

Relatórios, indicadores, cálculos e informações gerados pela Plataforma servem como apoio operacional. A Organização deve conferir dados relevantes e manter seus próprios procedimentos de validação, controles internos e decisões. A Plataforma não substitui orientação jurídica, contábil, fiscal, trabalhista, de segurança ou de transporte.`,
  },
  {
    titulo: "15. Suporte, reclamações e comunicações",
    texto: `Dúvidas sobre acesso, funcionalidades e problemas operacionais devem ser encaminhadas inicialmente ao administrador ou responsável indicado pela Organização. Para comunicações gerais, suporte ou denúncias relacionadas à Plataforma, foi informado o endereço naoresponda.logisticasbill@gmail.com.

O endereço acima somente poderá ser considerado canal efetivo de atendimento após confirmação de que está habilitado a receber mensagens, é monitorado e possui procedimento de triagem e resposta. O nome da caixa postal não garante que ela aceite respostas. Até essa confirmação, a Organização deverá disponibilizar canal alternativo funcional.

Solicitações sobre dados pessoais devem seguir o canal de privacidade descrito na Política de Privacidade. Comunicações poderão exigir informações mínimas para identificação do solicitante e proteção contra acesso indevido, sem exigir dados excessivos.`,
  },
  {
    titulo: "16. Alterações, interpretação e disposições gerais",
    texto: `Estes Termos poderão ser atualizados para refletir mudanças legais, técnicas, operacionais ou contratuais. A versão vigente e sua data deverão permanecer disponíveis para consulta. Quando uma alteração afetar de forma relevante as condições de uso ou exigir nova manifestação, será solicitado novo aceite.

Se alguma disposição for considerada inválida ou inexequível, as demais permanecerão em vigor na extensão permitida pela legislação. A ausência de exercício de um direito não representa renúncia. Estes Termos devem ser interpretados em conjunto com os contratos aplicáveis e com a Política de Privacidade.

Em caso de divergência, prevalecerão as normas legais obrigatórias e os direitos indisponíveis do usuário ou titular. Nenhuma disposição pretende afastar a aplicação do Código de Defesa do Consumidor quando a relação concreta estiver sujeita a ele.`,
  },
  {
    titulo: "17. Legislação aplicável e solução de controvérsias",
    texto: `Estes Termos são interpretados de acordo com as leis da República Federativa do Brasil, incluindo, conforme a relação concreta, a LGPD, o Marco Civil da Internet, a legislação de propriedade intelectual, o Código Civil e o Código de Defesa do Consumidor.

As partes buscarão, quando adequado, resolver divergências por comunicação e negociação de boa-fé, sem impedir o acesso aos órgãos administrativos ou ao Poder Judiciário. A competência territorial será definida pelas regras legais aplicáveis, preservados os foros e direitos assegurados ao consumidor quando incidentes.`,
  },
  {
    titulo: "18. Contatos e documentos relacionados",
    texto: `Política de Privacidade: consulte /politica-de-privacidade. Para suporte, denúncias ou dúvidas gerais, o endereço informado é naoresponda.logisticasbill@gmail.com, sujeito à confirmação de recebimento e monitoramento. Para solicitações de privacidade, consulte o canal específico da Política de Privacidade.

A Organização deverá manter acessíveis aos usuários a identificação do controlador, os canais de atendimento e as orientações internas pertinentes. A indicação de um endereço eletrônico nesta página não substitui a obrigação de manter um canal real, seguro e operacional.`,
  },
];

export default function TermosPage() {
  return (
    <main className="mx-auto max-w-4xl space-y-8 px-5 py-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold tracking-tight">Termos de Serviço</h1>
        <p className="text-sm text-muted-foreground">Versão 2.0 · 12 de dezembro de 2026</p>
        <p className="text-sm leading-7 text-muted-foreground">
          Estes Termos estabelecem as condições de acesso e utilização da plataforma Logísticas Bill. Leia o documento integralmente antes de utilizar o serviço.
        </p>
      </header>


      {secoes.map((secao) => (
        <section key={secao.titulo} className="space-y-2">
          <h2 className="text-lg font-semibold">{secao.titulo}</h2>
          <p className="whitespace-pre-line text-sm leading-7 text-muted-foreground">{secao.texto}</p>
        </section>
      ))}

      <footer className="space-y-3 border-t pt-5 text-sm">
        <Link href="/politica-de-privacidade" className="text-indigo-600 underline">
          Consultar Política de Privacidade
        </Link>
        <p className="text-muted-foreground">© 2026 Logísticas Bill — Todos os direitos reservados</p>
      </footer>
    </main>
  );
}