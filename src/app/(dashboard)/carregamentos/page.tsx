"use client";

import { createClientId } from "@/lib/client-id";

import { NotaFiscalPdfViewer } from "@/components/NotaFiscalPdfViewer";
import { ConfirmarEntregaModal } from "@/components/entregas/ConfirmarEntregaModal";
import { WazeNavigationModal, requestDeviceCompassPermission } from "@/components/carregamentos/WazeNavigationModal";
import { useScheduledLoadRefresh } from "@/lib/useScheduledLoadRefresh";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ScreenAssembly } from "@/components/layout/ScreenAssembly";
import { RecordListSkeleton } from "@/components/layout/PageSkeletons";
import { uploadPresigned } from "@vercel/blob/client";
import {
  Plus,
  ArrowUp,
  ArrowDown,
  Pencil,
  Trash2,
  PackageCheck,
  Search,
  Loader2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Clock,
  AlertTriangle,
  X,
  FileText,
  MessageCircle,
  MapPin,
  Navigation,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AdminPasswordModal } from "@/components/AdminPasswordModal";
import { formatDate, formatDateTime } from "@/lib/utils";
import { useUserAccess } from "@/components/layout/UserAccessContext";
import { criarPdfUniversalParaCompartilhar } from "@/lib/pdf-share";

type Caminhao = {
  id: string;
  placa: string;
  marca: string | null;
  modelo: string | null;
  capacidadeKg: number | string | null;
  status: string;
};

type Funcionario = {
  id: string;
  nome: string;
  status: string;
};
type ItemForm = {
  key: string;
  id?: string;
  descricaoLivre: string;
  ordemServico: string;
  clienteNome: string;
  clienteTelefone: string;
  clienteCidade: string;
  clienteBairro: string;
  mapaUrl: string;
  mapaUrl2: string;
  quantidade: string;
  peso: string;
  statusItem: "PENDENTE" | "CARREGADO" | "NAO_CARREGADO";
  observacao: string;
  notaFiscalNome: string;
  notaFiscalData: string;
  adicionais: { key: string; descricao: string }[];
  notaFiscalFile?: File;
};

type Carregamento = {
  id: string;
  data: string;
  origem: string | null;
  destino: string | null;
  pesoTotal: number | string;
  status: string;
  observacoes: string | null;
  motoristaId?: string | null;
  ajudanteId?: string | null;
  motorista?: { id: string; nome: string } | null;
  ajudante?: { id: string; nome: string } | null;
  caminhao: { id: string; placa: string; marca?: string | null; modelo?: string | null; capacidadeKg?: number | string | null };
  itens: {
    id: string;
    _indiceParada?: number;
    quantidade: number | string;
    peso: number | string;
      statusItem: string;
      entregue: boolean;
      observacao: string | null;
      descricaoLivre?: string | null;
      ordemServico?: string | null;
      clienteNome?: string | null;
      clienteTelefone?: string | null;
      clienteCidade?: string | null;
      clienteBairro?: string | null;
      mapaUrl?: string | null;
      mapaUrl2?: string | null;
      notaFiscalNome?: string | null;
      notaFiscalData?: string | null;
      adicionais?: { id: string; descricao: string; ordem: number }[];
  }[];
};

const statusLabel: Record<string, string> = {
  EM_ANDAMENTO: "Em andamento",
  FINALIZADO: "Liberado",
  EM_ROTA: "Em rota",
  CANCELADO: "Cancelado",
  NAO_CARREGADO: "Não carregado",
};

const statusVariant: Record<string, "default" | "success" | "warning" | "destructive" | "secondary"> = {
  EM_ANDAMENTO: "default",
  FINALIZADO: "success",
  EM_ROTA: "warning",
  CANCELADO: "destructive",
  NAO_CARREGADO: "warning",
};

const itemStatusLabel: Record<string, string> = {
  PENDENTE: "Pendente",
  CARREGADO: "Carregado",
  NAO_CARREGADO: "Não carregou",
};

function todayISO() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function brazilDateInput(value: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(value));
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function brazilScheduledDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(new Date(value));
}

function brazilScheduledTime(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value));
}

