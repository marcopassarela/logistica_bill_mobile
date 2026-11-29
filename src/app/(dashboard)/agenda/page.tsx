"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import jsPDF from "jspdf";
import {
  CalendarDays, Plus, RefreshCw, Truck, Users, MapPin,
  ChevronDown, Lock, Unlock, X, Trash2,
  CornerDownRight,
} from "lucide-react";

type Employee = {
  id: string;
  nome: string;
  status: string;
};

type Vehicle = {
  id: string;
  placa: string;
  marca: string | null;
  modelo: string | null;
  status: string;
};

type Extra = {
  id: string;
  description: string;
  observation: string | null;
  status: string;
};

type Entry = {
  id: string;
  clientName: string;
  serviceDescription: string;
  budgetNumber: string | null;
  phone: string | null;
  locationLink: string | null;
  noComanda: boolean;
  comanda: string | null;
  cooperativaNome: string | null;
  pago: boolean;
  observation: string | null;
  slotsConsumed: number;
  status: string;
  extras: Extra[];
};

type ClientForm = {
  clientName: string;
  serviceDescription: string;
  budgetNumber: string;
  phone: string;
  locationLink: string;
  noComanda: boolean;
  comanda: string;
  cooperativaNome: string;
  pago: boolean;
  status: string;
  observation: string;
};

const emptyClientForm: ClientForm = {
  clientName: "",
  serviceDescription: "",
  budgetNumber: "",
  phone: "",
  locationLink: "",
  noComanda: false,
  comanda: "",
  cooperativaNome: "",
  pago: false,
  status: "Normal",
  observation: "",
};

type AgendaRoute = {
  id: string;
  date: string;
  regionCode: string;
  routeLabel: string | null;
  totalSlots: number;
  notes: string | null;
  closed: boolean;
  driver: { id: string; nome: string } | null;
  secondDriver: { id: string; nome: string } | null;
  vehicle: { id: string; placa: string; marca: string | null; modelo: string | null } | null;
  entries: Entry[];
};

type Week = {
  id: string;
  startDate: string;
  label: string | null;
  archived: boolean;
  routes: AgendaRoute[];
};

type PrintField =
  | "position"
  | "clientName"
  | "service"
  | "budget"
  | "phone"
  | "location"
  | "comanda"
  | "cooperativa"
  | "paid"
  | "status"
  | "observation"
  | "extras"
  | "drivers";

const printFieldOptions: { key: PrintField; label: string }[] = [
  { key: "position", label: "Número do cliente" },
  { key: "clientName", label: "Nome do cliente" },
  { key: "service", label: "Serviço / produto" },
  { key: "budget", label: "Número do orçamento" },
  { key: "phone", label: "Telefone" },
  { key: "location", label: "Localização" },
  { key: "comanda", label: "Comanda" },
  { key: "cooperativa", label: "Cooperativa" },
  { key: "paid", label: "Situação do pagamento" },
  { key: "status", label: "Status do cliente" },
  { key: "observation", label: "Observação" },
  { key: "extras", label: "Extras e observações dos extras" },
  { key: "drivers", label: "Motorista e ajudante" },
];

const fieldClass =
  "w-full rounded-lg border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30";
const labelClass = "mb-1.5 block text-sm font-medium";

function dateString(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(value: string, amount: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + amount);
  return dateString(date);
}

function formatDate(value: string, options?: Intl.DateTimeFormatOptions) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR", options);
}

function mondayOf(date: Date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12);
  const day = result.getDay();
  result.setDate(result.getDate() + (day === 0 ? -6 : 1 - day));
  return dateString(result);
}

function errorMessage(data: unknown, fallback: string) {
  if (data && typeof data === "object" && "error" in data) {
    return String(data.error);
  }
  return fallback;
}

export default function AgendaPage() {
  const [weeks, setWeeks] = useState<Week[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedWeekId, setSelectedWeekId] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [showWeekForm, setShowWeekForm] = useState(false);
  const [showRouteForm, setShowRouteForm] = useState(false);
  const [editingRoute, setEditingRoute] = useState<AgendaRoute | null>(null);
  const [routeDate, setRouteDate] = useState("");

  const [weekStart, setWeekStart] = useState(mondayOf(new Date()));
  const [weekLabel, setWeekLabel] = useState("");

  const [regionCode, setRegionCode] = useState("");
  const [vehicleId, setVehicleId] = useState("");
  const [driverId, setDriverId] = useState("");
  const [secondDriverId, setSecondDriverId] = useState("");
  const [totalSlots, setTotalSlots] = useState("6");
  const [routeNotes, setRouteNotes] = useState("");

  const [clientForm, setClientForm] = useState<ClientForm>(emptyClientForm);
  const [clientRouteId, setClientRouteId] = useState("");
  const [editingEntry, setEditingEntry] = useState<Entry | null>(null);
  const [showClientForm, setShowClientForm] = useState(false);
  const [savingClient, setSavingClient] = useState(false);

  const [transferEntryId, setTransferEntryId] = useState("");
  const [transferRouteId, setTransferRouteId] = useState("");
  const [savingTransfer, setSavingTransfer] = useState(false);

  const [transferWholeRouteId, setTransferWholeRouteId] = useState("");
  const [transferWholeRouteWeekId, setTransferWholeRouteWeekId] = useState("");
  const [transferWholeRouteDate, setTransferWholeRouteDate] = useState("");
  const [savingRouteMove, setSavingRouteMove] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printDate, setPrintDate] = useState("all");
  const [printFields, setPrintFields] = useState<Record<PrintField, boolean>>({
    position: true,
    clientName: true,
    service: true,
    budget: true,
    phone: true,
    location: true,
    comanda: true,
    cooperativa: true,
    paid: true,
    status: true,
    observation: true,
    extras: true,
    drivers: true,
  });
const [extraEntryId, setExtraEntryId] = useState("");
  const [extraDescription, setExtraDescription] = useState("");
  const [extraObservation, setExtraObservation] = useState("");
  const [extraStatus, setExtraStatus] = useState("Normal");
  const [savingExtra, setSavingExtra] = useState(false);

  const [showEditWeek, setShowEditWeek] = useState(false);
  const [editWeekLabel, setEditWeekLabel] = useState("");
  const [showDeleteWeek, setShowDeleteWeek] = useState(false);
  const [deleteWeekPassword, setDeleteWeekPassword] = useState("");
  const [savingWeekAction, setSavingWeekAction] = useState(false);

