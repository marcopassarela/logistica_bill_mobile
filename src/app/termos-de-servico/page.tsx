import Link from "next/link";

import { termosSecoes as secoes } from "@/lib/legal-documents";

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


      {secoes.map((secao, index) => (
        <section id={`secao-${index + 1}`} key={secao.titulo} className="space-y-2">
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