function formatCountdown(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function num(v: number | string | null | undefined) {
  if (v == null) return 0;
  return typeof v === "string" ? parseFloat(v) || 0 : v;
}

export default function CarregamentosPage() {
  const { can, role, funcionarioId } = useUserAccess();
  const podeCriar = can("carregamentos.criar");
  const podeEditar = can("carregamentos.editar");
  const podeExcluir = can("carregamentos.excluir");
  const podeExcluirItem = can("carregamentos.excluirItem");
  const podeAlterarStatus = can("carregamentos.alterarStatus");
  const podeMarcarEntregue = can("carregamentos.marcarEntregue");
  const podeVerCliente = can("carregamentos.detalhesCliente");
  const podeRotaCompleta = can("carregamentos.rotaCompleta");
  const [caminhoes, setCaminhoes] = useState<Caminhao[]>([]);
  const [funcionarios, setFuncionarios] = useState<Funcionario[]>([]);
  const [lista, setLista] = useState<Carregamento[]>([]);
  const [entregaTarget, setEntregaTarget] = useState<{ carregamento: Carregamento; item: Carregamento["itens"][number] } | null>(null);
  const [wazeTarget, setWazeTarget] = useState<{ carregamento: Carregamento; item: Carregamento["itens"][number] } | null>(null);
  const [wazeCustomer, setWazeCustomer] = useState<{ lat: number; lng: number } | null>(null);
  const [wazeCompassEnabled, setWazeCompassEnabled] = useState(false);
  const [wazeRouteId, setWazeRouteId] = useState<string | null>(null);
  const ultimaAtualizacaoGpsRef = useRef(0);
  const [carregamentosPendentes, setCarregamentosPendentes] = useState<Set<string>>(new Set());
  const listaAbortRef = useRef<AbortController | null>(null);
  const listaRequestRef = useRef(0);
  const pendingMutationIds = useRef(new Set<string>());
  const carregamentosEmAtualizacao = useRef(new Set<string>());
  const [loading, setLoading] = useState(true);
  const [agora, setAgora] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, []);

  const [saving, setSaving] = useState(false);
  const [filtroData, setFiltroData] = useState(todayISO());
  const [busca, setBusca] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
const [itemDeleteTarget, setItemDeleteTarget] = useState<{
  carregamentoId: string;
  itemId: string;
} | null>(null);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [notaFiscalPreview, setNotaFiscalPreview] = useState<{ carregamentoId: string; itemId: string; nomeArquivo: string } | null>(null);
  const [previewMsg, setPreviewMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const [sharingNota, setSharingNota] = useState(false);
  const [notaFiscalPdf, setNotaFiscalPdf] = useState<{ blob: Blob; url: string } | null>(null);
  const [loadingNotaFiscal, setLoadingNotaFiscal] = useState(false);
  const [avisoPeso, setAvisoPeso] = useState<{
    pesoCarregado: number;
    capacidadeKg: number;
    placa: string;
  } | null>(null);

  useEffect(() => { if (!notaFiscalPreview) { setNotaFiscalPdf(null); setLoadingNotaFiscal(false); return; } const controller = new AbortController(); let active = true; let objectUrl: string | null = null; setNotaFiscalPdf(null); setLoadingNotaFiscal(true); setPreviewMsg(null); const endpoint = "/api/carregamentos/" + encodeURIComponent(notaFiscalPreview.carregamentoId) + "/nota-fiscal/" + encodeURIComponent(notaFiscalPreview.itemId); fetch(endpoint, { signal: controller.signal }).then(async response => { if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "Sua sessão ou permissão não permite acessar esta nota fiscal." : "Não foi possível obter o PDF da nota fiscal."); return response.blob(); }).then(blob => { if (!active) return; objectUrl = URL.createObjectURL(blob); setNotaFiscalPdf({ blob, url: objectUrl }); }).catch(error => { if (!active || (error instanceof DOMException && error.name === "AbortError")) return; setPreviewMsg({ type: "err", text: error instanceof Error ? error.message : "Erro ao carregar a nota fiscal." }); }).finally(() => { if (active) setLoadingNotaFiscal(false); }); return () => { active = false; controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); }; }, [notaFiscalPreview]);

  useEffect(() => {
    if (!avisoPeso && !notaFiscalPreview) return;

    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function fecharComEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (notaFiscalPreview) {
          setNotaFiscalPreview(null);
          setPreviewMsg(null);
        } else {
          setAvisoPeso(null);
        }
      }
    }

    window.addEventListener("keydown", fecharComEscape);
    return () => {
      window.removeEventListener("keydown", fecharComEscape);
      document.body.style.overflow = overflowAnterior;
    };
  }, [avisoPeso, notaFiscalPreview]);

  // form
  const [editingId, setEditingId] = useState<string | null>(null);
  const [caminhaoId, setCaminhaoId] = useState("");
  const [motoristaId, setMotoristaId] = useState("");
  const [ajudanteId, setAjudanteId] = useState("");
  const [data, setData] = useState(todayISO());
  const [horaProgramada, setHoraProgramada] = useState("08:00");
  const [origem, setOrigem] = useState("");
  const [destino, setDestino] = useState("");
  const [status, setStatus] = useState<"EM_ANDAMENTO" | "FINALIZADO" | "EM_ROTA" | "CANCELADO" | "NAO_CARREGADO">("EM_ANDAMENTO");
  const [observacoes, setObservacoes] = useState("");
  const [itens, setItens] = useState<ItemForm[]>([
    { key: createClientId(), descricaoLivre: "", ordemServico: "", clienteNome: "", clienteTelefone: "", clienteCidade: "", clienteBairro: "", mapaUrl: "", mapaUrl2: "", quantidade: "", peso: "", statusItem: "PENDENTE", observacao: "", notaFiscalNome: "", notaFiscalData: "", adicionais: [] },
  ]);

  const caminhaoSel = useMemo(
    () => caminhoes.find((c) => c.id === caminhaoId),
    [caminhoes, caminhaoId]
  );

  const pesoTotal = useMemo(
    () => itens.reduce((acc, i) => acc + ((parseFloat(i.quantidade) || 0) * (parseFloat(i.peso) || 0)), 0),
    [itens]
  );

  const capacidade = num(caminhaoSel?.capacidadeKg);
  const percentual = capacidade > 0 ? (pesoTotal / capacidade) * 100 : 0;

  const loadBase = useCallback(async () => {
    try {
      const [cRes, fRes] = await Promise.all([
        fetch("/api/caminhoes"),
        fetch("/api/funcionarios"),
      ]);
      if (cRes.ok) setCaminhoes(await cRes.json());
      if (fRes.ok) {
        const dadosFuncionarios: Funcionario[] = await fRes.json();
        setFuncionarios(dadosFuncionarios.filter((f) => f.status === "ATIVO"));
      }
    } catch {
      /* ignore */
    }
  }, []);

  const loadLista = useCallback(async () => {
    listaAbortRef.current?.abort();
    const controller = new AbortController();
    listaAbortRef.current = controller;
    const requestId = ++listaRequestRef.current;
    setLoading(true);
    try {
      const q = filtroData ? `?data=${filtroData}` : "";
      const res = await fetch(`/api/carregamentos${q}`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (res.ok && requestId === listaRequestRef.current) {
        setLista(await res.json());
      }
    } catch {
      if (!controller.signal.aborted) {
        /* Mantém os dados atuais em caso de falha transitória. */
      }
    } finally {
      if (requestId === listaRequestRef.current) setLoading(false);
    }
  }, [filtroData]);
useScheduledLoadRefresh(loadLista, ["carregamentos"], role === "USER" && Boolean(funcionarioId));

  useEffect(() => {
    loadBase();
  }, [loadBase]);

  useEffect(() => {
    loadLista();
  }, [loadLista]);
  useEffect(() => {
    const onDataChanged = (event: Event) => {
      const detail = (event as CustomEvent<{
        modules?: string[];
        mutationIds?: string[];
        hasUntrackedChanges?: boolean;
      }>).detail;

      const modules = detail?.modules ?? [];
      const mutationIds = detail?.mutationIds ?? [];
      const ownIds = mutationIds.filter((id) => pendingMutationIds.current.has(id));

      ownIds.forEach((id) => pendingMutationIds.current.delete(id));

      const onlyOwnChanges =
        ownIds.length > 0 &&
        !detail?.hasUntrackedChanges &&
        mutationIds.every((id) => ownIds.includes(id));

      if (onlyOwnChanges) return;

      if (modules.includes("carregamentos")) void loadLista();
      if (modules.some((module) => ["caminhoes", "funcionarios"].includes(module))) {
        void loadBase();
      }
    };

    window.addEventListener("logistica:data-changed", onDataChanged);
    return () => window.removeEventListener("logistica:data-changed", onDataChanged);
  }, [loadBase, loadLista]);

  function addItem() {
    setItens((prev) => [
      {
        key: createClientId(),
        adicionais: [],
        descricaoLivre: "",
        ordemServico: "",
        clienteNome: "",
        clienteTelefone: "",
        clienteCidade: "",
        clienteBairro: "",
        mapaUrl: "", mapaUrl2: "",
        notaFiscalNome: "",
        notaFiscalData: "",
        quantidade: "",
        peso: "",
        statusItem: "PENDENTE",
        observacao: "",
      },
      ...prev,
    ]);
  }
  function moverItem(key: string, direcao: -1 | 1) {
    setItens((prev) => {
      const indice = prev.findIndex((item) => item.key === key);
      const destino = indice + direcao;
      if (indice < 0 || destino < 0 || destino >= prev.length) return prev;
      const novaLista = [...prev];
      [novaLista[indice], novaLista[destino]] = [novaLista[destino], novaLista[indice]];
      return novaLista;
    });
  }

  function removeItem(key: string) {
    setItens((prev) => (prev.length <= 1 ? prev : prev.filter((i) => i.key !== key)));
  }

  function updateItem(key: string, patch: Partial<ItemForm>) {
    setItens((prev) =>
      prev.map((i) => {
        if (i.key !== key) return i;
        const next = { ...i, ...patch };
        return next;
      })
    );
  }

  function addAdicional(itemKey: string) {
    setItens((prev) =>
      prev.map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              adicionais: [
                ...item.adicionais,
                { key: createClientId(), descricao: "" },
              ],
            }
      )
    );
  }

  function updateAdicional(
    itemKey: string,
    adicionalKey: string,
    descricao: string
  ) {
    setItens((prev) =>
      prev.map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              adicionais: item.adicionais.map((adicional) =>
                adicional.key === adicionalKey
                  ? { ...adicional, descricao }
                  : adicional
              ),
            }
      )
    );
  }

  function removeAdicional(itemKey: string, adicionalKey: string) {
    setItens((prev) =>
      prev.map((item) =>
        item.key !== itemKey
          ? item
          : {
              ...item,
              adicionais: item.adicionais.filter(
                (adicional) => adicional.key !== adicionalKey
              ),
            }
      )
    );
  }

  function handleNotaFiscal(key: string, file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf") {
      setMsg({ type: "err", text: "A nota fiscal deve estar no formato PDF." });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setMsg({ type: "err", text: "O PDF da nota fiscal deve ter no máximo 10 MB." });
      return;
    }
    updateItem(key, { notaFiscalNome: file.name, notaFiscalData: "", notaFiscalFile: file });
  }

    async function removerNotaFiscal(key: string) {
    const item = itens.find((i) => i.key === key);
    if (!item) return;

    if (editingId && item.id && item.notaFiscalNome) {
      try {
        const response = await fetch(
          `/api/carregamentos/${encodeURIComponent(editingId)}/nota-fiscal/${encodeURIComponent(item.id)}`,
          { method: "DELETE" }
        );

        if (!response.ok) {
          const result = await response.json().catch(() => null);
          setMsg({
            type: "err",
            text: result?.error || "Não foi possível remover a nota fiscal.",
          });
          return;
        }
      } catch {
        setMsg({ type: "err", text: "Erro de conexão ao remover a nota fiscal." });
        return;
      }
    }

    updateItem(key, {
      notaFiscalNome: "",
      notaFiscalData: "",
      notaFiscalFile: undefined,
    });

    setMsg({ type: "ok", text: "Nota fiscal removida." });
  }

  async function compartilharNotaFiscal(
    nomeArquivo: string,
    carregamentoId: string,
    itemId: string
  ) {
    setSharingNota(true);
    setPreviewMsg(null);
    try {
      const filename = nomeArquivo || "nota-fiscal.pdf";
      const endpoint = `/api/carregamentos/${encodeURIComponent(carregamentoId)}/nota-fiscal/${encodeURIComponent(itemId)}`;
      const response = await fetch(endpoint, { cache: "no-store" });
      if (!response.ok) throw new Error("Não foi possível obter a nota fiscal para compartilhar.");

      const bytes = await response.arrayBuffer();
      const cabecalho = new TextDecoder().decode(bytes.slice(0, 5));
      if (cabecalho !== "%PDF-") throw new Error("O arquivo recebido não é um PDF válido.");

      // A cópia é achatada em alta resolução, removendo a dependência de
      // fontes no preview do sistema operacional, sem alterar o PDF original.
      const arquivoUniversal = await criarPdfUniversalParaCompartilhar(bytes, filename);
      if (typeof navigator.share === "function" && typeof navigator.canShare === "function" && navigator.canShare({ files: [arquivoUniversal] })) {
        await navigator.share({ files: [arquivoUniversal], title: filename });
        setPreviewMsg({ type: "ok", text: "PDF compartilhado com sucesso!" });
        return;
      }

      const url = URL.createObjectURL(arquivoUniversal);
      const link = document.createElement("a");
      link.href = url;
      link.download = arquivoUniversal.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPreviewMsg({ type: "ok", text: "PDF compatível baixado para compartilhar manualmente." });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setPreviewMsg({ type: "err", text: error instanceof Error ? error.message : "Erro ao compartilhar a nota fiscal." });
    } finally { setSharingNota(false); }
  }

  function startEdit(carreg: Carregamento) {
    if (!podeEditar) {
      setMsg({ type: "err", text: "Você não tem permissão para editar carregamentos." });
      return;
    }
    setEditingId(carreg.id);
    setCaminhaoId(carreg.caminhao.id);
    setMotoristaId(carreg.motoristaId ?? carreg.motorista?.id ?? "");
    setAjudanteId(carreg.ajudanteId ?? carreg.ajudante?.id ?? "");
    setData(brazilDateInput(carreg.data));
    setHoraProgramada(new Date(carreg.data).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }));
    setOrigem(carreg.origem ?? "");
    setDestino(carreg.destino ?? "");
    setStatus(
      carreg.status as "EM_ANDAMENTO" | "FINALIZADO" | "EM_ROTA" | "CANCELADO" | "NAO_CARREGADO"
    );
    setObservacoes(carreg.observacoes ?? "");
    setItens(
      carreg.itens.map((item) => ({
        key: item.id,
        id: item.id,
        descricaoLivre: item.descricaoLivre || "",
        ordemServico: item.ordemServico || "",
        clienteNome: item.clienteNome || "",
        clienteTelefone: item.clienteTelefone || "",
        clienteCidade: item.clienteCidade || "",
        clienteBairro: item.clienteBairro || "",
        mapaUrl: item.mapaUrl || "",
        mapaUrl2: item.mapaUrl2 || "",
        notaFiscalNome: item.notaFiscalNome || "",
        // O PDF não é carregado para o formulário de edição. Ele é baixado
        // somente quando o motorista clica no nome da nota fiscal.
        notaFiscalData: "",
        notaFiscalFile: undefined,
        quantidade: String(num(item.quantidade)),
        peso: String(num(item.peso)),
        statusItem: item.statusItem as ItemForm["statusItem"],
        observacao: item.observacao ?? "",
        adicionais: (item.adicionais ?? []).map((adicional) => ({
          key: createClientId(),
          descricao: adicional.descricao,
        })),
      }))
    );
    setMsg(null);
    document.getElementById("form-carregamento")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  }

  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("editar");
    if (!id) return;
    const carregamentoId = id;

    let cancelado = false;

    async function abrirCarregamento() {
      try {
        const res = await fetch(
          `/api/carregamentos/${encodeURIComponent(carregamentoId)}`
        );

        if (!res.ok) {
          if (!cancelado) {
            setMsg({
              type: "err",
              text: "Não foi possível localizar o carregamento deste alerta.",
            });
          }
          return;
        }

        const carregamento = await res.json() as Carregamento;

        if (cancelado) return;

        startEdit(carregamento);

        const url = new URL(window.location.href);
        url.searchParams.delete("editar");
        window.history.replaceState(
          {},
          "",
          `${url.pathname}${url.search}${url.hash}`
        );
      } catch {
        if (!cancelado) {
          setMsg({
            type: "err",
            text: "Erro ao abrir o carregamento. Tente novamente.",
          });
        }
      }
    }

    abrirCarregamento();

    return () => {
      cancelado = true;
    };
  }, [loadBase]);
  function cancelEdit() {
    setEditingId(null);
    setCaminhaoId("");
    setMotoristaId("");
    setAjudanteId("");
    setData(todayISO());
    setHoraProgramada("08:00");
    setOrigem("");
    setDestino("");
    setStatus("EM_ANDAMENTO");
    setObservacoes("");
    setItens([
      { key: createClientId(), descricaoLivre: "", ordemServico: "", clienteNome: "", clienteTelefone: "", clienteCidade: "", clienteBairro: "", mapaUrl: "", mapaUrl2: "", quantidade: "", peso: "", statusItem: "PENDENTE", observacao: "", notaFiscalNome: "", notaFiscalData: "", adicionais: [] },
    ]);
    setMsg(null);
  }

  async function handleSubmit(e: React.FormEvent) {
  e.preventDefault();
  setMsg(null);

  if (!caminhaoId) {
    setMsg({ type: "err", text: "Selecione o caminhão (placa)." });
    return;
  }

  const validItens = itens.filter(
    (item) => item.descricaoLivre.trim() && parseFloat(item.quantidade) > 0
  );

  if (validItens.length === 0) {
    setMsg({ type: "err", text: "Adicione pelo menos um item com descrição e quantidade." });
    return;
  }

  for (const item of validItens) {
    if (!Number.isFinite(Number(item.peso)) || Number(item.peso) < 0) {
      setMsg({ type: "err", text: "Confira o peso de todos os itens." });
      return;
    }
  }

  const editando = Boolean(editingId);
  const mutationId = createClientId();
  const tempId = editingId ?? `temp-${mutationId}`;

  // Monta o objeto otimista para a UI
  const caminhaoSelLocal = caminhoes.find((c) => c.id === caminhaoId);
  const motoristaSel = funcionarios.find((f) => f.id === motoristaId);
  const ajudanteSel = funcionarios.find((f) => f.id === ajudanteId);

  const dataIso = new Date(`${data}T${horaProgramada || "08:00"}:00`).toISOString();

  const optimisticItens = validItens.map((item, index) => ({
    id: item.id ?? `temp-item-${index}-${mutationId}`,
    quantidade: parseFloat(item.quantidade) || 0,
    peso: parseFloat(item.peso) || 0,
    statusItem: item.statusItem,
    entregue: false,
    observacao: item.observacao || null,
    descricaoLivre: item.descricaoLivre || null,
    ordemServico: item.ordemServico || null,
    clienteNome: item.clienteNome || null,
    clienteTelefone: item.clienteTelefone || null,
    clienteCidade: item.clienteCidade || null,
    clienteBairro: item.clienteBairro || null,
    mapaUrl: item.mapaUrl || null,
    mapaUrl2: item.mapaUrl2 || null,
    notaFiscalNome: item.notaFiscalNome || null,
    notaFiscalData: item.notaFiscalData || null,
    adicionais: item.adicionais
      .filter((a) => a.descricao.trim())
      .map((a, ordem) => ({
        id: `temp-ad-${ordem}`,
        descricao: a.descricao.trim(),
        ordem,
      })),
  }));

  const optimisticCarregamento: Carregamento = {
    id: tempId,
    data: dataIso,
    origem: origem || null,
    destino: destino || null,
    pesoTotal,
    status,
    observacoes: observacoes || null,
    motoristaId: motoristaId || null,
    ajudanteId: ajudanteId || null,
    motorista: motoristaSel ? { id: motoristaSel.id, nome: motoristaSel.nome } : null,
    ajudante: ajudanteSel ? { id: ajudanteSel.id, nome: ajudanteSel.nome } : null,
    caminhao: {
      id: caminhaoId,
      placa: caminhaoSelLocal?.placa ?? "—",
      marca: caminhaoSelLocal?.marca ?? null,
      modelo: caminhaoSelLocal?.modelo ?? null,
      capacidadeKg: caminhaoSelLocal?.capacidadeKg ?? null,
    },
    itens: optimisticItens,
  };

  // 1. Atualiza a UI na hora
  pendingMutationIds.current.add(mutationId);
  if (pendingMutationIds.current.size > 30) {
    const oldest = pendingMutationIds.current.values().next().value;
    if (oldest) pendingMutationIds.current.delete(oldest);
  }

  setLista((prev) => {
    if (editando) {
      return prev.map((c) => (c.id === editingId ? optimisticCarregamento : c));
    }
    return [optimisticCarregamento, ...prev];
  });

  // Fecha o formulário imediatamente
  setEditingId(null);
  setCaminhaoId("");
  setMotoristaId("");
  setAjudanteId("");
  setData(todayISO());
  setHoraProgramada("08:00");
  setOrigem("");
  setDestino("");
  setStatus("EM_ANDAMENTO");
  setObservacoes("");
  setItens([
    {
      key: createClientId(),
      descricaoLivre: "",
      ordemServico: "",
      clienteNome: "",
      clienteTelefone: "",
      clienteCidade: "",
      clienteBairro: "",
      mapaUrl: "",
      mapaUrl2: "",
      quantidade: "",
      peso: "",
      statusItem: "PENDENTE",
      observacao: "",
      notaFiscalNome: "",
      notaFiscalData: "",
      adicionais: [],
    },
  ]);
  setMsg({
    type: "ok",
    text: editando ? "Carregamento atualizado!" : "Carregamento salvo!",
  });

  setSaving(true);

  try {
    const payloadItens = validItens.map((item) => ({
      ...(item.id ? { id: item.id } : {}),
      descricaoLivre: item.descricaoLivre || null,
      ordemServico: item.ordemServico || null,
      clienteNome: item.clienteNome || null,
      clienteTelefone: item.clienteTelefone || null,
      clienteCidade: item.clienteCidade || null,
      clienteBairro: item.clienteBairro || null,
      mapaUrl: item.mapaUrl || null,
      mapaUrl2: item.mapaUrl2 || null,
      ...(item.notaFiscalData
        ? { notaFiscalNome: item.notaFiscalNome || null, notaFiscalData: item.notaFiscalData }
        : {}),
      quantidade: parseFloat(item.quantidade),
      peso: parseFloat(item.peso) || 0,
      statusItem: item.statusItem,
      observacao: item.observacao || null,
      adicionais: item.adicionais
        .filter((adicional) => adicional.descricao.trim())
        .map((adicional, ordem) => ({
          descricao: adicional.descricao.trim(),
          ordem,
        })),
    }));

    const res = await fetch(
      editando ? `/api/carregamentos/${editingId}` : "/api/carregamentos",
      {
        method: editando ? "PATCH" : "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Mutation-Id": mutationId,
        },
        body: JSON.stringify(
          editando
            ? {
                origem: origem || null,
                destino: destino || null,
                ...(podeAlterarStatus ? { status } : {}),
                observacoes: observacoes || null,
                motoristaId: motoristaId || null,
                ajudanteId: ajudanteId || null,
                itens: payloadItens,
              }
            : {
                caminhaoId,
                data,
                horaProgramada,
                origem: origem || null,
                destino: destino || null,
                status,
                observacoes: observacoes || null,
                motoristaId: motoristaId || null,
                ajudanteId: ajudanteId || null,
                itens: payloadItens,
              }
        ),
      }
    );

    const dataRes = await res.json().catch(() => ({}));

    if (!res.ok) {
      // Rollback
      setLista((prev) =>
        editando
          ? prev.map((c) => (c.id === tempId ? { ...c, ...lista.find((x) => x.id === editingId)! } : c))
          : prev.filter((c) => c.id !== tempId)
      );
      setMsg({ type: "err", text: dataRes.error || "Erro ao salvar carregamento." });
      return;
    }

    const carregamentoSalvoId = editingId || dataRes.id;
    if (!carregamentoSalvoId) {
      throw new Error("A API não retornou o identificador da carga.");
    }

    // Substitui o tempId pelo ID real retornado pela API
    setLista((prev) =>
      prev.map((c) =>
        c.id === tempId
          ? {
              ...c,
              id: carregamentoSalvoId,
              ...(dataRes.itens
                ? {
                    itens: dataRes.itens.map((realItem: any, idx: number) => ({
                      ...c.itens[idx],
                      id: realItem.id ?? c.itens[idx].id,
                    })),
                  }
                : {}),
            }
          : c
      )
    );

    // Upload das notas fiscais (mantém o fluxo atual)
    const arquivos = validItens
      .map((item, indice) => ({
        item,
        itemId: item.id || dataRes.itens?.[indice]?.id,
      }))
      .filter(
        (entry): entry is { item: ItemForm; itemId: string } =>
          Boolean(entry.item.notaFiscalFile && entry.itemId)
      );

    for (const { item, itemId } of arquivos) {
      const arquivo = item.notaFiscalFile as File;
      const pathname = `notas-fiscais/${carregamentoSalvoId}/${itemId}/${createClientId()}.pdf`;
      const baseUrl = `/api/carregamentos/${encodeURIComponent(carregamentoSalvoId)}/nota-fiscal/${encodeURIComponent(itemId)}`;

      try {
        await uploadPresigned(pathname, arquivo, {
          access: "private",
          handleUploadUrl: `${baseUrl}/upload`,
          contentType: "application/pdf",
          multipart: false,
        });

        const finalizar = await fetch(`${baseUrl}/finalizar`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            pathname,
            nomeArquivo: arquivo.name,
          }),
        });

        if (!finalizar.ok) {
          const erro = await finalizar.json().catch(() => ({}));
          throw new Error(erro.error || "Não foi possível finalizar o envio.");
        }
      } catch (error) {
        setMsg({
          type: "err",
          text:
            error instanceof Error
              ? `A carga foi salva, mas a nota fiscal não pôde ser anexada: ${error.message}`
              : "A carga foi salva, mas a nota fiscal não pôde ser anexada.",
        });
        // Não faz rollback da carga, só avisa
        return;
      }
    }

    if (dataRes.avisoExcessoPeso && dataRes.excessoPeso) {
      setAvisoPeso(dataRes.excessoPeso);
    }
  } catch {
    // Rollback em caso de erro de rede
    setLista((prev) =>
      editando
        ? prev // em edição é mais seguro só recarregar depois
        : prev.filter((c) => c.id !== tempId)
    );
    setMsg({ type: "err", text: "Erro de conexão ao salvar carregamento." });
    // Em caso de falha grave, força um reload limpo
    void loadLista();
  } finally {
    setSaving(false);
  }
}
  async function toggleItemStatus(carregId: string, itemId: string, novo: "CARREGADO" | "NAO_CARREGADO" | "PENDENTE") {
    const carreg = lista.find((c) => c.id === carregId);
    if (!carreg) {
      alert("Carregamento não encontrado na lista. Atualize a página.");
      return;
    }

    const pendingKey = `${carregId}:item:${itemId}`;
    if (carregamentosEmAtualizacao.current.has(pendingKey)) return;

    carregamentosEmAtualizacao.current.add(pendingKey);
    setCarregamentosPendentes((prev) => new Set(prev).add(pendingKey));


    setLista((prev) =>
      prev.map((c) =>
        c.id !== carregId
          ? c
          : {
              ...c,

              itens: c.itens.map((item) =>
                item.id === itemId ? { ...item, statusItem: novo } : item
              ),
            }
      )
    );

    try {
      const mutationId = createClientId();
      pendingMutationIds.current.add(mutationId);
      if (pendingMutationIds.current.size > 30) {
        const oldest = pendingMutationIds.current.values().next().value;
        if (oldest) pendingMutationIds.current.delete(oldest);
      }
      const res = await fetch(`/api/carregamentos/${carregId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-Mutation-Id": mutationId },
        body: JSON.stringify({
          itemStatus: { itemId, statusItem: novo },
        }),
      });

      const resultado = await res.json().catch(() => ({}));

      if (!res.ok) {
        setLista((prev) =>
          prev.map((c) => c.id === carregId ? carreg : c)
        );
        alert(resultado.error || `Não foi possível atualizar o item (HTTP ${res.status}).`);
        return;
      }

      if (novo === "CARREGADO" && resultado.avisoExcessoPeso) {
        setAvisoPeso(resultado.detalhesExcessoPeso ?? null);
      }
    } catch (erro) {
      console.error("Erro ao alterar status do item:", erro);

      setLista((prev) =>
        prev.map((c) => c.id === carregId ? carreg : c)
      );

      alert("Erro de conexao ao atualizar o item. A alteracao visual foi revertida.");
    } finally {
      carregamentosEmAtualizacao.current.delete(pendingKey);
      setCarregamentosPendentes((prev) => {
        const next = new Set(prev);
        next.delete(pendingKey);
        return next;
      });
    }
  }


async function setCarregStatus(carregId: string, novoStatus: string) {
    const carreg = lista.find((c) => c.id === carregId);
    const pendingKey = `${carregId}:status`;
    if (!carreg || carregamentosEmAtualizacao.current.has(pendingKey)) return;

    carregamentosEmAtualizacao.current.add(pendingKey);
    setCarregamentosPendentes((prev) => new Set(prev).add(pendingKey));

    setLista((prev) =>
      prev.map((c) => c.id === carregId ? { ...c, status: novoStatus } : c)
    );

    try {
      const mutationId = createClientId();
      pendingMutationIds.current.add(mutationId);
      if (pendingMutationIds.current.size > 30) {
        const oldest = pendingMutationIds.current.values().next().value;
        if (oldest) pendingMutationIds.current.delete(oldest);
      }
      const res = await fetch(`/api/carregamentos/${carregId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", "X-Mutation-Id": mutationId },
        body: JSON.stringify({ status: novoStatus }),
      });

      const resultado = await res.json().catch(() => ({}));

      if (!res.ok) {
        setLista((prev) =>
          prev.map((c) => c.id === carregId ? carreg : c)
        );
        alert(resultado.error || `Não foi possível alterar o status (${res.status}).`);
        return;
      }
    } catch (erro) {
      console.error("Erro ao atualizar status do carregamento:", erro);

      setLista((prev) =>
        prev.map((c) => c.id === carregId ? carreg : c)
      );

      alert("Erro de conexao ao atualizar o carregamento. A alteracao visual foi revertida.");
    } finally {
      carregamentosEmAtualizacao.current.delete(pendingKey);
      setCarregamentosPendentes((prev) => {
        const next = new Set(prev);
        next.delete(pendingKey);
        return next;
      });
    }
  }
  async function confirmDelete(password: string) {
  if (!deleteId) return false;

  const snapshot = lista.find((c) => c.id === deleteId);
  const mutationId = createClientId();
  pendingMutationIds.current.add(mutationId);

  // Remove da UI na hora
  setLista((prev) => prev.filter((c) => c.id !== deleteId));

  try {
    const res = await fetch(`/api/carregamentos/${deleteId}`, {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        "X-Mutation-Id": mutationId,
      },
      body: JSON.stringify({ adminPassword: password }),
    });

    if (res.ok) {
      setDeleteId(null);
      return true;
    }

    // Rollback
    if (snapshot) {
      setLista((prev) => [snapshot, ...prev]);
    }
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Não foi possível excluir o carregamento (HTTP ${res.status}).`);
  } catch (error) {
    if (snapshot) {
      setLista((prev) => [snapshot, ...prev]);
    }
    throw error;
  }
}

async function confirmDeleteItem(password: string) {
  if (!itemDeleteTarget) return false;

  const res = await fetch(
    `/api/carregamentos/${itemDeleteTarget.carregamentoId}/itens/${itemDeleteTarget.itemId}`,
    {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adminPassword: password }),
    }
  );

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Não foi possível excluir o item.");
  }

  await loadLista();
  setItemDeleteTarget(null);
  return true;
}

  async function executarAcaoRota(
    target: { carregamento: Carregamento; item: Carregamento["itens"][number] },
    action: "iniciar" | "cancelar",
    position?: { lat: number; lng: number } | null,
  ) {
    const rotasResponse = await fetch(`/api/rotas?monitoramento=true&carregamentoId=${encodeURIComponent(target.carregamento.id)}`, { cache: "no-store" });
    if (!rotasResponse.ok) throw new Error("Não foi possível localizar a rota deste carregamento.");
    const rotas = await rotasResponse.json() as Array<{ id: string; carregamentoId: string }>;
    const rota = rotas.find((item) => item.carregamentoId === target.carregamento.id) ?? rotas[0];
    if (!rota) throw new Error("Este carregamento ainda não possui uma rota operacional.");

    const response = await fetch(`/api/rotas/${encodeURIComponent(rota.id)}/pontos/${encodeURIComponent(target.item.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Não foi possível ${action === "iniciar" ? "iniciar" : "cancelar"} o trajeto.`);

    if (action === "iniciar" && position) {
      try {
        const gpsResponse = await fetch(`/api/rotas/${encodeURIComponent(rota.id)}/localizacao`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(position),
        });
        if (!gpsResponse.ok) {
          setMsg({ type: "err", text: "Trajeto iniciado, mas não foi possível atualizar a posição GPS." });
        }
      } catch {
        setMsg({ type: "err", text: "Trajeto iniciado, mas houve uma falha ao enviar a posição GPS." });
      }
    }

    window.dispatchEvent(new CustomEvent("logistica:data-changed", { detail: { modules: ["rotas", "carregamentos"] } }));
    return rota.id;
  }

  const enviarLocalizacaoWaze = useCallback(async (position: { lat: number; lng: number }) => {
    if (!wazeRouteId) return;

    const agoraGps = Date.now();
    if (agoraGps - ultimaAtualizacaoGpsRef.current < 10000) return;

    ultimaAtualizacaoGpsRef.current = agoraGps;

    try {
      const response = await fetch(`/api/rotas/${encodeURIComponent(wazeRouteId)}/localizacao`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(position),
      });

      if (!response.ok) {
        ultimaAtualizacaoGpsRef.current = 0;
      }
    } catch {
      ultimaAtualizacaoGpsRef.current = 0;
    }
  }, [wazeRouteId]);

  async function iniciarWaze(position: { lat: number; lng: number } | null) {
    if (!wazeTarget) return false;
    try {
      // Marca o ponto como em rota no backend e mantém o modal de navegação (OSM) aberto.
      const rotaId = await executarAcaoRota(wazeTarget, "iniciar", position);
      setWazeRouteId(rotaId);
      ultimaAtualizacaoGpsRef.current = Date.now();
      return true;
    } catch (error) {
      setMsg({ type: "err", text: error instanceof Error ? error.message : "Não foi possível iniciar o trajeto." });
      return false;
    }
  }

  async function abrirWaze(target: { carregamento: Carregamento; item: Carregamento["itens"][number] }) {
    // Solicita a permissão durante o clique original do usuário.
    const compassPermission = requestDeviceCompassPermission();
    try {
      const response = await fetch(
        `/api/rotas?monitoramento=true&carregamentoId=${encodeURIComponent(target.carregamento.id)}`,
        { cache: "no-store" }
      );

      const data = await response.json().catch(() => []);
      if (!response.ok) {
        throw new Error(data.error || "Não foi possível localizar o destino.");
      }

      const rotas = data as Array<{
        carregamentoId: string;
        pontos?: Array<{ id: string; lat: number | null; lng: number | null }>;
      }>;

      const rota = rotas.find((item) => item.carregamentoId === target.carregamento.id);
      const ponto = rota?.pontos?.find((item) => item.id === target.item.id);

      setWazeCustomer(
        ponto?.lat != null && ponto?.lng != null
          ? { lat: ponto.lat, lng: ponto.lng }
          : null
      );
      void compassPermission.then(setWazeCompassEnabled);
      setWazeTarget(target);
    } catch (error) {
      setMsg({
        type: "err",
        text: error instanceof Error ? error.message : "Não foi possível abrir a localização.",
      });
    }
  }

  async function cancelarWaze() {
    if (!wazeTarget) return false;
    try {
      await executarAcaoRota(wazeTarget, "cancelar");
      setWazeRouteId(null);
      ultimaAtualizacaoGpsRef.current = 0;
      return true;
    } catch (error) {
      setMsg({ type: "err", text: error instanceof Error ? error.message : "Não foi possível cancelar o trajeto." });
      return false;
    }
  }

  function textoParada(item: Carregamento["itens"][number]) {
    return [item.clienteBairro, item.clienteCidade].filter(Boolean).join(", ") || item.mapaUrl || "";
  }

  const listaFiltrada = useMemo(() => {
    const normalizar = (valor: unknown) =>
      String(valor ?? "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLocaleLowerCase("pt-BR")
        .trim();

    const termos = normalizar(busca).split(/\s+/).filter(Boolean);

    if (termos.length === 0) return lista;

    const buscaNumerica = busca.replace(/\D/g, "");

    return lista.flatMap((c) => {
      const dadosCarregamento = [
        c.caminhao?.placa,
        c.caminhao?.marca,
        c.caminhao?.modelo,
        c.origem,
        c.destino,
        c.observacoes,
        c.motorista?.nome,
        c.ajudante?.nome,
        c.status,
      ];

      const textoCarregamento = normalizar(dadosCarregamento.join(" "));
      const encontrouCarregamento = termos.every((termo) =>
        textoCarregamento.includes(termo)
      );

      const itensEncontrados = (c.itens ?? []).map((item, indice) => ({ ...item, _indiceParada: indice })).filter((item) => {
        const valores = [
          item.descricaoLivre,
          item.ordemServico,
          item.clienteNome,
          item.clienteTelefone,
          item.clienteCidade,
          item.clienteBairro,
          item.mapaUrl,
          item.mapaUrl2,
          item.notaFiscalNome,
          item.observacao,
          item.quantidade,
          item.peso,
          item.statusItem,
          ...(item.adicionais ?? []).map((adicional) => adicional.descricao),
        ];

        const texto = normalizar(valores.filter(Boolean).join(" "));
        const digitos = valores.filter(Boolean).join(" ").replace(/\D/g, "");

        const encontrouTexto = termos.every((termo) =>
          texto.includes(termo)
        );

        const encontrouTelefone =
          buscaNumerica.length >= 4 && digitos.includes(buscaNumerica);

        return encontrouTexto || encontrouTelefone;
      });

      if (itensEncontrados.length > 0) {
        const pesoFiltrado = itensEncontrados.reduce(
          (total, item) =>
            total + Number(item.quantidade || 0) * Number(item.peso || 0),
          0
        );

        return [{
          ...c,
          itens: itensEncontrados,
          pesoTotal: pesoFiltrado,
        }];
      }

      return encontrouCarregamento ? [c] : [];
    });
  }, [lista, busca]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Carregamentos</h1>
          <p className="text-muted-foreground">
            Monte o que cada caminhão vai carregar.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => { loadLista(); loadBase(); }}>
          <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      <ScreenAssembly className="grid items-start gap-6 lg:grid-cols-5" itemClassNames={["lg:col-span-2", "lg:col-span-3"]}>
        {/* FORMULÁRIO */}
        {(podeCriar || (editingId !== null && podeEditar)) && <Card id="form-carregamento" className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Plus className="h-4 w-4" />
              {editingId ? "Editar carregamento" : "Novo carregamento do dia"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Caminhão (placa) *</Label>
                <select
                  className="flex h-9 w-full rounded-md border border-input bg-background text-foreground dark:bg-zinc-900 dark:text-zinc-100 px-3 py-1 text-sm"
                  value={caminhaoId}
                  disabled={Boolean(editingId)}
                  onChange={(e) => setCaminhaoId(e.target.value)}
                  required
                >
                  <option value="" className="bg-background text-foreground dark:bg-zinc-900 dark:text-zinc-100">Selecione a placa...</option>
                  {caminhoes.map((c) => (
                    <option key={c.id} value={c.id} className="bg-background text-foreground dark:bg-zinc-900 dark:text-zinc-100">
                      {c.placa} {c.marca ? `— ${c.marca} ${c.modelo || ""}` : ""} ({c.status})
                    </option>
                  ))}
                </select>
                {caminhaoSel && capacidade > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Capacidade: {(capacidade / 1000).toFixed(1)} t
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Motorista</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-background text-foreground dark:bg-zinc-900 dark:text-zinc-100 px-3 py-1 text-sm" value={motoristaId} onChange={(e) => setMotoristaId(e.target.value)}>
                    <option value="">Sem motorista</option>
                    {funcionarios.map((f) => (<option key={f.id} value={f.id}>{f.nome}</option>))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Ajudante</Label>
                  <select className="flex h-9 w-full rounded-md border border-input bg-background text-foreground dark:bg-zinc-900 dark:text-zinc-100 px-3 py-1 text-sm" value={ajudanteId} onChange={(e) => setAjudanteId(e.target.value)}>
                    <option value="">Sem ajudante</option>
                    {funcionarios.map((f) => (<option key={f.id} value={f.id}>{f.nome}</option>))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Data *</Label>
                  <Input type="date" value={data} onChange={(e) => setData(e.target.value)} required disabled={Boolean(editingId)} />
                </div>
                <div className="space-y-2">
                  <Label>Horário programado *</Label>
                  <Input type="time" value={horaProgramada} onChange={(e) => setHoraProgramada(e.target.value)} required disabled={Boolean(editingId)} />
                </div>
                <div className="space-y-2">
                  <Label>Status geral</Label>
                  <select
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as typeof status)}
                    disabled={!podeAlterarStatus}
                  >
                    <option value="EM_ANDAMENTO">Em andamento</option>
                    <option value="FINALIZADO">Liberado</option>
                    <option value="EM_ROTA">Em rota</option>
                    <option value="NAO_CARREGADO">Não carregou</option>
                    <option value="CANCELADO">Cancelado</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label>Origem</Label>
                  <Input value={origem} onChange={(e) => setOrigem(e.target.value)} placeholder="Ex: Tubarão SC" />
                </div>
                <div className="space-y-2">
                  <Label>Destino</Label>
                  <Input value={destino} onChange={(e) => setDestino(e.target.value)} placeholder="Ex: Cliente RJ" />
                </div>
              </div>

              {/* Totais */}
              <div className="rounded-lg border bg-primary/5 p-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span>Peso total</span>
                  <span className="font-bold">
                    {pesoTotal.toLocaleString("pt-BR", { maximumFractionDigits: 3 })} kg
                    {pesoTotal >= 1000 ? ` (${(pesoTotal / 1000).toFixed(2)} t)` : ""}
                  </span>
                </div>
                {capacidade > 0 && (
                  <>
                    <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                      <div
                        className={`h-full  ${
                          percentual > 100 ? "bg-red-600" : percentual > 90 ? "bg-amber-500" : "bg-green-500"
                        }`}
                        style={{ width: `${Math.min(percentual, 100)}%` }}
                      />
                    </div>
                    <p className={`text-xs ${percentual > 100 ? "text-destructive font-medium" : "text-muted-foreground"}`}>
                      {percentual.toFixed(1)}% da capacidade
                      {percentual > 100 && " — ACIMA DO LIMITE!"}
                    </p>
                  </>
                )}
              </div>

              {/* ITENS */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label>Itens da carga *</Label>

                  <Button type="button" variant="outline" size="sm" className="dark:bg-[#2D2E2E] dark:hover:bg-[#161717] dark:active:bg-[#161717]" onClick={addItem} disabled={editingId ? !podeEditar : !podeCriar}>
                    <Plus className="mr-1 h-3.5 w-3.5" /> Item
                  </Button>
                </div>

                {[...itens].map((item, idx) => (
                  <div key={item.key} className="rounded-lg border p-3 space-y-2 bg-muted/30">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-muted-foreground">Parada {idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === 0} onClick={() => moverItem(item.key, -1)} title="Mover para cima">
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === itens.length - 1} onClick={() => moverItem(item.key, 1)} title="Mover para baixo">
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        {itens.length > 1 && (
                          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-destructive" onClick={() => removeItem(item.key)}>
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        )}
                      </div>
                    </div>
                    <Input value={item.descricaoLivre} onChange={(e) => updateItem(item.key, { descricaoLivre: e.target.value })} placeholder="Descrição da carga (ex.: 1 Mono 1cx 7m ae)" required />
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="w-full sm:w-auto dark:bg-[#2D2E2E] dark:hover:bg-[#161717] dark:active:bg-[#161717]"
                        onClick={() => addAdicional(item.key)}
                      >
                        <Plus className="mr-1 h-4 w-4" />
                        Adicionar adicional
                      </Button>

                      {item.adicionais.map((adicional, adicionalIdx) => (
                        <div
                          key={adicional.key}
                          className="flex items-center gap-2 rounded-md border border-dashed p-2"
                        >
                          <div className="min-w-0 flex-1 space-y-1">
                            <Label className="text-xs text-muted-foreground">
                              (Adicional) {adicionalIdx + 1}
                            </Label>
                            <Input
                              value={adicional.descricao}
                              onChange={(e) =>
                                updateAdicional(item.key, adicional.key, e.target.value)
                              }
                              placeholder="Descricao do adicional"
                              maxLength={1000}
                            />
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="mt-5 h-8 w-8 shrink-0 text-destructive"
                            onClick={() => removeAdicional(item.key, adicional.key)}
                            title="Remover adicional"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                    {podeVerCliente && <div className="grid grid-cols-2 gap-2">
                      <Input value={item.ordemServico} onChange={(e) => updateItem(item.key, { ordemServico: e.target.value })} placeholder="Nº da ordem de serviço *" required />
                      <Input value={item.clienteNome} onChange={(e) => updateItem(item.key, { clienteNome: e.target.value })} placeholder="Nome do cliente *" required />
                      <Input value={item.clienteTelefone} onChange={(e) => updateItem(item.key, { clienteTelefone: e.target.value })} placeholder="Telefone / WhatsApp *" required />
                      <Input value={item.clienteCidade} onChange={(e) => updateItem(item.key, { clienteCidade: e.target.value })} placeholder="Cidade *" required />
                      <Input value={item.clienteBairro} onChange={(e) => updateItem(item.key, { clienteBairro: e.target.value })} placeholder="Bairro" />
                      <Input type="url" value={item.mapaUrl} onChange={(e) => updateItem(item.key, { mapaUrl: e.target.value })} placeholder="Link do Google Maps - Localização 1" />
                      <Input type="url" value={item.mapaUrl2} onChange={(e) => updateItem(item.key, { mapaUrl2: e.target.value })} placeholder="Link do Google Maps - Localização 2 (opcional)" />
                    </div>}
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <Label className="text-xs">Qtd</Label>
                        <Input
                          type="number"
                          step="0.001"
                          min="0"
                          value={item.quantidade}
                          onChange={(e) => updateItem(item.key, { quantidade: e.target.value })}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Peso (kg)</Label>
                        <Input
                          type="text"
                          inputMode="decimal"
                          value={item.peso === "" ? "" : Number(item.peso).toLocaleString("pt-BR", { maximumFractionDigits: 3 })}
                          onChange={(e) => {
                            const valor = e.target.value.replace(/\./g, "").replace(",", ".");
                            if (valor === "" || /^\d*\.?\d{0,3}$/.test(valor)) {
                              updateItem(item.key, { peso: valor });
                            }
                          }}
                          placeholder="0"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Status</Label>
                        <select
                          className="flex h-9 w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
                          value={item.statusItem}
                          disabled={!podeAlterarStatus}
                          onChange={(e) =>
                            updateItem(item.key, {
                              statusItem: e.target.value as ItemForm["statusItem"],
                            })
                          }
                        >
                          <option value="PENDENTE">Pendente</option>
                          <option value="CARREGADO">Carregou</option>
                          <option value="NAO_CARREGADO">Não carregou</option>
                        </select>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Nota fiscal em PDF (opcional)</Label>
                      <Input
                        key={`${item.key}-${item.notaFiscalNome}`}
                        type="file"
                        accept="application/pdf,.pdf"
                        onChange={(e) => handleNotaFiscal(item.key, e.target.files?.[0])}
                        className="text-xs"
                      />
                      {item.notaFiscalNome && (
                        <div className="flex min-w-0 items-center gap-1">
                          <p className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                            Anexo: {item.notaFiscalNome}
                          </p>
                          <button
                            type="button"
                            onClick={() => void removerNotaFiscal(item.key)}
                            aria-label="Remover nota fiscal"
                            title="Remover nota fiscal"
                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded text-muted-foreground  hover:bg-destructive/10 hover:text-destructive"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Observação do item</Label>
                      <Input
                        value={item.observacao}
                        onChange={(e) => updateItem(item.key, { observacao: e.target.value })}
                        placeholder="Opcional"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-2">
                <Label>Observações</Label>
                <Input value={observacoes} onChange={(e) => setObservacoes(e.target.value)} placeholder="Opcional" />
              </div>

              {msg && (
                <p className={`text-sm ${msg.type === "ok" ? "text-emerald-600" : "text-destructive"}`}>
                  {msg.text}
                </p>
              )}

              <Button type="submit" className="w-full" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                <PackageCheck className="mr-2 h-4 w-4" />
                {editingId ? "Salvar alterações" : "Salvar no banco"}
              </Button>
              {editingId && (
                <Button type="button" variant="outline" className="w-full" onClick={cancelEdit} disabled={saving}>
                  Cancelar edição
                </Button>
              )}
            </form>
          </CardContent>
        </Card>}

        {/* LISTA / PRÉ-VISUALIZAÇÃO */}
        <Card className="lg:col-span-3">
          <CardHeader className="space-y-3">
            <CardTitle className="text-base">Carregamentos do dia</CardTitle>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                type="date"
                value={filtroData}
                onChange={(e) => setFiltroData(e.target.value)}
                className="sm:w-40"
              />
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Buscar cliente, telefone, comanda, placa, motorista ou item..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {loading && lista.length === 0 ? (
              <RecordListSkeleton rows={3} />
            ) : listaFiltrada.length === 0 ? (
              <div className="flex min-h-40 flex-col items-center justify-center gap-2 text-sm text-muted-foreground">
                {busca.trim() ? (
                  "Nenhum resultado encontrado."
                ) : role === "USER" ? ("Não há carga programada para esta data.") : (
                  "Nenhum carregamento nesta data."
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {listaFiltrada.map((c, i) => (
                  <div key={c.id} className="rounded-xl border p-3 space-y-2 sm:p-4"
                  >
                    {role === "USER" && (
                      new Date(c.data).getTime() > agora ||
                      !c.caminhao ||
                      !Array.isArray(c.itens)
                    ) ? (
                      <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 px-3 py-3">
                        <div className="flex items-start gap-2">
                          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                          <div className="text-sm">
                            <p className="font-medium">
                              {new Date(c.data).getTime() > agora ? (
                                <>
                                  A carga será liberada dia, {brazilScheduledDate(c.data)} - <span className="font-mono font-bold tabular-nums text-amber-700 dark:text-amber-400">{formatCountdown(new Date(c.data).getTime() - agora)}</span>.
                                </>
                              ) : (
                                "A carga está sendo liberada. Atualizando informações..."
                              )}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="font-mono font-bold text-lg">{c.caminhao?.placa || "Caminhão não informado"}{c.motorista?.nome && <span className="ml-2 font-sans text-sm font-medium text-muted-foreground">• {c.motorista.nome}</span>}</p>
                        <p className="text-xs text-muted-foreground">
                          {brazilScheduledDate(c.data)} às {brazilScheduledTime(c.data)}
                          {c.origem || c.destino
                            ? ` • ${c.origem || "?"} → ${c.destino || "?"}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant={statusVariant[c.status] || "secondary"}>
                          {statusLabel[c.status] || c.status}
                        </Badge>
                        <span className="text-sm font-semibold">
                          {num(c.pesoTotal).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} kg
                        </span>
                      </div>
                    </div>



                    {!busca.trim() && (
                      <div className="mt-2 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2">
                        <div className="flex items-center justify-between gap-3 text-xs">
                          <span className="font-medium">Progresso de entrega</span>
                          <span className="text-muted-foreground">
                            {c.itens.filter((item) => item.entregue).length}/{c.itens.length} produtos entregues
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                            style={{
                              width: `${c.itens.length ? (c.itens.filter((item) => item.entregue).length / c.itens.length) * 100 : 0}%`,
                            }}
                          />
                        </div>
                      </div>
                    )}
                    <div className="divide-y divide-border/80">
                      {c.itens.map((it, idx) => (
                        <div key={it.id} className="py-3">
                          <div className="grid grid-cols-1 gap-2 rounded-lg border border-border/80 bg-muted/30 px-3 py-3 text-sm sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">

                          <div className="col-span-1 flex w-full items-center justify-between gap-2 sm:col-span-2">
                            <span className="inline-flex rounded-md border border-primary bg-primary px-2 py-1 text-sm font-bold tracking-wider text-primary-foreground">
                              PARADA {String((it._indiceParada ?? idx) + 1).padStart(2, "0")}
                            </span>
                            {it.entregue && (
                              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                                Entrega concluída
                                <CheckCircle2 className="h-5 w-5" />
                              </span>
                            )}
                          </div>
                          <div className="min-w-0">
                            {it.entregue && (
                              <p className="mb-1 text-[10px] font-bold tracking-wider text-emerald-600 dark:text-emerald-400">
                                PRODUTO ENTREGUE
                              </p>
                            )}
                            <p className={it.entregue
                              ? "font-medium text-black dark:text-white line-through opacity-60"
                              : "font-medium text-black dark:text-white"
                            }>{it.descricaoLivre || "Carga"}</p>
                            {it.adicionais?.map((adicional) => (
                              <p
                                key={adicional.id}
                                className={it.entregue ? "mb-2 text-sm line-through opacity-60" : "mb-2 text-sm"}
                              >
                                <span className="font-medium text-black dark:text-white">
                                  {adicional.descricao}
                                </span>{" "}
                                <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                                  (Adicional)
                                </span>
                              </p>
                            ))}

                            {podeVerCliente && <>
                              {it.clienteNome && <p className="text-xs text-muted-foreground">Cliente: {it.clienteNome}</p>}
                              {it.clienteCidade && <p className="text-xs text-muted-foreground">Cidade: {it.clienteCidade}</p>}
                              {it.clienteBairro && <p className="text-xs text-muted-foreground">Bairro: {it.clienteBairro}</p>}
                              {it.ordemServico && <p className="text-xs text-muted-foreground">OS: {it.ordemServico}</p>}
                              {it.observacao?.trim() && <p className="text-xs text-muted-foreground">Observação: {it.observacao}</p>}
                              <div className="text-xs text-muted-foreground leading-tight">
                                <p>Quantidade: {num(it.quantidade).toLocaleString("pt-BR")}</p>
                                <p>Peso unitário: {num(it.peso).toLocaleString("pt-BR")} kg</p>
                                <p className="font-semibold text-foreground">Total da parada: {(num(it.quantidade) * num(it.peso)).toLocaleString("pt-BR")} kg</p>
                              </div>

                              {it.notaFiscalNome && (
                                <button
                                  type="button"
                                  className="mt-2 flex h-10 min-w-0 w-full max-w-sm items-center justify-center gap-2 rounded-lg border border-violet-500/40 bg-violet-500/5 px-2 py-0 text-center text-xs font-medium text-violet-700 hover:bg-violet-500/10 dark:text-violet-300"
                                  onClick={() => {
                                    setPreviewMsg(null);
                                    setNotaFiscalPreview({ carregamentoId: c.id, itemId: it.id, nomeArquivo: it.notaFiscalNome || "nota-fiscal.pdf" });
                                  }}
                                >
                                  <FileText className="h-4 w-4 shrink-0" />
                                  <span className="truncate">Nota fiscal: {it.notaFiscalNome}</span>
                                </button>
                              )}

                              <div className="mt-2 grid w-full max-w-sm grid-cols-2 gap-2">
                                {it.clienteTelefone?.replace(/\D/g, "") && (
                                  <a
                                    className="flex h-10 min-w-0 w-full items-center justify-center gap-2 rounded-lg border border-green-500/40 bg-green-500/5 px-2 py-0 text-xs font-medium text-green-700 hover:bg-green-500/10 dark:text-green-400"
                                    href={`https://wa.me/55${it.clienteTelefone!.replace(/\D/g, "")}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                  >
                                    <MessageCircle className="h-4 w-4 shrink-0" />
                                    WhatsApp
                                  </a>
                                )}

                                {(it.mapaUrl?.trim() || it.mapaUrl2?.trim()) && <button
                                  type="button"
                                  className="col-span-2 flex h-10 min-w-0 w-full items-center justify-center gap-2 rounded-lg border border-blue-500/40 bg-blue-500/5 px-2 py-0 text-xs font-medium text-blue-700 hover:bg-blue-500/10 dark:text-blue-400"
                                  onClick={() => void abrirWaze({ carregamento: c, item: it })}
                                >
                                  <MapPin className="h-4 w-4 shrink-0" />
                                  Localização
                                </button>}

                              </div>
                            </>}
                          </div>

                          {(podeAlterarStatus || podeMarcarEntregue || podeExcluirItem) && <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">

{podeAlterarStatus && <>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className={it.statusItem === "CARREGADO" ? "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-green-600 bg-green-600 text-white hover:bg-green-700 hover:text-white" : "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-green-600/50 text-green-700 hover:bg-green-50 dark:border-green-500/50 dark:text-green-400 dark:hover:bg-green-950"}
                              disabled={carregamentosPendentes.has(`${c.id}:item:${it.id}`)}
                              onClick={() => toggleItemStatus(c.id, it.id, "CARREGADO")}
                              title="Marcar como carregado"
                            >
                              <CheckCircle2 className="mr-1 h-3 w-3" />
                              Carregou
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className={it.statusItem === "NAO_CARREGADO" ? "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-red-600 bg-red-600 text-white hover:bg-red-700 hover:text-white" : "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-red-600/50 text-red-700 hover:bg-red-50 dark:border-red-500/50 dark:text-red-400 dark:hover:bg-red-950"}
                              disabled={carregamentosPendentes.has(`${c.id}:item:${it.id}`)}
                              onClick={() => toggleItemStatus(c.id, it.id, "NAO_CARREGADO")}
                              title="Marcar como não carregou"
                            >
                              <XCircle className="mr-1 h-3 w-3" />
                              Não
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              className={it.statusItem === "PENDENTE" ? "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-amber-600 bg-amber-500 text-white hover:bg-amber-600 hover:text-white" : "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-amber-600/50 text-amber-700 hover:bg-amber-50 dark:border-amber-500/50 dark:text-amber-400 dark:hover:bg-amber-950"}
                              disabled={carregamentosPendentes.has(`${c.id}:item:${it.id}`)}
                              onClick={() => toggleItemStatus(c.id, it.id, "PENDENTE")}
                            >
                              <Clock className="mr-1 h-3 w-3" />
                              Pendente
                            </Button>
                                                        </>}
                            {podeMarcarEntregue && (<Button
  type="button"
  size="sm"
  variant="outline"
  className={it.entregue
    ? "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-emerald-600 bg-emerald-600 text-white"
    : "h-9 w-full justify-center whitespace-nowrap px-2 text-xs border-emerald-600/50 text-emerald-700 hover:bg-emerald-50 dark:border-emerald-500/50 dark:text-emerald-400 dark:hover:bg-emerald-950"}
  disabled={it.entregue || (role === "USER" && new Date(c.data).getTime() > agora)}
  onClick={() => setEntregaTarget({ carregamento: c, item: it })}
  title={it.entregue ? "Entrega concluída" : "Finalizar entrega com fotografia"}
>
  <PackageCheck className="mr-1 h-3.5 w-3.5" />
  {it.entregue ? "Entregue" : "Finalizar entrega"}
</Button>
                            )}
{podeExcluirItem && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="h-9 col-span-2 sm:col-span-4 sm:justify-self-end sm:w-auto text-xs border-red-600/50 text-red-700 hover:bg-red-50 dark:border-red-500/50 dark:text-red-400 dark:hover:bg-red-950"
                                disabled={carregamentosPendentes.has(`${c.id}:item:${it.id}`)}
                                onClick={() => setItemDeleteTarget({
                                  carregamentoId: c.id,
                                  itemId: it.id,
                                })}
                                title="Excluir somente este item"
                              >
                                <Trash2 className="mr-1 h-3.5 w-3.5" />
                                Excluir item
                              </Button>
                            )}
                          </div>}
                        </div>
                      </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap gap-2 pt-1">
                      {podeEditar && <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-xs"
                                                 disabled={(role === "USER" && new Date(c.data).getTime() > agora) || carregamentosPendentes.has(`${c.id}:status`)}
                         onClick={() => startEdit(c)}
                      >
                        <Pencil className="mr-1 h-3.5 w-3.5" />
                        Editar
                      </Button>}
                      {podeAlterarStatus && <>
                      <Button size="sm" variant="outline" className="h-8 text-xs" disabled={(role === "USER" && new Date(c.data).getTime() > agora) || carregamentosPendentes.has(`${c.id}:status`)} onClick={() => setCarregStatus(c.id, "EM_ANDAMENTO")}>
                        Em andamento
                      </Button>
                      <Button size="sm" variant="outline" className="h-8 text-xs" disabled={(role === "USER" && new Date(c.data).getTime() > agora) || carregamentosPendentes.has(`${c.id}:status`)} onClick={() => setCarregStatus(c.id, "FINALIZADO")}>
                        Liberado
                      </Button>
                      <Button size="sm" variant="outline" className="h-8 text-xs" disabled={(role === "USER" && new Date(c.data).getTime() > agora) || carregamentosPendentes.has(`${c.id}:status`)} onClick={() => setCarregStatus(c.id, "EM_ROTA")}>
                        Em rota
                      </Button>
                      </>}
                      {podeExcluir && <Button
                        size="sm"
                        variant="ghost"
                        className="h-8 text-xs text-destructive ml-auto"
                        onClick={() => {
                          setDeleteId(c.id);
                          setDeleteOpen(true);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>}
                    </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </ScreenAssembly>

      {avisoPeso && typeof document !== "undefined" && createPortal((
        <div
          className="fixed inset-0 z-[9999] flex min-h-dvh w-screen items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setAvisoPeso(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-aviso-peso"
            className="my-auto max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border bg-background shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-6">
              <div className="mb-5 flex items-start gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                  <AlertTriangle className="h-6 w-6" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 id="titulo-aviso-peso" className="text-lg font-bold">
                    Atenção: excesso de peso
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    O item foi carregado com sucesso, mas o limite de peso foi ultrapassado.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Fechar aviso"
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                  onClick={() => setAvisoPeso(null)}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="mb-4 rounded-lg border p-3">
                <p className="text-xs text-muted-foreground">Caminhão</p>
                <p className="font-semibold">{avisoPeso.placa}</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
                  <p className="text-xs text-muted-foreground">Peso carregado</p>
                  <p className="mt-1 text-lg font-bold text-amber-700 dark:text-amber-300">
                    {avisoPeso.pesoCarregado.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg
                  </p>
                </div>
                <div className="rounded-xl bg-muted p-3">
                  <p className="text-xs text-muted-foreground">Capacidade máxima</p>
                  <p className="mt-1 text-lg font-bold">
                    {avisoPeso.capacidadeKg.toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-lg border border-amber-500/40 p-3">
                <p className="text-sm text-muted-foreground">Excesso de peso</p>
                <p className="text-xl font-bold text-amber-600">
                  {(avisoPeso.pesoCarregado - avisoPeso.capacidadeKg).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} kg
                </p>
              </div>

              <div className="mt-4 text-sm text-muted-foreground">
                Verifique a carga e a capacidade do caminhão antes de continuar a operação.
              </div>

              <Button
                type="button"
                className="mt-6 w-full bg-amber-600 text-white hover:bg-amber-700"
                onClick={() => setAvisoPeso(null)}
              >
                Entendi, fechar
              </Button>
            </div>
          </div>
        </div>
      ), document.body)}


      {notaFiscalPreview && typeof document !== "undefined" && createPortal((
        <div
          className="fixed inset-0 z-[10000] flex min-h-dvh w-screen flex-col bg-background"
          onClick={() => {
            setNotaFiscalPreview(null);
            setPreviewMsg(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-preview-nota"
            className="flex min-h-0 flex-1 flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="flex shrink-0 items-center gap-3 border-b bg-background p-3 sm:p-4">
              <FileText className="h-5 w-5 shrink-0 text-violet-600" />

              <div className="min-w-0 flex-1">
                <h2
                  id="titulo-preview-nota"
                  className="truncate text-sm font-semibold"
                >
                  {notaFiscalPreview.nomeArquivo}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Pré-visualização da nota fiscal
                </p>
              </div>

              <button
                type="button"
                disabled={sharingNota || loadingNotaFiscal || !notaFiscalPdf}
                aria-busy={sharingNota}
                onClick={() => void compartilharNotaFiscal(notaFiscalPreview.nomeArquivo, notaFiscalPreview.carregamentoId, notaFiscalPreview.itemId)}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-lg bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground disabled:opacity-50"
              >
                <Share2 className="h-4 w-4" />
                {sharingNota ? "Preparando..." : "Compartilhar PDF"}
              </button>

              <button
                type="button"
                aria-label="Fechar pré-visualização"
                onClick={() => {
                  setNotaFiscalPreview(null);
                  setPreviewMsg(null);
                }}
                className="rounded-md p-2 text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            {previewMsg && (
              <p
                className={`shrink-0 px-4 py-2 text-sm ${
                  previewMsg.type === "ok"
                    ? "text-green-700 dark:text-green-400"
                    : "text-red-600 dark:text-red-400"
                }`}
              >
                {previewMsg.text}
              </p>
            )}

            {loadingNotaFiscal && (
              <p className="p-4 text-center text-sm text-muted-foreground">
                Carregando PDF...
              </p>
            )}

            {notaFiscalPdf && (
              <NotaFiscalPdfViewer blob={notaFiscalPdf.blob} />
            )}
          </section>
        </div>
      ), document.body)}

      <WazeNavigationModal
        open={Boolean(wazeTarget)}
        item={wazeTarget?.item ?? null}
        placa={wazeTarget?.carregamento.caminhao.placa ?? "—"}
        motorista={wazeTarget?.carregamento.motorista?.nome ?? "Motorista não informado"}
        customer={wazeCustomer}
        compassEnabled={wazeCompassEnabled}
        onStart={iniciarWaze}
        onLocationChange={enviarLocalizacaoWaze}
        onCancel={cancelarWaze}
        onFinish={() => {
          if (wazeTarget) setEntregaTarget(wazeTarget);
          setWazeTarget(null);
          setWazeCompassEnabled(false);
          setWazeCustomer(null);
          setWazeRouteId(null);
          ultimaAtualizacaoGpsRef.current = 0;
        }}
        onClose={() => {
          setWazeTarget(null);
          setWazeCompassEnabled(false);
          setWazeCustomer(null);
          setWazeRouteId(null);
          ultimaAtualizacaoGpsRef.current = 0;
        }}
      />

      <ConfirmarEntregaModal
  open={Boolean(entregaTarget)}
  item={entregaTarget?.item ?? null}
  carregamento={entregaTarget?.carregamento ?? null}
  onClose={() => setEntregaTarget(null)}
  onSuccess={(itemId) => {
    setLista((prev) => prev.map((c) => ({
      ...c,
      itens: c.itens.map((item) =>
        item.id === itemId ? { ...item, entregue: true } : item
      ),
    })));
  }}
/>
<AdminPasswordModal
        open={deleteOpen}
        onOpenChange={(open) => {
          setDeleteOpen(open);
          if (!open) setDeleteId(null);
        }}
        onConfirm={confirmDelete}
        title="Excluir carregamento"
        description="Digite a senha do administrador para excluir este carregamento."
      />

      <AdminPasswordModal
        open={Boolean(itemDeleteTarget)}
        onOpenChange={(open) => {
          if (!open) setItemDeleteTarget(null);
        }}
        onConfirm={confirmDeleteItem}
        title="Excluir item"
        description="Digite a senha do administrador para excluir somente este item da carga."
      />

    </div>
  );
}
