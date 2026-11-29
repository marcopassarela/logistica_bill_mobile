"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays, Plus, RefreshCw, Truck, Users, MapPin,
  ChevronDown, Lock, Unlock, Route as RouteIcon, X,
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
  const [transferWholeRouteDate, setTransferWholeRouteDate] = useState("");
  const [savingRouteMove, setSavingRouteMove] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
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
    setTransferWholeRouteDate(route.date);
    setError("");
    setSuccess("");
  }

  async function transferWholeRoute(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!transferWholeRouteId || !transferWholeRouteDate || !selectedWeek) {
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
          body: JSON.stringify({ targetDate: transferWholeRouteDate }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(errorMessage(data, "Não foi possível transferir a rota."));
      }

      setTransferWholeRouteId("");
      setTransferWholeRouteDate("");
      setSuccess("Rota e todos os clientes transferidos com sucesso.");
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
    window.print();
  }

  function exportAgendaCsv() {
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
  const totalRoutes = selectedWeek?.routes.length ?? 0;
  const totalClients = selectedWeek?.routes.reduce((sum, route) => sum + route.entries.length, 0) ?? 0;
  const occupiedSlots = selectedWeek?.routes.reduce(
    (sum, route) => sum + route.entries.reduce((used, entry) => used + entry.slotsConsumed, 0), 0
  ) ?? 0;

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

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { label: "Rotas", value: totalRoutes, icon: RouteIcon },
              { label: "Clientes", value: totalClients, icon: Users },
              { label: "Vagas ocupadas", value: occupiedSlots, icon: Truck },
              { label: "Dias planejados", value: days.filter((day) => day.routes.length > 0).length, icon: CalendarDays },
            ].map((item) => (
              <div key={item.label} className="rounded-xl border bg-card p-4">
                <div className="flex items-center justify-between text-muted-foreground">
                  <span className="text-sm">{item.label}</span>
                  <item.icon className="h-4 w-4" />
                </div>
                <div className="mt-2 text-2xl font-semibold tabular-nums">{item.value}</div>
              </div>
            ))}
          </div>

          {selectedWeek.archived ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm">
              Esta semana está arquivada. As rotas e os clientes estão disponíveis apenas para consulta.
            </div>
          ) : null}

          <div className="overflow-x-auto pb-3">
            <div className="grid min-w-[1250px] grid-cols-5 gap-3">
              {filteredDays.map((day) => (
                <section key={day.date} className="min-w-0 rounded-xl border bg-card">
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
                                  className="rounded-md border px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-40"
                                >
                                  Editar
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openWholeRouteTransfer(route)}
                                  disabled={selectedWeek.archived || saving || savingRouteMove}
                                  title="Transferir rota para outro dia"
                                  className="rounded-md border px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-40"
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

                            <div className="space-y-1.5 text-xs text-muted-foreground">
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

                            <div className="border-t pt-2">
                              <div className="mb-2 flex items-center justify-between text-xs font-medium">
                                <span>Clientes</span>
                                <span className="text-muted-foreground">{route.entries.length}</span>
                              </div>
                              {route.entries.length === 0 ? (
                                <p className="text-xs text-muted-foreground">Nenhum cliente cadastrado.</p>
                              ) : (
                                <div className="space-y-2">
                                  {route.entries.map((entry, index) => (
                                    <div key={entry.id} className="rounded-md border bg-background p-2.5">
                                      <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="truncate text-xs font-semibold">{entry.clientName}</div>
                                          {entry.budgetNumber && (
                                            <div className="text-[11px] text-muted-foreground">
                                              Orçamento: {entry.budgetNumber}
                                            </div>
                                          )}
                                        </div>
                                        <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-[10px]">
                                          {entry.slotsConsumed} vaga(s)
                                        </span>
                                      </div>

                                      <div className="mt-1.5 text-xs text-muted-foreground">
                                        {entry.serviceDescription}
                                      </div>

                                      <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className={`rounded px-1.5 py-0.5 ${
                                          entry.status === "Fechado"
                                            ? "bg-emerald-500/10 text-emerald-700"
                                            : entry.status === "Pendente"
                                              ? "bg-amber-500/10 text-amber-700"
                                              : "bg-muted text-muted-foreground"
                                        }`}>
                                          {entry.status}
                                        </span>
                                        {entry.pago && <span className="text-emerald-600">Pago</span>}
                                        {entry.noComanda && <span className="text-muted-foreground">Sem comanda</span>}
                                        {entry.comanda && <span className="text-muted-foreground">Comanda: {entry.comanda}</span>}
                                      </div>

                                      {(entry.phone || entry.locationLink) && (
                                        <div className="mt-2 flex flex-wrap gap-3 text-xs">
                                          {entry.phone && (
                                            <a
                                              href={whatsappUrl(entry.phone)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="font-medium text-emerald-600 hover:underline"
                                            >
                                              WhatsApp
                                            </a>
                                          )}
                                          {entry.locationLink && (
                                            <a
                                              href={mapsUrl(entry.locationLink)}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="font-medium text-primary hover:underline"
                                            >
                                              Localização
                                            </a>
                                          )}
                                        </div>
                                      )}

                                      {entry.observation && (
                                        <p className="mt-2 line-clamp-3 text-[11px] text-muted-foreground">
                                          Obs.: {entry.observation}
                                        </p>
                                      )}

                                      {entry.extras && entry.extras.length > 0 && (
                                        <div className="mt-2 space-y-1 rounded-md bg-muted/50 p-2">
                                          <div className="text-[11px] font-semibold">Extras</div>
                                          {entry.extras.map((extra) => (
                                            <div key={extra.id} className="flex items-start justify-between gap-2 text-[11px]">
                                              <div className="min-w-0">
                                                <div>{extra.description}</div>
                                                {extra.observation && (
                                                  <div className="text-muted-foreground">{extra.observation}</div>
                                                )}
                                                <span className="text-muted-foreground">{extra.status}</span>
                                              </div>
                                              <button
                                                type="button"
                                                onClick={() => void deleteExtra(extra)}
                                                disabled={selectedWeek.archived}
                                                className="shrink-0 text-destructive hover:underline disabled:opacity-40"
                                              >
                                                Excluir
                                              </button>
                                            </div>
                                          ))}
                                        </div>
                                      )}

                                      <div className="mt-2 flex flex-wrap items-center gap-1 border-t pt-2">
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setExtraEntryId(entry.id);
                                            setExtraDescription("");
                                            setExtraObservation("");
                                            setExtraStatus("Normal");
                                          }}
                                          disabled={route.closed || selectedWeek.archived}
                                          className="rounded px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/5 disabled:opacity-40"
                                        >
                                          + Extra
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => openClientForm(route.id, entry)}
                                          disabled={route.closed || selectedWeek.archived}
                                          className="rounded px-2 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-40"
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
                                          className="rounded px-2 py-1 text-[11px] font-medium hover:bg-muted disabled:opacity-40"
                                        >
                                          Transferir
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void moveClient(entry, "up")}
                                          disabled={route.closed || selectedWeek.archived || index === 0}
                                          className="rounded px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-30"
                                          title="Mover para cima"
                                        >
                                          ↑
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void moveClient(entry, "down")}
                                          disabled={route.closed || selectedWeek.archived || index === route.entries.length - 1}
                                          className="rounded px-2 py-1 text-[11px] hover:bg-muted disabled:opacity-30"
                                          title="Mover para baixo"
                                        >
                                          ↓
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => void deleteClient(entry)}
                                          disabled={selectedWeek.archived}
                                          className="ml-auto rounded px-2 py-1 text-[11px] font-medium text-destructive hover:bg-destructive/10 disabled:opacity-40"
                                        >
                                          Excluir
                                        </button>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                              {!route.closed && !selectedWeek.archived && (
                                <button
                                  type="button"
                                  onClick={() => openClientForm(route.id)}
                                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-md border border-dashed px-2 py-2 text-xs font-medium text-primary hover:bg-primary/5"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Adicionar cliente
                                </button>
                              )}
                            </div>
                          </div>
                          <div className="border-t bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
                            {route.closed ? "Rota fechada" : "Rota aberta"}
                          </div>
                        </article>
                      );
                    })}

                    {day.routes.length === 0 && (
                      <div className="rounded-lg border border-dashed p-5 text-center">
                        <Truck className="mx-auto h-6 w-6 text-muted-foreground/60" />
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
          </div>
        </>
      )}

      {!loading && !selectedWeek && (
        <div className="rounded-xl border border-dashed bg-card p-12 text-center">
          <CalendarDays className="mx-auto h-10 w-10 text-muted-foreground/50" />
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
              Todos os clientes, extras, motoristas, caminhão e demais dados
              permanecerão vinculados à rota. Somente o dia será alterado.
            </p>

            <div>
              <label className={labelClass}>Novo dia da rota *</label>
              <input
                type="date"
                required
                min={selectedWeek.startDate}
                max={addDays(selectedWeek.startDate, 4)}
                value={transferWholeRouteDate}
                onChange={(event) => setTransferWholeRouteDate(event.target.value)}
                className={fieldClass}
              />
              <p className="mt-1 text-xs text-muted-foreground">
                Escolha uma data de segunda a sexta dentro desta semana.
              </p>
            </div>

            <div className="flex justify-end gap-2 border-t pt-3">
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
    </div>
  );
}
