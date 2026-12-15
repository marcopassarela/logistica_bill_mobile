import Link from "next/link";

import { politicaSecoes as secoes } from "@/lib/legal-documents";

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


      {secoes.map((secao, index) => (
        <section id={`secao-${index + 1}`} key={secao.titulo} className="space-y-2">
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