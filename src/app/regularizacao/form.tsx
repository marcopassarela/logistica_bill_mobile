"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function RegularizacaoForm({
  name,
  initialBirthDate,
}: {
  name: string;
  initialBirthDate: string | null;
}) {
  const router = useRouter();
  const [birthDate, setBirthDate] = useState(initialBirthDate ?? "");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [underage, setUnderage] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!birthDate || !termsAccepted || !privacyAcknowledged) {
      setError("Informe sua data de nascimento, aceite os Termos e confirme a ciência da Política de Privacidade.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/regularization", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          birthDate,
          termsAccepted: true,
          privacyAcknowledged: true,
          marketingConsent,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        if (data.code === "UNDERAGE") {
          setUnderage(true);
          setError("O acesso à plataforma é permitido somente para pessoas com 18 anos ou mais.");
        } else {
          setError(data.error || "Não foi possível concluir a regularização.");
        }
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Não foi possível conectar ao servidor. Tente novamente.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10 dark:bg-slate-950">
      <section className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
        <div className="mb-6">
          <div className="mb-5 flex items-center gap-3">
            <img
              src="/logo.png"
              alt="Logísticas Bill"
              className="h-12 w-12 object-contain"
            />
            <span className="text-xl font-bold tracking-tight text-black">
              Logísticas Bill
            </span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Regularização de cadastro
          </h1>
          <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
            Olá, <strong>{name}.</strong> Precisamos confirmar algumas informações antes de liberar seu acesso ao sistema.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label htmlFor="birthDate" className="mb-2 block text-sm font-medium text-slate-800 dark:text-slate-200">
              Data de nascimento
            </label>
            <input
              id="birthDate"
              type="date"
              required
              value={birthDate}
              disabled={!!initialBirthDate}
              onChange={(event) => setBirthDate(event.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-3 text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 disabled:cursor-not-allowed disabled:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:disabled:bg-slate-800"
            />
            {initialBirthDate && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Data já cadastrada e não editável nesta etapa.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                required
                checked={termsAccepted}
                onChange={(event) => setTermsAccepted(event.target.checked)}
                className="mt-1 h-4 w-4 accent-indigo-600"
              />
              <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                Li e aceito os{" "}
                <a
                  href="/termos-de-servico"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 underline dark:text-indigo-400"
                >
                  Termos de Serviço
                </a>
                , versão 2.0.
              </span>
            </label>
          </div>
          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                required
                checked={privacyAcknowledged}
                onChange={(event) => setPrivacyAcknowledged(event.target.checked)}
                className="mt-1 h-4 w-4 accent-indigo-600"
              />
              <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                Declaro que li e estou ciente da{" "}
                <a
                  href="/politica-de-privacidade"
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-indigo-600 underline dark:text-indigo-400"
                >
                  Política de Privacidade
                </a>
                , incluindo as informações sobre o tratamento dos meus dados pessoais.
              </span>
            </label>
          </div>

          <div className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={marketingConsent}
                onChange={(event) => setMarketingConsent(event.target.checked)}
                className="mt-1 h-4 w-4 accent-indigo-600"
              />
              <span className="text-sm leading-6 text-slate-700 dark:text-slate-300">
                Aceito receber comunicações de marketing e novidades da Logísticas Bill. Esta autorização é opcional e pode ser revogada posteriormente.
              </span>
            </label>
          </div>

          {error && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
              {error}
            </div>
          )}

          {underage ? (
            <button
              type="button"
              onClick={() => router.replace("/login")}
              className="w-full rounded-lg bg-slate-800 px-4 py-3 font-semibold text-white hover:bg-slate-700"
            >
              Voltar para o login
            </button>
          ) : (
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Salvando informações..." : "Confirmar e continuar"}
            </button>
          )}
        </form>

        <p className="mt-6 text-center text-xs text-slate-500 dark:text-slate-400">
          O acesso ao sistema exige idade mínima de 18 anos.
        </p>
      </section>
    </main>
  );
}