"use client";

import { useState } from "react";
import { politicaSecoes, termosSecoes } from "@/lib/legal-documents";
import Link from "next/link";
import Image from "next/image";
import {
  ShieldCheck,
  House,
  Database,
  LockKeyhole,
  Scale,
  Megaphone,
  CalendarClock,
  UserRound,
  ArrowRight,
  BookOpen,
  FileText,
  ChevronDown,
  ChevronUp,
  X,
} from "lucide-react";

const navigation = [
  { id: "inicio", label: "Início", icon: House },
  { id: "dados", label: "Seus dados", icon: Database },
  { id: "seguranca", label: "Segurança e proteção", icon: LockKeyhole },
  { id: "direitos", label: "Seus direitos", icon: Scale },
  { id: "marketing", label: "Marketing e comunicações", icon: Megaphone },
  { id: "idade", label: "Idade e elegibilidade", icon: UserRound },
  { id: "atualizacoes", label: "Atualizações", icon: CalendarClock },
  { id: "politica", label: "Política de Privacidade", icon: BookOpen, document: true },
  { id: "termos", label: "Termos de Serviço", icon: FileText, document: true },
] as const;

const policyQuestions = [
  "O que é a Política de Privacidade e a quem ela se aplica?",
  "Quem é o controlador dos dados e quais são os agentes de tratamento?",
  "Quais informações pessoais podem ser tratadas?",
  "De onde vêm as informações e como são coletadas?",
  "Por que utilizamos suas informações?",
  "Quais são as bases legais para o tratamento dos dados?",
  "Qual é a regra de idade para utilizar a plataforma?",
  "Como funcionam as comunicações de marketing?",
  "Com quem as informações podem ser compartilhadas?",
  "Como funciona a transferência internacional de dados?",
  "Por quanto tempo os dados são mantidos?",
  "Como funcionam cookies e tecnologias de armazenamento?",
  "Como os dados são protegidos?",
  "Como são tratados os incidentes de segurança?",
  "Quais são os seus direitos sobre os dados pessoais?",
  "Como você pode exercer seus direitos?",
  "Como são tratados os dados de crianças e adolescentes?",
  "Como funcionam as decisões automatizadas e os registros operacionais?",
  "Como funcionam os links e serviços de terceiros?",
  "Como você saberá que a Política foi atualizada?",
  "Como apresentar reclamações à autoridade de proteção de dados?",
  "Qual legislação se aplica à Política de Privacidade?",
];

const termsQuestions = [
  "O que é o Logísticas Bill e a quem estes Termos se aplicam?",
  "Quando os Termos entram em vigor e como ocorre a aceitação?",
  "Quem pode utilizar a plataforma? Existe regra de idade?",
  "Como funcionam o cadastro, as credenciais e a segurança da conta?",
  "Para quais atividades a plataforma pode ser utilizada?",
  "Qual é a responsabilidade pelas informações inseridas?",
  "Quem possui os direitos sobre o sistema e sua identidade visual?",
  "Quem é responsável pelos dados e conteúdos inseridos na plataforma?",
  "A plataforma estará sempre disponível?",
  "Como funcionam as integrações e os serviços externos?",
  "Como funciona a proteção de dados pessoais?",
  "Quais condutas são proibidas?",
  "Em quais situações o acesso pode ser suspenso ou encerrado?",
  "Quais são as responsabilidades dos usuários e da Organização?",
  "Como encaminhar dúvidas, reclamações e comunicações?",
  "Como os Termos podem ser alterados?",
  "Qual legislação se aplica e como são resolvidas controvérsias?",
  "Onde consultar os documentos e informações de contato?",
];

const policyLinks = [
  { title: "Categorias de dados pessoais", href: "/politica-de-privacidade#secao-3" },
  { title: "Origem e coleta dos dados", href: "/politica-de-privacidade#secao-4" },
  { title: "Finalidades do tratamento", href: "/politica-de-privacidade#secao-5" },
  { title: "Bases legais", href: "/politica-de-privacidade#secao-6" },
  { title: "Compartilhamento", href: "/politica-de-privacidade#secao-9" },
  { title: "Retenção e eliminação", href: "/politica-de-privacidade#secao-11" },
];

const securityLinks = [
  { title: "Cookies e armazenamento local", href: "/politica-de-privacidade#secao-12" },
  { title: "Segurança da informação", href: "/politica-de-privacidade#secao-13" },
  { title: "Incidentes de segurança", href: "/politica-de-privacidade#secao-14" },
];

const rightsLinks = [
  { title: "Direitos dos titulares", href: "/politica-de-privacidade#secao-15" },
  { title: "Como exercer seus direitos", href: "/politica-de-privacidade#secao-16" },
  { title: "Reclamações e ANPD", href: "/politica-de-privacidade#secao-21" },
];