const load = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const archivedQuery = showArchived ? "all" : "false";
      const [weeksRes, employeesRes, vehiclesRes] = await Promise.all([
        fetch(`/api/agenda/weeks?archived=${archivedQuery}`, { cache: "no-store" }),
        fetch("/api/funcionarios", { cache: "no-store" }),
        fetch("/api/caminhoes", { cache: "no-store" }),
      ]);

      const [weeksData, employeesData, vehiclesData] = await Promise.all([
        weeksRes.json(),
        employeesRes.json(),
        vehiclesRes.json(),
      ]);

      if (!weeksRes.ok) throw new Error(errorMessage(weeksData, "Erro ao carregar semanas."));
      if (!employeesRes.ok) throw new Error(errorMessage(employeesData, "Erro ao carregar funcionários."));
      if (!vehiclesRes.ok) throw new Error(errorMessage(vehiclesData, "Erro ao carregar caminhões."));

      const loadedWeeks = Array.isArray(weeksData) ? weeksData : [];
      setWeeks(loadedWeeks);
      setEmployees(Array.isArray(employeesData)
        ? employeesData.filter((item: Employee) => item.status === "ATIVO")
        : []);
      setVehicles(Array.isArray(vehiclesData)
        ? vehiclesData.filter((item: Vehicle) => item.status !== "MANUTENCAO")
        : []);

      setSelectedWeekId((current) => {
        if (loadedWeeks.some((week: Week) => week.id === current)) return current;
        const currentWeek = mondayOf(new Date());
        const matching = loadedWeeks.find((week: Week) => week.startDate === currentWeek && !week.archived);
        return matching?.id ?? loadedWeeks.find((week: Week) => !week.archived)?.id ?? loadedWeeks[0]?.id ?? "";
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível carregar a Agenda.");
    } finally {
      setLoading(false);
    }
  }, [showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    const onDataChanged = (event: Event) => {
      const modules = (event as CustomEvent<{ modules?: string[] }>).detail?.modules ?? [];
      if (modules.some((module) =>
        ["agenda", "funcionarios", "caminhoes"].includes(module)
      )) void load();
    };

    window.addEventListener("logistica:data-changed", onDataChanged);
    return () => window.removeEventListener("logistica:data-changed", onDataChanged);
  }, [load]);

  const selectedWeek = useMemo(
    () => weeks.find((week) => week.id === selectedWeekId) ?? null,
    [weeks, selectedWeekId]
  );

  const days = useMemo(() => {
    if (!selectedWeek) return [];
    return Array.from({ length: 5 }, (_, index) => {
      const date = addDays(selectedWeek.startDate, index);
      return {
        date,
        label: ["Segunda", "Terça", "Quarta", "Quinta", "Sexta"][index],
        routes: selectedWeek.routes
          .filter((route) => route.date === date)
          .sort((a, b) => a.regionCode.localeCompare(b.regionCode)),
      };
    });
  }, [selectedWeek]);

  const filteredDays = useMemo(() => {
    const term = searchTerm.trim().toLocaleLowerCase("pt-BR");
    if (!term) return days;

    return days.map((day) => ({
      ...day,
      routes: day.routes.filter((route) => {
        const routeText = [
          route.regionCode,
          route.routeLabel ?? "",
          route.vehicle?.placa ?? "",
          route.driver?.nome ?? "",
          route.secondDriver?.nome ?? "",
        ].join(" ").toLocaleLowerCase("pt-BR");

        const clientMatch = route.entries.some((entry) => [
          entry.clientName,
          entry.serviceDescription,
          entry.budgetNumber ?? "",
          entry.phone ?? "",
          entry.comanda ?? "",
          entry.cooperativaNome ?? "",
          entry.status,
        ].join(" ").toLocaleLowerCase("pt-BR").includes(term));

        return routeText.includes(term) || clientMatch;
      }),
    }));
  }, [days, searchTerm]);

  async function createWeek(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/agenda/weeks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          startDate: weekStart,
          label: weekLabel.trim() || null,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(errorMessage(data, "Não foi possível criar a semana."));

      setShowWeekForm(false);
      setWeekLabel("");
      setSuccess("Semana criada com sucesso.");
      await load();
      setSelectedWeekId(data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao criar semana.");
    } finally {
      setSaving(false);
    }
  }

  async function updateWeek(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWeek) return;

    setSavingWeekAction(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/agenda/weeks/${selectedWeek.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ label: editWeekLabel.trim() || null }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível editar a semana."));
      }

      setShowEditWeek(false);
      setSuccess("Identificação da semana atualizada.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao editar semana.");
    } finally {
      setSavingWeekAction(false);
    }
  }

  async function toggleWeekArchive() {
    if (!selectedWeek) return;

    const action = selectedWeek.archived ? "restaurar" : "arquivar";
    const confirmed = window.confirm(
      `Deseja realmente ${action} esta semana?`
    );
    if (!confirmed) return;

    setSavingWeekAction(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/agenda/weeks/${selectedWeek.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ archived: !selectedWeek.archived }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, `Não foi possível ${action} a semana.`));
      }

      setSuccess(selectedWeek.archived
        ? "Semana restaurada com sucesso."
        : "Semana arquivada com sucesso."
      );
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : `Erro ao ${action} semana.`);
    } finally {
      setSavingWeekAction(false);
    }
  }

  async function deleteWeek(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWeek || !deleteWeekPassword) return;

    setSavingWeekAction(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/agenda/weeks/${selectedWeek.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password: deleteWeekPassword }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível excluir a semana."));
      }

      setShowDeleteWeek(false);
      setDeleteWeekPassword("");
      setSuccess("Semana e seus registros foram excluídos.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir semana.");
    } finally {
      setSavingWeekAction(false);
    }
  }

  function openRouteForm(route?: AgendaRoute, date?: string) {
    setEditingRoute(route ?? null);
    setRouteDate(route?.date ?? date ?? "");
    setRegionCode(route?.regionCode ?? "");
    setVehicleId(route?.vehicle?.id ?? "");
    setDriverId(route?.driver?.id ?? "");
    setSecondDriverId(route?.secondDriver?.id ?? "");
    setTotalSlots(String(route?.totalSlots ?? 6));
    setRouteNotes(route?.notes ?? "");
    setShowRouteForm(true);
  }

  async function createRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedWeek || !routeDate) return;

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        editingRoute ? `/api/agenda/routes/${editingRoute.id}` : "/api/agenda/routes",
        {
          method: editingRoute ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(editingRoute ? {} : { weekId: selectedWeek.id }),
            date: routeDate,
            regionCode: regionCode.trim(),
            vehicleId: vehicleId || null,
            driverId: driverId || null,
            secondDriverId: secondDriverId || null,
            totalSlots: Number(totalSlots),
            notes: routeNotes.trim() || null,
          }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, editingRoute
          ? "Não foi possível editar a rota."
          : "Não foi possível criar a rota."
        ));
      }

      setShowRouteForm(false);
      setEditingRoute(null);
      setRegionCode("");
      setVehicleId("");
      setDriverId("");
      setSecondDriverId("");
      setTotalSlots("6");
      setRouteNotes("");
      setSuccess(editingRoute ? "Rota atualizada com sucesso." : "Rota criada com sucesso.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar rota.");
    } finally {
      setSaving(false);
    }
  }

  async function deleteRoute(route: AgendaRoute) {
    if (route.entries.length > 0) {
      setError("Transfira ou remova os clientes antes de excluir esta rota.");
      return;
    }

    if (!window.confirm(`Excluir a rota ${route.regionCode} de ${formatDate(route.date)}?`)) {
      return;
    }

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/agenda/routes/${route.id}`, {
        method: "DELETE",
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível excluir a rota."));
      }

      setSuccess("Rota excluída com sucesso.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir rota.");
    } finally {
      setSaving(false);
    }
  }

  function openWholeRouteTransfer(route: AgendaRoute) {
    setTransferWholeRouteId(route.id);
    setError("");
    setSuccess("");
  }

  async function transferWholeRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!transferWholeRouteId || !transferWholeRouteWeekId || !transferWholeRouteDate) {
      return;
    }

    if (!window.confirm("Confirma transferir esta rota e todos os seus clientes para o novo dia?")) {
      return;
    }

    setSavingRouteMove(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/agenda/routes/${transferWholeRouteId}/transfer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetWeekId: transferWholeRouteWeekId, targetDate: transferWholeRouteDate }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível transferir a rota."));
      }

      setTransferWholeRouteId("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao transferir rota.");
    } finally {
      setSavingRouteMove(false);
    }
  }

  async function toggleRoute(route: AgendaRoute) {
    setError("");
    try {
      const response = await fetch(`/api/agenda/routes/${route.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ closed: !route.closed }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(errorMessage(data, "Não foi possível alterar a rota."));
      setSuccess(route.closed ? "Rota reaberta." : "Rota fechada.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao alterar rota.");
    }
  }

  function openClientForm(routeId: string, entry?: Entry) {
    setClientRouteId(routeId);
    setEditingEntry(entry ?? null);
    setClientForm(entry ? {
      clientName: entry.clientName,
      serviceDescription: entry.serviceDescription,
      budgetNumber: entry.budgetNumber ?? "",
      phone: entry.phone ?? "",
      locationLink: entry.locationLink ?? "",
      noComanda: entry.noComanda,
      comanda: entry.comanda ?? "",
      cooperativaNome: entry.cooperativaNome ?? "",
      pago: entry.pago,
      status: entry.status,
      observation: entry.observation ?? "",
    } : { ...emptyClientForm });
    setShowClientForm(true);
  }

  async function saveClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavingClient(true);
    setError("");
    setSuccess("");

    try {
      const editing = Boolean(editingEntry);
      const response = await fetch(
        editing ? `/api/agenda/entries/${editingEntry!.id}` : "/api/agenda/entries",
        {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...clientForm,
            routeId: clientRouteId,
            budgetNumber: clientForm.budgetNumber.trim() || null,
            phone: clientForm.phone.trim() || null,
            locationLink: clientForm.locationLink.trim() || null,
            comanda: clientForm.comanda.trim() || null,
            cooperativaNome: clientForm.cooperativaNome.trim() || null,
            observation: clientForm.observation.trim() || null,
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível salvar o cliente."));
      }

      setShowClientForm(false);
      setEditingEntry(null);
      setClientForm({ ...emptyClientForm });
      setSuccess(editing ? "Cliente atualizado com sucesso." : "Cliente cadastrado com sucesso.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao salvar cliente.");
    } finally {
      setSavingClient(false);
    }
  }

  async function deleteClient(entry: Entry) {
    if (!window.confirm(`Deseja realmente excluir o cliente ${entry.clientName}? As vagas serão liberadas.`)) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      const response = await fetch(`/api/agenda/entries/${entry.id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível excluir o cliente."));
      }

      setSuccess("Cliente excluído e vagas liberadas.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir cliente.");
    }
  }

  async function moveClient(entry: Entry, direction: "up" | "down") {
    setError("");

    try {
      const response = await fetch(`/api/agenda/entries/${entry.id}/move`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ direction }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível reordenar o cliente."));
      }

      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao reordenar cliente.");
    }
  }

  async function transferClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!transferEntryId || !transferRouteId) return;

    setSavingTransfer(true);
    setError("");

    try {
      const response = await fetch(`/api/agenda/entries/${transferEntryId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetRouteId: transferRouteId }),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível transferir o cliente."));
      }

      setTransferEntryId("");
      setTransferRouteId("");
      setSuccess("Cliente transferido com sucesso.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao transferir cliente.");
    } finally {
      setSavingTransfer(false);
    }
  }

  async function createExtra(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!extraEntryId || !extraDescription.trim()) return;

    setSavingExtra(true);
    setError("");

    try {
      const response = await fetch("/api/agenda/extras", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryId: extraEntryId,
          description: extraDescription.trim(),
          observation: extraObservation.trim() || null,
          status: extraStatus,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível cadastrar o extra."));
      }

      setExtraEntryId("");
      setExtraDescription("");
      setExtraObservation("");
      setExtraStatus("Normal");
      setSuccess("Extra cadastrado com sucesso.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao cadastrar extra.");
    } finally {
      setSavingExtra(false);
    }
  }

  async function deleteExtra(extra: Extra) {
    if (!window.confirm(`Excluir o extra "${extra.description}"?`)) return;

    setError("");

    try {
      const response = await fetch(`/api/agenda/extras/${extra.id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível excluir o extra."));
      }

      setSuccess("Extra excluído.");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Erro ao excluir extra.");
    }
  }

  function printAgenda() {
    setPrintDate("all");
    setShowPrintModal(true);
  }

  async function confirmPrintAgenda() {
    if (!selectedWeek) return;

    if (!Object.values(printFields).some(Boolean)) {
      setError("Selecione pelo menos um campo para imprimir.");
      return;
    }

    try {
      setError("");
      setShowPrintModal(false);

      const fields = { ...printFields };
      const routes = selectedWeek.routes
        .filter((route) => printDate === "all" || route.date === printDate)
        .sort((a, b) => a.date.localeCompare(b.date) || a.regionCode.localeCompare(b.regionCode));

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const contentWidth = pageWidth - margin * 2;
      const issuedText = new Date().toLocaleString("pt-BR");
      const periodText = printDate === "all"
        ? `${formatDate(selectedWeek.startDate)} a ${formatDate(addDays(selectedWeek.startDate, 4))}`
        : formatDate(printDate);

      let logoData: string | null = null;

      try {
        const response = await fetch("/logo.png");
        if (response.ok) {
          const blob = await response.blob();
          logoData = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error("Falha ao carregar a logo."));
            reader.readAsDataURL(blob);
          });
        }
      } catch (logoError) {
        console.warn("Não foi possível carregar a logo no PDF:", logoError);
      }

      pdf.setProperties({
        title: "Agenda de Serviços - Logísticas Bill",
        subject: `Agenda ${selectedWeek.label || periodText}`,
        author: "Logísticas Bill",
        creator: "Logísticas Bill",
      });

      const drawPageHeader = () => {
        pdf.setFillColor(255, 255, 255);
        pdf.rect(0, 0, pageWidth, 34, "F");

        if (logoData) {
          try {
            const props = pdf.getImageProperties(logoData);
            const maxWidth = 31;
            const maxHeight = 23;
            const scale = Math.min(maxWidth / props.width, maxHeight / props.height);
            const imageWidth = props.width * scale;
            const imageHeight = props.height * scale;


            pdf.addImage(
              logoData,
              "PNG",
              margin + (35 - imageWidth) / 2,
              5 + (24 - imageHeight) / 2,
              imageWidth,
              imageHeight,
              undefined,
              "FAST"
            );
          } catch (imageError) {
            console.warn("Erro ao inserir a logo no PDF:", imageError);
          }
        }

        const textX = logoData ? margin + 40 : margin;

        pdf.setTextColor(35, 48, 65);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(14);
        pdf.text("LOGÍSTICAS BILL", textX, 12);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.text("PLANEJAMENTO OPERACIONAL DE SERVIÇOS E ROTAS", textX, 18);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(9);
        pdf.text("AGENDA DE SERVIÇOS", pageWidth - margin, 12, { align: "right" });

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.text(`Período: ${periodText}`, pageWidth - margin, 19, { align: "right" });

        pdf.setTextColor(55, 65, 81);
        pdf.setFontSize(7);
        pdf.text(
          `Semana: ${selectedWeek.label || `Semana de ${formatDate(selectedWeek.startDate)}`}`,
          margin,
          40
        );
        pdf.text(`Emitido em: ${issuedText}`, pageWidth - margin, 40, { align: "right" });
      };

      const drawPageFooter = (pageNumber: number, totalPages: number) => {
        pdf.setDrawColor(210, 218, 228);
        pdf.setLineWidth(0.25);
        pdf.line(margin, pageHeight - 12, pageWidth - margin, pageHeight - 12);

        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(7);
        pdf.setTextColor(110, 120, 135);
        pdf.text("LOGÍSTICAS BILL · DOCUMENTO PARA USO OPERACIONAL", margin, pageHeight - 7);
        pdf.text(`Página ${pageNumber} de ${totalPages}`, pageWidth - margin, pageHeight - 7, {
          align: "right",
        });
      };

      drawPageHeader();
      let cursorY = 46;

      let activeRouteSegments: {
        page: number;
        startY: number;
        endY: number;
      }[] | null = null;

      const newPage = () => {
        if (activeRouteSegments) {
          const currentSegment = activeRouteSegments[activeRouteSegments.length - 1];
          currentSegment.endY = pageHeight - 15;
        }

        pdf.addPage();
        drawPageHeader();
        cursorY = 46;

        if (activeRouteSegments) {
          activeRouteSegments.push({
            page: pdf.getNumberOfPages(),
            startY: cursorY,
            endY: cursorY,
          });
        }
      };

      const ensureSpace = (height: number) => {
        if (cursorY + height > pageHeight - 16) {
          newPage();
        }
      };

      if (routes.length === 0) {
        pdf.setFont("helvetica", "normal");
        pdf.setFontSize(10);
        pdf.setTextColor(90, 100, 115);
        pdf.text("Nenhuma rota encontrada para o período selecionado.", margin, cursorY);
      }

      routes.forEach((route) => {
        ensureSpace(43);

        activeRouteSegments = [{
          page: pdf.getNumberOfPages(),
          startY: cursorY,
          endY: cursorY,
        }];

        const usedSlots = route.entries.reduce(
          (sum, entry) => sum + entry.slotsConsumed,
          0
        );

        const routeTitle = `${route.regionCode}${route.routeLabel ? ` — ${route.routeLabel}` : ""}`;

        pdf.setFillColor(241, 245, 249);
        pdf.roundedRect(margin, cursorY, contentWidth, 10, 2, 2, "F");

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(10);
        pdf.setTextColor(25, 43, 66);
        pdf.text(routeTitle, margin + 3, cursorY + 6.5);

        pdf.setFontSize(7);
        pdf.setTextColor(
          route.closed ? 160 : 45,
          route.closed ? 65 : 105,
          route.closed ? 65 : 75
        );
        pdf.text(
          route.closed ? "ROTA FECHADA" : "ROTA ABERTA",
          pageWidth - margin - 3,
          cursorY + 6.5,
          { align: "right" }
        );

        cursorY += 13;

        const metadata: { label: string; value: string }[] = [
          { label: "DATA", value: formatDate(route.date) },
          { label: "CAMINHÃO", value: route.vehicle?.placa || "Não informado" },
          {
            label: "CAPACIDADE",
            value: route.totalSlots > 0
              ? `${usedSlots}/${route.totalSlots} vagas`
              : `${usedSlots} vagas`,
          },
          { label: "CLIENTES", value: String(route.entries.length) },
        ];

        if (fields.drivers) {
          metadata.push(
            { label: "MOTORISTA", value: route.driver?.nome || "Não informado" },
            { label: "AJUDANTE", value: route.secondDriver?.nome || "Não informado" }
          );
        }

        const metaGap = 2;
        const metaWidth = (contentWidth - metaGap) / 2;

        for (let i = 0; i < metadata.length; i += 2) {
          const row = metadata.slice(i, i + 2);
          ensureSpace(14);

          row.forEach((item, index) => {
            const x = margin + index * (metaWidth + metaGap);

            pdf.setDrawColor(215, 222, 231);
            pdf.setFillColor(255, 255, 255);
            pdf.roundedRect(x, cursorY, metaWidth, 12, 1.2, 1.2, "FD");

            pdf.setFont("helvetica", "bold");
            pdf.setFontSize(5.8);
            pdf.setTextColor(105, 119, 137);
            pdf.text(item.label, x + 2, cursorY + 4);

            pdf.setFontSize(7);
            pdf.setTextColor(35, 48, 65);
            const valueLines = pdf.splitTextToSize(item.value, metaWidth - 4);
            pdf.text(valueLines.slice(0, 2), x + 2, cursorY + 8);
          });

          cursorY += 14;
        }

        if (route.notes) {
          const noteLines = pdf.splitTextToSize(
            `Observações da rota: ${route.notes}`,
            contentWidth - 4
          );
          const noteHeight = noteLines.length * 3.5 + 5;
          ensureSpace(noteHeight);

          pdf.setFont("helvetica", "normal");
          pdf.setFontSize(7);
          pdf.setTextColor(75, 85, 99);
          pdf.text(noteLines, margin + 2, cursorY + 3);
          cursorY += noteHeight;
        }

        if (route.entries.length === 0) {
          ensureSpace(13);
          pdf.setDrawColor(215, 222, 231);
          pdf.roundedRect(margin, cursorY, contentWidth, 10, 1.5, 1.5, "S");
          pdf.setFont("helvetica", "italic");
          pdf.setFontSize(8);
          pdf.setTextColor(110, 120, 135);
          pdf.text("Nenhum cliente cadastrado nesta rota.", margin + 3, cursorY + 6.5);
          cursorY += 14;
          return;
        }

        route.entries.forEach((entry, index) => {
          const clientFields: { label: string; value: string }[] = [];

          if (fields.service) clientFields.push({ label: "SERVIÇO / PRODUTO", value: entry.serviceDescription || "—" });
          if (fields.budget) clientFields.push({ label: "ORÇAMENTO", value: entry.budgetNumber || "—" });
          if (fields.phone) clientFields.push({ label: "TELEFONE", value: entry.phone || "—" });
          if (fields.location) clientFields.push({ label: "LOCALIZAÇÃO", value: entry.locationLink || "—" });
          if (fields.comanda) clientFields.push({ label: "COMANDA", value: entry.noComanda ? "Sem comanda" : entry.comanda || "—" });
          if (fields.cooperativa) clientFields.push({ label: "COOPERATIVA", value: entry.cooperativaNome || "—" });
          if (fields.paid) clientFields.push({ label: "PAGAMENTO", value: entry.pago ? "Pago" : "Não pago" });
          if (fields.status) clientFields.push({ label: "STATUS", value: entry.status || "—" });
          if (fields.observation) clientFields.push({ label: "OBSERVAÇÃO", value: entry.observation || "—" });

          if (fields.extras) {
            clientFields.push({
              label: "ADICIONAIS",
              value: entry.extras.length
                ? entry.extras.map((extra) =>
                    `${extra.description}${extra.status ? ` (${extra.status})` : ""}${extra.observation ? ` — ${extra.observation}` : ""}`
                  ).join("\n")
                : "—",
            });
          }

          const columnGap = 4;
          const cellWidth = (contentWidth - 10 - columnGap) / 2;
          const preparedRows: {
            items: { label: string; lines: string[] }[];
            height: number;
          }[] = [];

          for (let i = 0; i < clientFields.length; i += 2) {
            const items = clientFields.slice(i, i + 2).map((field) => ({
              label: field.label,
              lines: pdf.splitTextToSize(field.value, cellWidth - 4),
            }));

            const maxLines = Math.max(...items.map((item) => item.lines.length), 1);
            preparedRows.push({
              items,
              height: 7 + maxLines * 3.2,
            });
          }

          const cardHeight = 10 + preparedRows.reduce((sum, row) => sum + row.height, 0) + 3;
          ensureSpace(cardHeight);


          if (index > 0) {
            pdf.setDrawColor(215, 220, 227);
            pdf.setLineWidth(0.2);
            pdf.line(margin + 3, cursorY, pageWidth - margin - 3, cursorY);
          }

          pdf.setFillColor(242, 244, 247);
          pdf.rect(margin + 1, cursorY, contentWidth - 2, 9, "F");

          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(8);
          pdf.setTextColor(25, 43, 66);

          const clientTitle = [
            fields.position ? `CLIENTE ${String(index + 1).padStart(2, "0")}` : "",
            fields.clientName ? entry.clientName : "",
          ].filter(Boolean).join(" · ") || `CLIENTE ${String(index + 1).padStart(2, "0")}`;

          pdf.text(clientTitle, margin + 3, cursorY + 6);

          let fieldY = cursorY + 12;

          preparedRows.forEach((row) => {
            row.items.forEach((item, itemIndex) => {
              const x = margin + 3 + itemIndex * (cellWidth + columnGap);

              pdf.setFont("helvetica", "bold");
              pdf.setFontSize(5.7);
              pdf.setTextColor(105, 119, 137);
              pdf.text(item.label, x, fieldY);

              pdf.setFont("helvetica", "normal");
              pdf.setFontSize(7);
              pdf.setTextColor(40, 52, 69);
              pdf.text(item.lines, x, fieldY + 3.5);
            });

            fieldY += row.height;
          });

          cursorY += cardHeight + 3;
        });

        cursorY += 5;

        if (activeRouteSegments) {
          const currentSegment = activeRouteSegments[activeRouteSegments.length - 1];
          currentSegment.endY = cursorY;

          const pageToRestore = pdf.getNumberOfPages();

          activeRouteSegments.forEach((segment) => {
            pdf.setPage(segment.page);
            pdf.setDrawColor(195, 204, 215);
            pdf.setLineWidth(0.35);

            const segmentHeight = Math.max(5, segment.endY - segment.startY);
            pdf.roundedRect(
              margin,
              segment.startY,
              contentWidth,
              segmentHeight,
              1.5,
              1.5,
              "S"
            );
          });

          pdf.setPage(pageToRestore);
          activeRouteSegments = null;
        }
      });

      const totalPages = pdf.getNumberOfPages();

      for (let page = 1; page <= totalPages; page++) {
        pdf.setPage(page);
        drawPageFooter(page, totalPages);
      }

      const safeWeekName = (selectedWeek.label || selectedWeek.startDate)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9-]+/g, "-")
        .replace(/^-|-$/g, "");

      pdf.save(`agenda-logisticas-bill-${safeWeekName || selectedWeek.startDate}.pdf`);
      setSuccess("PDF profissional da agenda gerado com sucesso.");
    } catch (error) {
      console.error("Erro ao gerar PDF da agenda:", error);
      setError("Não foi possível gerar o PDF. Verifique o console para mais detalhes.");
    }
  }  function exportAgendaCsv() {
    if (!selectedWeek) return;

    const rows = [
      [
        "Data", "Região", "Caminhão", "Motorista", "Segundo motorista",
        "Cliente", "Serviço", "Orçamento", "Telefone", "Localização",
        "Cooperativa", "Comanda", "Sem comanda", "Pago", "Situação",
        "Vagas", "Observações",
      ],
    ];

    for (const route of selectedWeek.routes) {
      for (const entry of route.entries) {
        rows.push([
          route.date,
          route.regionCode,
          route.vehicle?.placa ?? "",
          route.driver?.nome ?? "",
          route.secondDriver?.nome ?? "",
          entry.clientName,
          entry.serviceDescription,
          entry.budgetNumber ?? "",
          entry.phone ?? "",
          entry.locationLink ?? "",
          entry.cooperativaNome ?? "",
          entry.comanda ?? "",
          entry.noComanda ? "Sim" : "Não",
          entry.pago ? "Sim" : "Não",
          entry.status,
          String(entry.slotsConsumed),
          entry.observation ?? "",
        ]);
      }
    }

    const csv = rows.map((row) =>
      row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(";")
    ).join("\r\n");

    const blob = new Blob(["\uFEFF", csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `agenda-${selectedWeek.startDate}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  function whatsappUrl(phone: string) {
    let digits = phone.replace(/\D/g, "");
    if (!digits) return "";
    if (!digits.startsWith("55")) digits = `55${digits}`;
    return `https://wa.me/${digits}`;
  }

  function mapsUrl(location: string) {
    const value = location.trim();
    if (/^https?:\/\//i.test(value)) return value;
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(value)}`;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarDays className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Agenda</h1>
            <p className="text-sm text-muted-foreground">
              Planejamento semanal de rotas, caminhões e clientes.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Atualizar
          </button>
          <button
            type="button"
            onClick={() => setShowWeekForm(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
          >
            <Plus className="h-4 w-4" />
            Nova semana
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
          <button type="button" onClick={() => setError("")}><X className="h-4 w-4" /></button>
        </div>
      )}
      {success && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
          {success}
          <button type="button" onClick={() => setSuccess("")}><X className="h-4 w-4" /></button>
        </div>
      )}

      <section className="rounded-xl border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm font-medium">Semana selecionada</label>
            <div className="relative min-w-64">
              <select
                value={selectedWeekId}
                onChange={(event) => setSelectedWeekId(event.target.value)}
                className={`${fieldClass} appearance-none pr-9`}
              >
                {weeks.length === 0 && <option value="">Nenhuma semana cadastrada</option>}
                {weeks.map((week) => (
                  <option key={week.id} value={week.id}>
                    {week.label || `Semana de ${formatDate(week.startDate)}`}
                    {week.archived ? " (Arquivada)" : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(event) => setShowArchived(event.target.checked)}
                className="rounded"
              />
              Mostrar arquivadas
            </label>
          </div>
          {selectedWeek && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">
                {formatDate(selectedWeek.startDate)} a {formatDate(addDays(selectedWeek.startDate, 4))}
              </span>

              <button
                type="button"
                disabled={savingWeekAction}
                onClick={() => {
                  setEditWeekLabel(selectedWeek.label ?? "");
                  setShowEditWeek(true);
                }}
                className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                Editar nome
              </button>

              <button
                type="button"
                disabled={savingWeekAction}
                onClick={() => void toggleWeekArchive()}
                className="rounded-lg border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
              >
                {savingWeekAction
                  ? "Aguarde..."
                  : selectedWeek.archived ? "Restaurar semana" : "Arquivar semana"}
              </button>

              <button
                type="button"
                disabled={savingWeekAction}
                onClick={() => {
                  setDeleteWeekPassword("");
                  setShowDeleteWeek(true);
                }}
                className="rounded-lg border border-destructive/40 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/5 disabled:opacity-50"
              >
                Excluir semana
              </button>
            </div>
          )}
        </div>
      </section>

      {selectedWeek && (
        <>
          <section className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3">
            <div className="min-w-[220px] flex-1">
              <input
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                placeholder="Pesquisar cliente, serviço, orçamento, telefone ou região..."
                className={fieldClass}
              />
            </div>
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm("")}
                className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={exportAgendaCsv}
              className="rounded-lg border px-3 py-2 text-sm hover:bg-muted"
            >
              Exportar CSV
            </button>
            <button
              type="button"
              onClick={printAgenda}
              className="rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground hover:opacity-90"
            >
              Imprimir agenda
            </button>
          </section>

          {selectedWeek.archived ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
              Esta semana está arquivada. As rotas e os clientes estão disponíveis apenas para consulta.
            </div>
          ) : null}

          <div className="space-y-4">
              {filteredDays.map((day) => (
                <section key={day.date} className="w-full min-w-0 rounded-xl border bg-card text-card-foreground">
                  <header className="flex items-center justify-between border-b p-3">
                    <div>
                      <h2 className="font-semibold">{day.label}</h2>
                      <p className="text-xs text-muted-foreground">{formatDate(day.date)}</p>
                    </div>
                    <span className="rounded-full bg-muted px-2 py-1 text-xs tabular-nums">
                      {day.routes.length} rotas
                    </span>
                  </header>

                  <div className="space-y-3 p-3">
                    {day.routes.map((route) => {
                      const used = route.entries.reduce((sum, entry) => sum + entry.slotsConsumed, 0);
                      const available = Math.max(0, route.totalSlots - used);
                      const percent = route.totalSlots > 0
                        ? Math.min(100, (used / route.totalSlots) * 100)
                        : 0;

                      return (
                        <article key={route.id} className="overflow-hidden rounded-lg border">
                          <div className="space-y-2 p-3">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="font-semibold">{route.regionCode}</div>
                                {route.routeLabel && (
                                  <div className="text-xs text-muted-foreground">{route.routeLabel}</div>
                                )}
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openRouteForm(route)}
                                  disabled={selectedWeek.archived || saving}
                                  title="Editar rota"
                                  className="rounded-md border border-blue-300 px-2 py-1 text-xs font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openWholeRouteTransfer(route)}
                                  disabled={selectedWeek.archived || saving || savingRouteMove}
                                  title="Transferir rota para outro dia"
                                  className="rounded-md border border-violet-300 px-2 py-1 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-30 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950"
                                >
                                  Transferir dia
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void deleteRoute(route)}
                                  disabled={selectedWeek.archived || saving || route.entries.length > 0}
                                  title={route.entries.length > 0 ? "Remova os clientes antes de excluir" : "Excluir rota"}
                                  className="rounded-md border border-destructive/40 px-2 py-1 text-[11px] text-destructive hover:bg-destructive/5 disabled:opacity-30"
                                >
                                  Excluir
                                </button>
                                <button
                                  type="button"
                                  onClick={() => void toggleRoute(route)}
                                  disabled={selectedWeek.archived || saving}
                                  title={route.closed ? "Reabrir rota" : "Fechar rota"}
                                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted disabled:opacity-40"
                                >
                                  {route.closed
                                    ? <Lock className="h-4 w-4 text-amber-600" />
                                    : <Unlock className="h-4 w-4" />}
                                </button>
                              </div>
                            </div>

                            <div className="space-y-1.5 text-[13px] font-medium text-foreground">
                              <div className="flex items-center gap-2">
                                <Truck className="h-3.5 w-3.5 shrink-0" />
                                <span>{route.vehicle?.placa || "Caminhão não definido"}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <Users className="h-3.5 w-3.5 shrink-0" />
                                <span className="truncate">{route.driver?.nome || "Motorista não definido"}</span>
                              </div>
                              {route.secondDriver && (
                                <div className="truncate pl-5">{route.secondDriver.nome}</div>
                              )}
                            </div>

                            <div className="pt-1">
                              <div className="mb-1 flex justify-between text-xs">
                                <span className="text-muted-foreground">Ocupação</span>
                                <strong className="tabular-nums">{used}/{route.totalSlots}</strong>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-muted">
                                <div
                                  className={`h-full rounded-full ${percent >= 100 ? "bg-destructive" : percent >= 80 ? "bg-amber-500" : "bg-primary"}`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <p className="mt-1 text-right text-xs text-muted-foreground">
                                {available} vagas disponíveis
                              </p>
                            </div>

                            <div className="border-t pt-3">
                              <div className="mb-3 flex items-center justify-between text-sm font-semibold text-foreground">
                                <span>Clientes</span>
                                <span className="rounded-md bg-muted px-2 py-1 text-xs font-bold text-foreground">
                                  {route.entries.length} cadastrado(s)
                                </span>
                              </div>

                              {route.entries.length === 0 ? (
                                <p className="rounded-lg border border-dashed p-5 text-center text-sm text-foreground">
                                  Nenhum cliente cadastrado.
                                </p>
                              ) : (
                                <div className="overflow-x-auto rounded-lg border border-border">
                                  <table className="w-full min-w-[1050px] text-sm">
                                    <thead className="bg-slate-100 text-left text-xs font-semibold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
                                      <tr>
                                        <th className="w-16 px-3 py-3 text-center border-r border-border">Pos.</th>
                                        <th className="min-w-[220px] px-3 py-3 border-r border-border">Cliente / Serviço</th>
                                        <th className="min-w-[145px] px-3 py-3 border-r border-border">Telefone</th>
                                        <th className="min-w-[110px] px-3 py-3 text-center border-r border-border">Localização</th>
                                        <th className="min-w-[190px] px-3 py-3 border-r border-border">Informações</th>
                                        <th className="min-w-[190px] px-3 py-3 border-r border-border">Observação / Extras</th>
                                        <th className="min-w-[230px] px-3 py-3 border-r border-border">Ações</th>
                                      </tr>
                                    </thead>

                                    <tbody>
                                      {route.entries.map((entry, index) => (
                                        <tr
                                          key={entry.id}
                                          className="border-t border-border bg-background align-top text-foreground hover:bg-muted/30"
                                        >
                                          <td className="px-3 py-3 text-center border-r border-border">
                                            <div className="font-bold tabular-nums text-foreground">
                                              {String(index + 1).padStart(2, "0")}°
                                            </div>
                                            {entry.slotsConsumed > 1 && (
                                              <span className="mt-1 inline-block rounded bg-blue-100 px-1.5 py-0.5 text-[10px] font-bold text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                                                {entry.slotsConsumed} vagas
                                              </span>
                                            )}
                                          </td>

                                          <td className="px-3 py-3 border-r border-border">
                                            <div className="font-bold text-foreground">
                                              {entry.clientName}
                                            </div>
                                            {entry.budgetNumber && (
                                              <div className="mt-1 text-xs font-medium text-foreground/80">
                                                Orçamento: {entry.budgetNumber}
                                              </div>
                                            )}
                                            <div className="mt-2 whitespace-normal break-words text-xs font-medium text-foreground">
                                              {entry.serviceDescription}
                                            </div>

                                            {entry.extras && entry.extras.length > 0 && (
                                              <div className="mt-2 space-y-1.5 pl-1">
                                                {entry.extras.map((extra) => (
                                                  <div key={extra.id} className="flex items-start gap-1.5 px-1 py-1 text-xs">
                                                    <CornerDownRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
                                                    <div className="min-w-0 flex-1">
                                                      <div className="font-semibold text-foreground">
                                                        {extra.description}
                                                      </div>
                                                      <div className="mt-0.5 text-[11px] font-medium text-foreground/75">
                                                        {extra.status}
                                                      </div>
                                                      {extra.observation && (
                                                        <div className="mt-0.5 whitespace-pre-wrap text-[11px] text-foreground/70">
                                                          {extra.observation}
                                                        </div>
                                                      )}
                                                    </div>
                                                    <button
                                                      type="button"
                                                      onClick={() => void deleteExtra(extra)}
                                                      disabled={selectedWeek.archived}
                                                      title="Excluir extra"
                                                      className="shrink-0 rounded p-1 text-red-600 hover:bg-red-100 disabled:opacity-40 dark:text-red-400 dark:hover:bg-red-950"
                                                    >
                                                      <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                  </div>
                                                ))}
                                              </div>
                                            )}
                                          </td>

                                          <td className="whitespace-nowrap px-3 py-3 border-r border-border">
                                            {entry.phone ? (
                                              <a
                                                href={whatsappUrl(entry.phone)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="font-semibold text-emerald-700 hover:underline dark:text-emerald-400"
                                              >
                                                {entry.phone}
                                              </a>
                                            ) : (
                                              <span className="text-foreground/60">—</span>
                                            )}
                                          </td>

                                          <td className="px-3 py-3 text-center border-r border-border">
                                            {entry.locationLink ? (
                                              <a
                                                href={mapsUrl(entry.locationLink)}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-blue-400"
                                              >
                                                <MapPin className="h-3.5 w-3.5" />
                                                Maps
                                              </a>
                                            ) : (
                                              <span className="text-foreground/60">—</span>
                                            )}
                                          </td>

                                          <td className="px-3 py-3 border-r border-border">
                                            <div className="flex flex-wrap gap-1.5">
                                              {entry.noComanda ? (
                                                <span className="rounded bg-red-100 px-2 py-1 text-[10px] font-bold text-red-800 dark:bg-red-950 dark:text-red-300">
                                                  SEM COMANDA
                                                </span>
                                              ) : entry.comanda ? (
                                                <span className="rounded bg-green-100 px-2 py-1 text-[10px] font-bold text-green-800 dark:bg-green-950 dark:text-green-300">
                                                  {entry.comanda}
                                                </span>
                                              ) : null}

                                              {entry.cooperativaNome && (
                                                <span className="rounded bg-red-100 px-2 py-1 text-[10px] font-bold text-red-800 dark:bg-red-950 dark:text-red-300">
                                                  {entry.cooperativaNome}
                                                </span>
                                              )}

                                              {entry.pago && (
                                                <span className="rounded bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                                                  PAGO
                                                </span>
                                              )}

                                              {entry.status === "Reagendamento" && (
                                                <span className="rounded bg-amber-200 px-2 py-1 text-[10px] font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-300">
                                                  REAGENDAMENTO
                                                </span>
                                              )}

                                              {entry.status !== "Reagendamento" && entry.status !== "Normal" && (
                                                <span className="rounded bg-slate-200 px-2 py-1 text-[10px] font-bold text-slate-800 dark:bg-slate-700 dark:text-slate-100">
                                                  {entry.status.toUpperCase()}
                                                </span>
                                              )}
                                            </div>
                                          </td>

                                          <td className="px-3 py-3 border-r border-border">
                                            {entry.observation ? (
                                              <p className="whitespace-pre-wrap break-words text-xs text-foreground">
                                                {entry.observation}
                                              </p>
                                            ) : (
                                              <span className="text-xs text-foreground/60">—</span>
                                            )}

                                          </td>

                                          <td className="px-3 py-3 border-r border-border">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setExtraEntryId(entry.id);
                                                  setExtraDescription("");
                                                  setExtraObservation("");
                                                  setExtraStatus("Normal");
                                                }}
                                                disabled={route.closed || selectedWeek.archived}
                                                className="rounded-md border border-emerald-200 bg-emerald-100 px-2 py-1.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-200 disabled:opacity-40 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900"
                                              >
                                                + Extra
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => openClientForm(route.id, entry)}
                                                disabled={route.closed || selectedWeek.archived}
                                                className="rounded-md border border-blue-300 px-2 py-1.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-700 dark:text-blue-300 dark:hover:bg-blue-950"
                                              >
                                                Editar
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => {
                                                  setTransferEntryId(entry.id);
                                                  setTransferRouteId("");
                                                }}
                                                disabled={route.closed || selectedWeek.archived}
                                                className="rounded-md border border-violet-300 px-2 py-1.5 text-[11px] font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-40 dark:border-violet-700 dark:text-violet-300 dark:hover:bg-violet-950"
                                              >
                                                Transferir
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => void moveClient(entry, "up")}
                                                disabled={route.closed || selectedWeek.archived || index === 0}
                                                title="Mover para cima"
                                                className="rounded-md border border-slate-300 bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                              >
                                                ↑
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => void moveClient(entry, "down")}
                                                disabled={route.closed || selectedWeek.archived || index === route.entries.length - 1}
                                                title="Mover para baixo"
                                                className="rounded-md border border-slate-300 bg-slate-100 px-2 py-1.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-200 disabled:opacity-30 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                                              >
                                                ↓
                                              </button>

                                              <button
                                                type="button"
                                                onClick={() => void deleteClient(entry)}
                                                disabled={selectedWeek.archived}
                                                className="ml-auto rounded-md border border-destructive/40 px-2 py-1.5 text-[11px] font-semibold text-destructive hover:bg-destructive/5 disabled:opacity-40"
                                              >
                                                Excluir
                                              </button>
                                            </div>
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              )}

                              {!route.closed && !selectedWeek.archived && (
                                <button
                                  type="button"
                                  onClick={() => openClientForm(route.id)}
                                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-md border border-dashed px-3 py-2.5 text-sm font-semibold text-primary hover:bg-primary/5"
                                >
                                  <Plus className="h-4 w-4" />
                                  Adicionar cliente
                                </button>
                              )}
                            </div>                          </div>
                          <div className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                            {route.closed ? "Rota fechada" : "Rota aberta"}
                          </div>
                        </article>
                      );
                    })}

                    {day.routes.length === 0 && (
                      <div className="rounded-lg border border-dashed p-5 text-center">
                        <Truck className="mx-auto h-6 w-6 text-muted-foreground" />
                        <p className="mt-2 text-xs text-muted-foreground">Nenhuma rota neste dia.</p>
                      </div>
                    )}

                    {!selectedWeek.archived && (
                      <button
                        type="button"
                        onClick={() => openRouteForm(undefined, day.date)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-2.5 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
                      >
                        <Plus className="h-4 w-4" />
                        Adicionar rota
                      </button>
                    )}
                  </div>
                </section>
              ))}
          </div>
        </>
      )}

      {!loading && !selectedWeek && (
        <div className="rounded-xl border border-dashed bg-card p-12 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-muted-foreground" />
          <h2 className="mt-4 font-semibold">Nenhuma semana cadastrada</h2>
          <p className="mt-1 text-sm text-muted-foreground">Crie uma semana para começar a organizar as rotas.</p>
          <button
            type="button"
            onClick={() => setShowWeekForm(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground"
          >
            <Plus className="h-4 w-4" /> Criar primeira semana
          </button>
        </div>
      )}

      {loading && (
        <div className="rounded-xl border bg-card p-10 text-center text-sm text-muted-foreground">
          Carregando planejamento semanal...
        </div>
      )}

      {showWeekForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={createWeek} className="w-full max-w-md space-y-4 rounded-xl border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Criar semana</h2>
              <button type="button" onClick={() => setShowWeekForm(false)}><X className="h-5 w-5" /></button>
            </div>
            <div>
              <label className={labelClass}>Segunda-feira inicial *</label>
              <input
                type="date"
                required
                value={weekStart}
                onChange={(event) => setWeekStart(event.target.value)}
                className={fieldClass}
              />
              <p className="mt-1 text-xs text-muted-foreground">A semana será organizada de segunda a sexta.</p>
            </div>
            <div>
              <label className={labelClass}>Identificação (opcional)</label>
              <input
                value={weekLabel}
                onChange={(event) => setWeekLabel(event.target.value)}
                maxLength={100}
                placeholder="Ex.: Semana 49 - Novembro"
                className={fieldClass}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowWeekForm(false)} className="rounded-lg border px-4 py-2 text-sm">Cancelar</button>
              <button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
                {saving ? "Salvando..." : "Criar semana"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showEditWeek && selectedWeek && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={updateWeek}
            className="w-full max-w-md space-y-4 rounded-xl border bg-background p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Editar semana</h2>
              <button type="button" onClick={() => setShowEditWeek(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className={labelClass}>Identificação</label>
              <input
                autoFocus
                maxLength={100}
                value={editWeekLabel}
                onChange={(event) => setEditWeekLabel(event.target.value)}
                className={fieldClass}
                placeholder={`Semana de ${formatDate(selectedWeek.startDate)}`}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Deixe em branco para usar a data como identificação.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setShowEditWeek(false)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                disabled={savingWeekAction}
                className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                {savingWeekAction ? "Salvando..." : "Salvar"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showDeleteWeek && selectedWeek && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={deleteWeek}
            className="w-full max-w-md space-y-4 rounded-xl border bg-background p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-destructive">Excluir semana</h2>
              <button type="button" onClick={() => setShowDeleteWeek(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
              <p className="font-medium">Atenção: esta ação é permanente.</p>
              <p className="mt-1 text-muted-foreground">
                A semana de {formatDate(selectedWeek.startDate)}, incluindo
                suas rotas, clientes e extras, será excluída.
              </p>
            </div>

            <div>
              <label className={labelClass}>Senha de administrador *</label>
              <input
                type="password"
                required
                autoComplete="current-password"
                value={deleteWeekPassword}
                onChange={(event) => setDeleteWeekPassword(event.target.value)}
                className={fieldClass}
                placeholder="Digite a senha de administrador"
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setShowDeleteWeek(false)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                disabled={savingWeekAction || !deleteWeekPassword}
                className="rounded-lg bg-destructive px-4 py-2 text-sm text-white disabled:opacity-50"
              >
                {savingWeekAction ? "Excluindo..." : "Confirmar exclusão"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showRouteForm && selectedWeek && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <form onSubmit={createRoute} className="my-auto w-full max-w-xl space-y-4 rounded-xl border bg-background p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">{editingRoute ? "Editar rota" : "Nova rota"}</h2>
              <button
                type="button"
                onClick={() => {
                  setShowRouteForm(false);
                  setEditingRoute(null);
                }}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelClass}>Data</label>
                <input
                  type="date"
                  required
                  min={selectedWeek.startDate}
                  max={addDays(selectedWeek.startDate, 4)}
                  value={routeDate}
                  onChange={(event) => setRouteDate(event.target.value)}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Região / cooperativa *</label>
                <input required value={regionCode} onChange={(event) => setRegionCode(event.target.value)} placeholder="Ex.: CERPALO" className={fieldClass} />
              </div>
              <div>
                <label className={labelClass}>Caminhão</label>
                <select value={vehicleId} onChange={(event) => setVehicleId(event.target.value)} className={fieldClass}>
                  <option value="">Selecionar caminhão</option>
                  {vehicles.map((vehicle) => (
                    <option key={vehicle.id} value={vehicle.id}>
                      {vehicle.placa} {vehicle.marca || ""} {vehicle.modelo || ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelClass}>Capacidade de vagas</label>
                <input type="number" min="0" max="500" required value={totalSlots} onChange={(event) => setTotalSlots(event.target.value)} className={fieldClass} />
              </div>
              <div>
                <label className={labelClass}>Motorista</label>
                <select value={driverId} onChange={(event) => setDriverId(event.target.value)} className={fieldClass}>
                  <option value="">Selecionar motorista</option>
                  {employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.nome}</option>)}
                </select>
              </div>
              <div>
                <label className={labelClass}>Segundo motorista</label>
                <select value={secondDriverId} onChange={(event) => setSecondDriverId(event.target.value)} className={fieldClass}>
                  <option value="">Selecionar segundo motorista</option>
                  {employees.filter((employee) => employee.id !== driverId).map((employee) => (
                    <option key={employee.id} value={employee.id}>{employee.nome}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className={labelClass}>Observações da rota</label>
              <textarea value={routeNotes} onChange={(event) => setRouteNotes(event.target.value)} rows={3} maxLength={2000} className={fieldClass} />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowRouteForm(false);
                  setEditingRoute(null);
                }}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button disabled={saving} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50">
                {saving ? "Salvando..." : editingRoute ? "Salvar alterações" : "Criar rota"}
              </button>
            </div>
          </form>
        </div>
      )}

      {showClientForm && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <form onSubmit={saveClient} className="my-auto w-full max-w-2xl space-y-4 rounded-xl border bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold">
                  {editingEntry ? "Editar cliente" : "Cadastrar cliente"}
                </h2>
                <p className="text-xs text-muted-foreground">
                  A quantidade de vagas é calculada pela descrição do serviço.
                </p>
              </div>
              <button type="button" onClick={() => setShowClientForm(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass}>Nome do cliente *</label>
                <input
                  required
                  maxLength={150}
                  value={clientForm.clientName}
                  onChange={(event) => setClientForm({ ...clientForm, clientName: event.target.value })}
                  className={fieldClass}
                  placeholder="Nome completo"
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Produto / serviço *</label>
                <input
                  required
                  maxLength={500}
                  value={clientForm.serviceDescription}
                  onChange={(event) => setClientForm({ ...clientForm, serviceDescription: event.target.value })}
                  className={fieldClass}
                  placeholder="Ex.: 2 MONO 1CX 8M AE - (GAROPABA)"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Exemplo: começando com 2, serão consumidas 2 vagas.
                </p>
              </div>

              <div>
                <label className={labelClass}>Número do orçamento</label>
                <input
                  maxLength={100}
                  value={clientForm.budgetNumber}
                  onChange={(event) => setClientForm({ ...clientForm, budgetNumber: event.target.value })}
                  className={fieldClass}
                  placeholder="Nº do orçamento"
                />
              </div>

              <div>
                <label className={labelClass}>Telefone / WhatsApp</label>
                <input
                  maxLength={40}
                  value={clientForm.phone}
                  onChange={(event) => setClientForm({ ...clientForm, phone: event.target.value })}
                  className={fieldClass}
                  placeholder="(48) 99999-9999"
                />
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Localização / endereço / link do Maps</label>
                <input
                  maxLength={2000}
                  value={clientForm.locationLink}
                  onChange={(event) => setClientForm({ ...clientForm, locationLink: event.target.value })}
                  className={fieldClass}
                  placeholder="Cole um link do Google Maps ou informe o endereço"
                />
              </div>

              <div>
                <label className={labelClass}>Cooperativa</label>
                <input
                  maxLength={100}
                  value={clientForm.cooperativaNome}
                  onChange={(event) => setClientForm({ ...clientForm, cooperativaNome: event.target.value })}
                  className={fieldClass}
                  placeholder="Nome da cooperativa"
                />
              </div>

              <div>
                <label className={labelClass}>Comanda</label>
                <input
                  maxLength={100}
                  value={clientForm.comanda}
                  onChange={(event) => setClientForm({ ...clientForm, comanda: event.target.value })}
                  disabled={clientForm.noComanda}
                  className={fieldClass}
                  placeholder="Número da comanda"
                />
              </div>

              <div>
                <label className={labelClass}>Situação</label>
                <select
                  value={clientForm.status}
                  onChange={(event) => setClientForm({ ...clientForm, status: event.target.value })}
                  className={fieldClass}
                >
                  <option value="Normal">Normal</option>
                  <option value="Reagendamento">Reagendamento</option>
                  <option value="Pendente">Pendente</option>
                  <option value="Fechado">Fechado</option>
                </select>
              </div>

              <div className="flex flex-col justify-center gap-3 rounded-lg border p-3">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={clientForm.noComanda}
                    onChange={(event) => setClientForm({
                      ...clientForm,
                      noComanda: event.target.checked,
                      comanda: event.target.checked ? "" : clientForm.comanda,
                    })}
                  />
                  Sem comanda
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={clientForm.pago}
                    onChange={(event) => setClientForm({ ...clientForm, pago: event.target.checked })}
                  />
                  Pagamento realizado
                </label>
              </div>

              <div className="sm:col-span-2">
                <label className={labelClass}>Observações</label>
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={clientForm.observation}
                  onChange={(event) => setClientForm({ ...clientForm, observation: event.target.value })}
                  className={fieldClass}
                  placeholder="Informações adicionais sobre o cliente ou serviço..."
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setShowClientForm(false)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                disabled={savingClient}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {savingClient ? "Salvando..." : editingEntry ? "Salvar alterações" : "Cadastrar cliente"}
              </button>
            </div>
          </form>
        </div>
      )}

      {extraEntryId && (
        <div className="fixed inset-0 z-[65] flex items-center justify-center overflow-y-auto bg-black/60 p-4">
          <form
            onSubmit={createExtra}
            className="my-auto w-full max-w-md space-y-4 rounded-xl border bg-background p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Adicionar extra</h2>
              <button type="button" onClick={() => setExtraEntryId("")}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className={labelClass}>Descrição *</label>
              <input
                required
                autoFocus
                maxLength={500}
                value={extraDescription}
                onChange={(event) => setExtraDescription(event.target.value)}
                className={fieldClass}
                placeholder="Descreva o serviço extra"
              />
            </div>

            <div>
              <label className={labelClass}>Situação</label>
              <select
                value={extraStatus}
                onChange={(event) => setExtraStatus(event.target.value)}
                className={fieldClass}
              >
                <option value="Normal">Normal</option>
                <option value="Reagendamento">Reagendamento</option>
                <option value="Pendente">Pendente</option>
                <option value="Fechado">Fechado</option>
              </select>
            </div>

            <div>
              <label className={labelClass}>Observação</label>
              <textarea
                rows={3}
                maxLength={2000}
                value={extraObservation}
                onChange={(event) => setExtraObservation(event.target.value)}
                className={fieldClass}
              />
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setExtraEntryId("")}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                disabled={savingExtra}
                className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                {savingExtra ? "Salvando..." : "Salvar extra"}
              </button>
            </div>
          </form>
        </div>
      )}

      {transferWholeRouteId && selectedWeek && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4">
          <form
            onSubmit={transferWholeRoute}
            className="w-full max-w-md space-y-4 rounded-xl border bg-background p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Transferir rota inteira</h2>
              <button
                type="button"
                onClick={() => setTransferWholeRouteId("")}
                disabled={savingRouteMove}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <p className="text-sm text-muted-foreground">
              A rota será transferida com todos os clientes, extras, motoristas, caminhão e demais dados preservados.
            </p>

            <div>
              <label className={labelClass}>Semana de destino *</label>
              <select
                required
                value={transferWholeRouteWeekId}
                onChange={(event) => {
                  const nextWeek = weeks.find((week) => week.id === event.target.value);
                  setTransferWholeRouteWeekId(event.target.value);
                  if (nextWeek) setTransferWholeRouteDate(nextWeek.startDate);
                }}
                className={fieldClass}
              >
                <option value="">Selecione uma semana</option>
                {weeks.filter((week) => !week.archived).map((week) => (
                  <option key={week.id} value={week.id}>
                    {week.label || `Semana de ${formatDate(week.startDate)}`} — {formatDate(week.startDate)} a {formatDate(addDays(week.startDate, 4))}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className={labelClass}>Novo dia da rota *</label>
              <input
                type="date"
                required
                min={weeks.find((week) => week.id === transferWholeRouteWeekId)?.startDate || undefined}
                max={weeks.find((week) => week.id === transferWholeRouteWeekId) ? addDays(weeks.find((week) => week.id === transferWholeRouteWeekId)!.startDate, 4) : undefined}
                value={transferWholeRouteDate}
                onChange={(event) => setTransferWholeRouteDate(event.target.value)}
                className={fieldClass}
                disabled={!transferWholeRouteWeekId}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Escolha um dia de segunda a sexta da semana selecionada.
              </p>
            </div><div className="flex justify-end gap-2 border-t pt-3">
              <button
                type="button"
                onClick={() => setTransferWholeRouteId("")}
                disabled={savingRouteMove}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingRouteMove || !transferWholeRouteDate}
                className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50"
              >
                {savingRouteMove ? "Transferindo..." : "Confirmar transferência"}
              </button>
            </div>
          </form>
        </div>
      )}

      {transferEntryId && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/60 p-4">
          <form onSubmit={transferClient} className="w-full max-w-md space-y-4 rounded-xl border bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Transferir cliente</h2>
              <button type="button" onClick={() => setTransferEntryId("")}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="text-sm text-muted-foreground">
              Escolha a rota de destino. A transferência respeitará a capacidade disponível.
            </p>
            <div>
              <label className={labelClass}>Rota de destino *</label>
              <select
                required
                value={transferRouteId}
                onChange={(event) => setTransferRouteId(event.target.value)}
                className={fieldClass}
              >
                <option value="">Selecione uma rota</option>
                {selectedWeek?.routes
                  .filter((route) => route.id !== (selectedWeek.routes.find((item) =>
                    item.entries.some((entry) => entry.id === transferEntryId)
                  )?.id ?? ""))
                  .filter((route) => !route.closed)
                  .map((route) => (
                    <option key={route.id} value={route.id}>
                      {formatDate(route.date)} — {route.regionCode} — {route.vehicle?.placa || "Sem caminhão"}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setTransferEntryId("")}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                disabled={savingTransfer || !transferRouteId}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                {savingTransfer ? "Transferindo..." : "Confirmar transferência"}
              </button>
            </div>
          </form>
        </div>
      )}
      {showPrintModal && selectedWeek && (
        <div className="agenda-no-print fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl space-y-5 overflow-y-auto rounded-xl border bg-background p-5 shadow-xl">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Configurar impressão</h2>
                <p className="text-sm text-muted-foreground">
                  Escolha o período e as informações que aparecerão na agenda.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="rounded-md p-2 hover:bg-muted"
                aria-label="Fechar"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className={labelClass}>Data para imprimir</label>
              <select
                value={printDate}
                onChange={(event) => setPrintDate(event.target.value)}
                className={fieldClass}
              >
                <option value="all">Semana inteira</option>
                {days.map((day) => (
                  <option key={day.date} value={day.date}>
                    {day.label} — {formatDate(day.date)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <label className="text-sm font-medium">Informações dos clientes</label>
                <button
                  type="button"
                  onClick={() => {
                    const allSelected = printFieldOptions.every(({ key }) => printFields[key]);
                    setPrintFields(Object.fromEntries(
                      printFieldOptions.map(({ key }) => [key, !allSelected])
                    ) as Record<PrintField, boolean>);
                  }}
                  className="text-xs font-medium text-primary hover:underline"
                >
                  {printFieldOptions.every(({ key }) => printFields[key]) ? "Desmarcar todos" : "Selecionar todos"}
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 rounded-lg border p-3 sm:grid-cols-2">
                {printFieldOptions.map(({ key, label }) => (
                  <label key={key} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={printFields[key]}
                      onChange={(event) =>
                        setPrintFields((current) => ({
                          ...current,
                          [key]: event.target.checked,
                        }))
                      }
                      className="h-4 w-4 rounded"
                    />
                    {label}
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                A logo, o nome da agenda, a data, a região e a identificação da rota serão incluídos automaticamente.
              </p>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t pt-4">
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="rounded-lg border px-4 py-2 text-sm"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmPrintAgenda}
                disabled={!Object.values(printFields).some(Boolean)}
                className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
              >
                Imprimir agenda
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