const categorySections: Record<
  string,
  { document: "politica" | "termos"; index: number }[]
> = {
  dados: [
    { document: "politica", index: 2 },
    { document: "politica", index: 3 },
    { document: "politica", index: 4 },
    { document: "politica", index: 5 },
    { document: "politica", index: 8 },
    { document: "politica", index: 10 },
  ],
  seguranca: [
    { document: "politica", index: 11 },
    { document: "politica", index: 12 },
    { document: "politica", index: 13 },
  ],
  direitos: [
    { document: "politica", index: 14 },
    { document: "politica", index: 15 },
    { document: "politica", index: 20 },
  ],
  marketing: [
    { document: "politica", index: 7 },
  ],
  idade: [
    { document: "politica", index: 6 },
    { document: "termos", index: 2 },
    { document: "politica", index: 16 },
  ],
  atualizacoes: [
    { document: "politica", index: 19 },
    { document: "termos", index: 15 },
  ],
};

const overviewPanels: Record<
  string,
  {
    title: string;
    description: string;
    sections: { heading: string; body: string }[];
  }
> = {
  inicio: {
    title: "Central de Privacidade e Informações",
    description:
      "Transparência, responsabilidade e orientação sobre a utilização da plataforma Logísticas Bill.",
    sections: [
      {
        heading: "Bem-vindo à Central de Privacidade",
        body:
          "A Central de Privacidade foi criada para reunir, em um único ambiente, informações importantes sobre a utilização do Logísticas Bill, o tratamento de dados pessoais e as condições que orientam o funcionamento da plataforma. Nosso objetivo é oferecer informações claras, organizadas e acessíveis, permitindo que cada usuário compreenda melhor seus direitos, suas responsabilidades e as regras aplicáveis ao ambiente digital.",
      },
      {
        heading: "Conheça o Logísticas Bill",
        body:
          "O Logísticas Bill é uma plataforma voltada à organização e ao gerenciamento de atividades logísticas e operacionais. O sistema reúne recursos destinados a apoiar rotinas administrativas, acompanhar informações relacionadas às operações e facilitar a organização das atividades realizadas pelas organizações que utilizam a solução. Os recursos disponíveis podem variar conforme os módulos habilitados, as configurações adotadas e as permissões atribuídas a cada usuário.",
      },
      {
        heading: "Privacidade e tratamento de informações",
        body:
          "Durante a utilização da plataforma, determinadas informações podem ser tratadas para viabilizar o acesso, a administração das contas, a execução das rotinas operacionais e a manutenção dos serviços. O tratamento deve observar as finalidades aplicáveis, os fundamentos legais pertinentes e os princípios da Lei Geral de Proteção de Dados Pessoais (LGPD). A Política de Privacidade apresenta as categorias de informações que podem ser utilizadas, suas finalidades e as condições relacionadas ao armazenamento, compartilhamento e exercício de direitos.",
      },
      {
        heading: "Segurança e responsabilidade",
        body:
          "A proteção das informações depende de medidas técnicas e organizacionais adequadas, assim como da participação dos próprios usuários. A utilização responsável das credenciais, o cuidado com os dispositivos de acesso e o respeito às permissões individuais são aspectos importantes para preservar a integridade das contas e das informações disponíveis no sistema. As medidas efetivamente aplicáveis são apresentadas nos documentos oficiais e nas práticas adotadas na operação da plataforma.",
      },
      {
        heading: "Seus direitos e suas responsabilidades",
        body:
          "Os titulares de dados pessoais possuem direitos previstos na legislação, incluindo a possibilidade de solicitar confirmação de tratamento, acesso, correção e outras providências legalmente aplicáveis. Ao mesmo tempo, cada usuário deve utilizar a plataforma de acordo com as condições estabelecidas, preservar suas credenciais e respeitar os limites de acesso e as responsabilidades relacionadas às informações inseridas.",
      },
      {
        heading: "Como utilizar esta Central",
        body:
          "O menu lateral organiza os assuntos por categorias para facilitar a consulta. Selecione uma opção para conhecer as explicações correspondentes. Nas áreas da Política de Privacidade e dos Termos de Serviço, também é possível consultar os assuntos específicos dos documentos oficiais. As explicações desta Central têm finalidade informativa e devem ser consideradas em conjunto com o conteúdo integral dos documentos aplicáveis.",
      },
    ],
  },
  dados: {
    title: "Seus dados e informações pessoais",
    description:
      "Entenda quais informações podem ser tratadas durante a utilização da plataforma e quais são as finalidades desse tratamento.",
    sections: [
      {
        heading: "O papel das informações na plataforma",
        body:
          "O funcionamento do Logísticas Bill pode envolver o tratamento de informações pessoais e operacionais necessárias à identificação dos usuários, administração dos acessos e execução das atividades disponibilizadas. A utilização dessas informações deve estar relacionada a finalidades legítimas e determinadas, respeitando os princípios de necessidade, adequação e transparência previstos na LGPD.",
      },
      {
        heading: "Quais informações podem ser utilizadas",
        body:
          "Conforme os módulos utilizados e as configurações da organização, podem existir informações de identificação, contato, vínculo profissional, autenticação, registros operacionais, documentos e comunicações. Isso não significa que todas essas categorias sejam coletadas de todos os usuários. A natureza das informações tratadas depende das funcionalidades efetivamente utilizadas e das atividades realizadas na plataforma.",
      },
      {
        heading: "Origem e utilização das informações",
        body:
          "As informações podem ser fornecidas diretamente pelos usuários, inseridas por pessoas autorizadas da organização ou geradas durante a utilização dos recursos do sistema. Seu uso pode estar relacionado à gestão de contas, organização de equipes, execução de atividades logísticas, registros administrativos, segurança e funcionamento dos serviços.",
      },
      {
        heading: "Finalidades e fundamentos legais",
        body:
          "Cada atividade de tratamento precisa possuir uma finalidade compatível e uma base legal adequada à situação concreta. Dependendo da operação, podem ser aplicáveis fundamentos como execução de contrato, cumprimento de obrigação legal ou regulatória, legítimo interesse ou consentimento, quando pertinente. A simples aceitação dos Termos de Serviço não representa autorização genérica para qualquer tratamento de dados.",
      },
      {
        heading: "Compartilhamento e conservação",
        body:
          "O acesso às informações deve respeitar as permissões atribuídas e as necessidades da operação. Quando houver utilização de prestadores ou serviços externos, o compartilhamento deve observar a finalidade correspondente e as condições legais aplicáveis. A conservação dos dados depende de sua finalidade, das obrigações legais e das necessidades legítimas de manutenção de registros, não existindo necessariamente um prazo único para todas as informações.",
      },
    ],
  },
  seguranca: {
    title: "Segurança e proteção das informações",
    description:
      "Conheça os princípios e cuidados relacionados à proteção das contas, dos dados e dos registros operacionais.",
    sections: [
      {
        heading: "Proteção como responsabilidade contínua",
        body:
          "A segurança da informação é essencial para preservar a confidencialidade, a integridade e a disponibilidade das informações utilizadas no Logísticas Bill. A proteção deve considerar os riscos relacionados ao acesso, armazenamento, transmissão e utilização dos dados, levando em conta a natureza das informações e as características de cada operação.",
      },
      {
        heading: "Contas, credenciais e permissões",
        body:
          "Cada usuário deve utilizar suas próprias credenciais e manter a senha sob sigilo. O compartilhamento de contas pode comprometer a identificação de quem realizou determinada atividade e dificultar a apuração de ocorrências. As permissões de acesso devem ser respeitadas, e informações que não sejam necessárias às atribuições de um usuário não devem ser acessadas ou utilizadas indevidamente.",
      },
      {
        heading: "Cuidados no uso dos dispositivos",
        body:
          "É importante proteger computadores, celulares e demais dispositivos utilizados para acessar a plataforma. Recomenda-se bloquear a tela quando o dispositivo não estiver em uso, evitar o acesso em equipamentos compartilhados sem os devidos cuidados e não fornecer credenciais a terceiros. Esses cuidados ajudam a reduzir riscos de acesso indevido e exposição de informações.",
      },
      {
        heading: "Armazenamento e tecnologias utilizadas",
        body:
          "O funcionamento de aplicações digitais pode envolver tecnologias de armazenamento local, registros técnicos e serviços de infraestrutura. A utilização dessas tecnologias deve estar relacionada ao funcionamento, à segurança ou às finalidades informadas. As informações específicas sobre cookies, armazenamento e tecnologias aplicáveis estão descritas na Política de Privacidade.",
      },
      {
        heading: "Incidentes e limitações",
        body:
          "Nenhum ambiente digital está livre de riscos de forma absoluta. Situações que possam comprometer informações devem ser avaliadas e tratadas conforme a natureza do evento, os procedimentos aplicáveis e as exigências legais. A existência de medidas de proteção não representa garantia de que todo incidente será impossível, mas integra os esforços necessários para reduzir riscos e responder a ocorrências.",
      },
    ],
  },
  direitos: {
    title: "Seus direitos como titular de dados",
    description:
      "Saiba quais direitos a legislação assegura e como encaminhar solicitações relacionadas às suas informações pessoais.",
    sections: [
      {
        heading: "Você tem direitos sobre seus dados",
        body:
          "A Lei Geral de Proteção de Dados Pessoais assegura aos titulares uma série de direitos relacionados às informações pessoais. Esses direitos permitem compreender como os dados são tratados, verificar sua utilização e solicitar providências quando cabíveis. O exercício desses direitos deve observar os requisitos legais e as particularidades de cada situação.",
      },
      {
        heading: "Confirmação e acesso",
        body:
          "O titular pode solicitar a confirmação da existência de tratamento de seus dados pessoais e, quando aplicável, obter acesso às informações relacionadas a esse tratamento. Isso permite compreender quais informações estão envolvidas e conhecer aspectos relevantes de sua utilização, respeitados os limites legais e os direitos de terceiros.",
      },
      {
        heading: "Correção e outras providências",
        body:
          "Quando os dados estiverem incompletos, inexatos ou desatualizados, o titular pode solicitar sua correção. Conforme a situação e os requisitos legais, também podem ser solicitadas medidas como anonimização, bloqueio ou eliminação de dados desnecessários, excessivos ou tratados em desconformidade com a legislação.",
      },
      {
        heading: "Informações sobre compartilhamento e consentimento",
        body:
          "O titular pode solicitar informações sobre entidades públicas e privadas com as quais os dados tenham sido compartilhados, observadas as hipóteses legais. Quando o tratamento estiver fundamentado em consentimento, também poderá solicitar sua revogação, sem que isso invalide necessariamente os tratamentos realizados anteriormente de forma legítima.",
      },
      {
        heading: "Como encaminhar uma solicitação",
        body:
          "As solicitações devem ser encaminhadas pelos canais de contato efetivamente disponibilizados e monitorados pela organização responsável pelo tratamento. Para permitir a análise adequada, o pedido deve indicar claramente o direito que se pretende exercer e as informações necessárias para localizar o tratamento correspondente. A resposta observará os prazos e condições previstos na legislação.",
      },
      {
        heading: "Reclamações e autoridade competente",
        body:
          "Caso existam dúvidas ou insatisfação quanto ao tratamento de dados pessoais, o titular pode buscar esclarecimentos junto ao agente responsável e, quando cabível, apresentar reclamação à Autoridade Nacional de Proteção de Dados (ANPD), observadas as orientações e os procedimentos oficiais aplicáveis.",
      },
    ],
  },
  marketing: {
    title: "Marketing e comunicações",
    description:
      "Diferencie mensagens operacionais, avisos importantes e comunicações de divulgação ou marketing.",
    sections: [
      {
        heading: "Comunicações relacionadas ao funcionamento",
        body:
          "Durante a utilização do Logísticas Bill, podem existir comunicações necessárias à administração da conta, à execução de atividades, à segurança e ao funcionamento dos serviços. Mensagens operacionais e avisos importantes não se confundem automaticamente com publicidade ou marketing, pois podem ser necessários para informar situações relacionadas à utilização da plataforma.",
      },
      {
        heading: "Comunicações de marketing",
        body:
          "Comunicações de marketing possuem finalidade diferente dos avisos operacionais. Quando fundamentadas em consentimento, devem respeitar uma escolha livre, específica e informada do titular. A autorização para receber publicidade não deve ser tratada como condição genérica para utilização dos recursos essenciais da plataforma.",
      },
      {
        heading: "Transparência nas preferências",
        body:
          "As condições relacionadas ao recebimento de comunicações devem ser apresentadas de maneira compreensível. Quando houver uma opção de consentimento para marketing, sua finalidade deve estar clara e não deve ser confundida com a aceitação dos Termos de Serviço ou com a necessidade de receber avisos indispensáveis ao funcionamento da conta.",
      },
      {
        heading: "Respeito às escolhas do usuário",
        body:
          "As escolhas do titular devem ser respeitadas de acordo com a base legal aplicável e com os mecanismos efetivamente disponibilizados. Quando o tratamento depender de consentimento, sua revogação deve ser possível nos termos da legislação, sem prejuízo da licitude dos tratamentos realizados anteriormente.",
      },
    ],
  },
  idade: {
    title: "Idade e elegibilidade para utilização",
    description:
      "Conheça os critérios de idade e as condições aplicáveis ao acesso e à utilização da plataforma.",
    sections: [
      {
        heading: "Idade mínima de utilização",
        body:
          "O Logísticas Bill estabelece a idade mínima operacional de 16 anos para utilização da plataforma. Esse critério deve ser observado durante o cadastro e o uso dos recursos disponibilizados, em conjunto com as condições previstas nos Termos de Serviço e com a legislação aplicável.",
      },
      {
        heading: "Usuários entre 16 e 17 anos",
        body:
          "A utilização por pessoas entre 16 e 17 anos pode estar sujeita a condições adicionais e à autorização verificável de responsável legal, quando aplicável. O tratamento de dados pessoais de adolescentes deve observar as exigências legais e o princípio do melhor interesse, considerando as circunstâncias concretas da utilização.",
      },
      {
        heading: "Informações de idade e elegibilidade",
        body:
          "Informações relacionadas à idade podem ser relevantes para verificar se os critérios de acesso estão sendo respeitados. Seu tratamento deve ser limitado ao que for necessário para essa finalidade e observar as regras de proteção de dados pessoais.",
      },
      {
        heading: "Responsabilidades no acesso",
        body:
          "O usuário deve fornecer informações corretas e respeitar os critérios de elegibilidade. Quando houver necessidade de participação ou autorização de responsável legal, as condições correspondentes deverão ser observadas antes da utilização dos recursos sujeitos a essa exigência.",
      },
    ],
  },
  atualizacoes: {
    title: "Atualizações e transparência",
    description:
      "Entenda como alterações nos documentos e nas condições de utilização podem ocorrer ao longo do tempo.",
    sections: [
      {
        heading: "Por que os documentos são atualizados",
        body:
          "A evolução da plataforma, mudanças operacionais, novas funcionalidades e alterações legislativas podem exigir revisões na Política de Privacidade e nos Termos de Serviço. As atualizações têm a finalidade de manter as informações documentadas coerentes com as condições aplicáveis à utilização do sistema.",
      },
      {
        heading: "O que pode ser alterado",
        body:
          "As revisões podem envolver esclarecimentos sobre categorias de dados, finalidades de tratamento, condições de acesso, responsabilidades, recursos disponibilizados e procedimentos relacionados à utilização da plataforma. A natureza de cada alteração depende do assunto revisado e de sua relevância para os usuários.",
      },
      {
        heading: "Como acompanhar as mudanças",
        body:
          "Os usuários devem consultar periodicamente os documentos oficiais disponibilizados pela plataforma. Quando uma alteração exigir comunicação específica ou providência adicional, deverão ser observadas as condições legais e os procedimentos aplicáveis à respectiva mudança.",
      },
      {
        heading: "Vigência e aplicação",
        body:
          "A data de atualização e as regras de entrada em vigor devem ser consideradas conforme indicado em cada documento. Alterações não devem ser interpretadas como autorização para desrespeitar direitos dos titulares ou afastar obrigações legais aplicáveis.",
      },
    ],
  },
  politica: {
    title: "Política de Privacidade",
    description:
      "Conheça as regras que orientam o tratamento de dados pessoais durante a utilização do Logísticas Bill.",
    sections: [
      {
        heading: "Finalidade da Política de Privacidade",
        body:
          "A Política de Privacidade apresenta informações sobre o tratamento de dados pessoais relacionado à utilização da plataforma. Seu propósito é explicar, de maneira transparente, quais informações podem estar envolvidas, por que são utilizadas, como podem ser obtidas e quais condições se aplicam à sua conservação, proteção e eventual compartilhamento.",
      },
      {
        heading: "Transparência e fundamentos legais",
        body:
          "O tratamento de dados pessoais deve possuir finalidade legítima, específica e compatível com a atividade realizada, além de fundamento legal adequado. A base legal aplicável depende da operação concreta. A aceitação dos Termos de Serviço não equivale a um consentimento irrestrito para todas as atividades de tratamento.",
      },
      {
        heading: "Responsabilidade pelo tratamento",
        body:
          "A definição dos papéis de controlador e operador depende da realidade de cada operação. A organização que utiliza e administra a instância normalmente define as finalidades e os meios essenciais do tratamento operacional. O fornecedor da plataforma poderá atuar como operador ou controlador conforme as atividades que efetivamente realizar e as decisões que tomar.",
      },
      {
        heading: "Direitos dos titulares",
        body:
          "A Política também apresenta os direitos assegurados pela LGPD e as orientações para encaminhar solicitações relacionadas aos dados pessoais. O exercício desses direitos deve respeitar as condições legais, a identificação adequada do solicitante e as particularidades do tratamento realizado.",
      },
      {
        heading: "Leitura do documento oficial",
        body:
          "As explicações desta Central auxiliam na compreensão dos principais assuntos, mas não substituem o documento oficial. Para conhecer todas as disposições, definições, condições e responsabilidades, consulte a versão integral da Política de Privacidade disponibilizada pela plataforma.",
      },
    ],
  },
  termos: {
    title: "Termos de Serviço",
    description:
      "Conheça as condições, regras de utilização e responsabilidades relacionadas ao acesso ao Logísticas Bill.",
    sections: [
      {
        heading: "Finalidade dos Termos de Serviço",
        body:
          "Os Termos de Serviço estabelecem as condições que orientam o acesso e a utilização do Logísticas Bill. O documento apresenta as regras aplicáveis aos usuários e às organizações que utilizam a plataforma, esclarecendo as responsabilidades envolvidas e os limites de utilização dos recursos disponibilizados.",
      },
      {
        heading: "Acesso e utilização da conta",
        body:
          "A utilização da plataforma deve respeitar os critérios de elegibilidade, as condições de cadastro e as regras de segurança das credenciais. Cada usuário deve manter o controle de sua conta, fornecer informações corretas e evitar o compartilhamento indevido de seus meios de autenticação.",
      },
      {
        heading: "Responsabilidades durante a utilização",
        body:
          "Os usuários devem utilizar os recursos de maneira legítima e compatível com suas atribuições. As informações inseridas na plataforma devem ser tratadas com cuidado, e cada organização deve observar suas responsabilidades quanto aos dados e conteúdos que administra, às permissões concedidas e às atividades realizadas por seus usuários.",
      },
      {
        heading: "Disponibilidade e serviços externos",
        body:
          "A plataforma pode depender de infraestrutura, integrações e serviços externos para determinadas funcionalidades. A disponibilidade pode ser afetada por fatores técnicos, manutenção ou situações alheias ao controle direto da aplicação. As condições e limitações correspondentes devem ser interpretadas conforme o documento oficial.",
      },
      {
        heading: "Condutas e medidas aplicáveis",
        body:
          "O uso da plataforma deve respeitar a legislação, os direitos de terceiros e as regras de segurança e utilização. Condutas proibidas ou incompatíveis com essas condições podem resultar em medidas previstas nos Termos de Serviço, incluindo restrições, suspensão ou encerramento de acesso, conforme as circunstâncias e as disposições aplicáveis.",
      },
      {
        heading: "Leitura do documento oficial",
        body:
          "Esta apresentação organiza os principais assuntos para facilitar a compreensão. As regras completas, as condições de vigência, as responsabilidades e as disposições aplicáveis devem ser consultadas diretamente no documento integral dos Termos de Serviço.",
      },
    ],
  },
};
function categorySectionId(documentId: "politica" | "termos", index: number) {
  return `central-${documentId}-${index}`;
}
function DocumentLink({
  title,
  href,
}: {
  title: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3 text-sm transition-colors hover:border-indigo-500/50 hover:bg-accent"
    >
      <span className="font-medium">{title}</span>
      <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1" />
    </Link>
  );
}

function ContentPanel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-8 bg-transparent pt-3 lg:pt-4">
      <header className="space-y-4 border-b border-border pb-7">
        <h2 className="max-w-4xl text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">
          {title}
        </h2>
        {description && (
          <p className="max-w-4xl text-base leading-8 text-muted-foreground">
            {description}
          </p>
        )}
      </header>
      {children}
    </section>
  );
}

export default function CentralDePrivacidadePage() {
  const [activeSection, setActiveSection] = useState("inicio");
  const [expandedDocuments, setExpandedDocuments] = useState<string[]>([]);
  const [selectedLegalSection, setSelectedLegalSection] = useState<{
    document: "politica" | "termos";
    index: number;
  } | null>(null);

  function toggleDocument(id: "politica" | "termos") {
    setActiveSection(id);
    setSelectedLegalSection(null);
    setExpandedDocuments((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  const [expandedCategories, setExpandedCategories] = useState<string[]>([]);

  function toggleCategory(id: string) {
    setActiveSection(id);
    setSelectedLegalSection(null);
    setExpandedCategories((current) =>
      current.includes(id)
        ? current.filter((item) => item !== id)
        : [...current, id]
    );
  }

  function selectCategoryTopic(
    category: string,
    documentId: "politica" | "termos",
    index: number
  ) {
    setActiveSection(category);
    setSelectedLegalSection({ document: documentId, index });
  }
  function selectLegalQuestion(
    document: "politica" | "termos",
    index: number
  ) {
    setActiveSection(document);
    setSelectedLegalSection({ document, index });
  }

  const activeItem = navigation.find((item) => item.id === activeSection);
  const ActiveIcon = activeItem?.icon ?? House;
  const relatedLinks =
    activeSection === "inicio"
      ? [
          { title: "Política de Privacidade", href: "/politica-de-privacidade" },
          { title: "Termos de Serviço", href: "/termos-de-servico" },
        ]
      : activeSection === "dados"
        ? policyLinks
        : activeSection === "seguranca"
          ? securityLinks
          : activeSection === "direitos"
            ? rightsLinks
            : activeSection === "marketing"
              ? [
                  { title: "Regras sobre comunicações de marketing", href: "/politica-de-privacidade#secao-8" },
                  { title: "Política de Privacidade integral", href: "/politica-de-privacidade" },
                ]
              : activeSection === "idade"
                ? [
                    { title: "Idade mínima e elegibilidade", href: "/politica-de-privacidade#secao-7" },
                    { title: "Regras de idade nos Termos de Serviço", href: "/termos-de-servico#secao-3" },
                  ]
                : activeSection === "atualizacoes"
                  ? [
                      { title: "Atualizações da Política de Privacidade", href: "/politica-de-privacidade#secao-20" },
                      { title: "Atualizações dos Termos de Serviço", href: "/termos-de-servico#secao-16" },
                    ]
                  : activeSection === "politica"
                    ? [{ title: "Abrir Política de Privacidade integral", href: "/politica-de-privacidade" }]
                    : activeSection === "termos"
                      ? [{ title: "Abrir Termos de Serviço integral", href: "/termos-de-servico" }]
                      : [];

  return (
    <main className="relative mx-auto min-h-screen w-full max-w-[1440px] px-4 pt-2 sm:px-6 sm:pt-3 lg:px-8 lg:pt-3">

      <Link
        href="/dashboard"
        aria-label="Fechar Central de Privacidade e voltar ao sistema"
        title="Voltar ao sistema"
        className="absolute right-7 top-8 z-[100] inline-flex h-10 w-10 lg:right-4 lg:top-4 items-center justify-center rounded-lg border border-border bg-card text-foreground shadow-md transition-colors hover:bg-accent"
      >
        <X className="h-5 w-5" />
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(260px,300px)_minmax(0,1fr)] items-stretch gap-0 [overflow-anchor:none]">
        <aside className={`block min-w-0 w-full h-fit rounded-xl border border-border bg-card px-3 py-3 lg:rounded-none lg:border-0 lg:bg-transparent lg:min-h-[calc(100vh-2rem)] lg:border-r-0 lg:px-0 lg:py-0`}><div className="min-w-0 lg:fixed lg:left-[max(2rem,calc((100vw-1440px)/2+2rem))] lg:top-4 lg:z-10 lg:flex lg:h-[calc(100vh-2rem)] lg:w-[300px] lg:flex-col lg:px-4 lg:py-0">
          <div className="mb-3 flex items-center gap-3 border-b border-border px-2 pb-4 pt-1">
            <Image
              src="/logo.png"
              alt="Logísticas Bill"
              width={40}
              height={40}
              priority
              className="h-9 w-9 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight text-foreground">
                Logísticas Bill
              </p>
              <p className="text-xs text-muted-foreground">
                Central de Privacidade
              </p>
            </div>
          </div>

          <nav aria-label="Navegação da Central" className="flex max-h-[60vh] min-h-0 min-w-0 flex-col gap-1 overflow-x-hidden overflow-y-auto overscroll-contain [overflow-anchor:none] [scrollbar-gutter:stable] privacy-menu-scroll pr-2 lg:min-h-0 lg:max-h-none lg:flex-1">
            {navigation.map((item) => {
              const Icon = item.icon;
              const selected = activeSection === item.id;
              const isDocument = item.id === "politica" || item.id === "termos";

              if (isDocument) {
                const documentId = item.id as "politica" | "termos";
                const expanded = expandedDocuments.includes(documentId);
                const questions =
                  documentId === "politica" ? policyQuestions : termsQuestions;

                return (
                  <div key={item.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleDocument(documentId)}
                      aria-expanded={expanded}
                      aria-current={selected ? "page" : undefined}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selected
                          ? "bg-indigo-600/10 font-semibold text-indigo-700 dark:text-indigo-300"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1">{item.label}</span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      )}
                    </button>

                    {expanded && (
                      <div className="mt-1 space-y-1 pl-3">
                        {questions.map((question, index) => {
                          const questionSelected =
                            selectedLegalSection?.document === documentId &&
                            selectedLegalSection.index === index;

                          return (
                            <button
                              key={index}
                              type="button"
                              onClick={() => selectLegalQuestion(documentId, index)}
                              className={`flex w-full items-start rounded-md px-3 py-2 text-left text-xs leading-5 transition-colors sm:text-sm ${
                                questionSelected
                                  ? "bg-indigo-600/10 font-semibold text-indigo-700 dark:text-indigo-300"
                                  : "text-muted-foreground hover:bg-accent hover:text-foreground"
                              }`}
                            >
                              {question}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const categoryItems = categorySections[item.id];

              if (categoryItems) {
                const expanded = expandedCategories.includes(item.id);

                return (
                  <div key={item.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleCategory(item.id)}
                      aria-expanded={expanded}
                      aria-current={selected ? "page" : undefined}
                      className={`flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                        selected
                          ? "bg-indigo-600/10 font-semibold text-indigo-700 dark:text-indigo-300"
                          : "text-muted-foreground hover:bg-accent hover:text-foreground"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="min-w-0 flex-1">{item.label}</span>
                      {expanded ? (
                        <ChevronUp className="h-4 w-4 shrink-0" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0" />
                      )}
                    </button>

                    {expanded && (
                      <div className="mt-1 space-y-1 pl-3">
                        {categoryItems.map(({ document: documentId, index }) => {
                          const sections =
                            documentId === "politica" ? politicaSecoes : termosSecoes;
                          const section = sections[index];

                          if (!section) return null;

                          return (
                            <button
                              key={`${documentId}-${index}`}
                              type="button"
                              onClick={() =>
                                selectCategoryTopic(item.id, documentId, index)
                              }
                              className="flex w-full items-start rounded-md px-3 py-2 text-left text-xs leading-5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground sm:text-sm"
                            >
                              {section.titulo}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveSection(item.id);
                    setSelectedLegalSection(null);
                  }}
                  aria-current={selected ? "page" : undefined}
                  className={`flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                    selected
                      ? "bg-indigo-600/10 font-semibold text-indigo-700 dark:text-indigo-300"
                      : "text-muted-foreground hover:bg-accent hover:text-foreground"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}

          </nav>

                </div></aside>
        <div className="min-w-0 self-stretch border-t-0 pt-4 lg:-mt-3 lg:border-l lg:pl-9 lg:pt-4">
          <div className="mb-4 flex items-center gap-2 text-sm text-muted-foreground">
            <ActiveIcon className="h-4 w-4" />
            <span>Central de Privacidade</span>
            <span>/</span>
            <span className="font-medium text-foreground">{activeItem?.label}</span>
          </div>

          <ContentPanel
            title={
              selectedLegalSection
                ? (selectedLegalSection.document === "politica"
                    ? policyQuestions
                    : termsQuestions)[selectedLegalSection.index]
                : overviewPanels[activeSection].title
            }
            description={
              selectedLegalSection
                ? undefined
                : overviewPanels[activeSection].description
            }
          >
            {!selectedLegalSection ? (
              <>
                <div className="max-w-4xl space-y-10">
                  {overviewPanels[activeSection].sections.map((section) => (
                    <article
                      key={section.heading}
                      className="space-y-3"
                    >
                      <h3 className="text-lg font-semibold leading-snug tracking-tight text-foreground sm:text-xl">
                        {section.heading}
                      </h3>

                      <p className="whitespace-pre-line text-[15px] leading-8 text-muted-foreground">
                        {section.body}
                      </p>
                    </article>
                  ))}
                </div>

                {relatedLinks.length > 0 && (
                  <section className="max-w-4xl space-y-4 border-t border-border pt-7">
                    <h3 className="text-lg font-semibold tracking-tight text-foreground">
                      Consulte também
                    </h3>

                    <ul className="space-y-3">
                      {relatedLinks.map((link) => (
                        <li key={link.href}>
                          <Link
                            href={link.href}
                            className="inline-flex items-center gap-2 text-sm font-medium leading-6 text-indigo-600 transition-colors hover:text-indigo-800 hover:underline dark:text-indigo-300 dark:hover:text-indigo-200"
                          >
                            <span>{link.title}</span>
                            <ArrowRight className="h-4 w-4 shrink-0" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            ) : (
              (() => {
                const documentId = selectedLegalSection.document;
                const sections =
                  documentId === "politica" ? politicaSecoes : termosSecoes;
                const section = sections[selectedLegalSection.index];

                if (!section) return null;

                const documentUrl =
                  documentId === "politica"
                    ? "/politica-de-privacidade"
                    : "/termos-de-servico";

                const documentName =
                  documentId === "politica"
                    ? "Política de Privacidade"
                    : "Termos de Serviço";

                return (
                  <article className="max-w-4xl space-y-7">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-300">
                        {documentName}
                      </p>

                      <h3 className="text-xl font-semibold leading-snug tracking-tight text-foreground sm:text-2xl">
                        {section.titulo}
                      </h3>
                    </div>

                    <div className="space-y-5 text-[15px] leading-8 text-muted-foreground">
                      {section.texto
                        .split(/\n{2,}/)
                        .filter((paragraph) => paragraph.trim().length > 0)
                        .map((paragraph, index) => (
                          <p
                            key={index}
                            className="whitespace-pre-line"
                          >
                            {paragraph.trim()}
                          </p>
                        ))}
                    </div>

                    <div className="border-t border-border pt-6">
                      <p className="mb-3 text-sm leading-7 text-muted-foreground">
                        Para consultar todas as disposições, definições e condições aplicáveis, acesse a versão integral do documento oficial.
                      </p>

                      <Link
                        href={documentUrl}
                        className="inline-flex items-center gap-2 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-300"
                      >
                        {`Ler ${documentName} integralmente`}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    </div>
                  </article>
                );
              })()
            )}
          </ContentPanel>
        </div>
      </div>
    </main>
  );
}