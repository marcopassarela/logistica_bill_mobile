"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import { Check, Loader2, ShieldCheck, Wifi } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MODULE_ACTIONS, PERMISSION_KEYS, PERMISSION_LABELS, type PermissionMap, permissionId } from "@/lib/permissions";

type UserRecord = { id: string; username: string; name: string; role: string; cargoUsuario: string | null; isActive: boolean; online: boolean; permissions: PermissionMap | null; lastSeenAt: string | null };
const roleLabel: Record<string, string> = { ADMIN: "Administrador", MANAGER: "Gestor", USER: "Usuário" };

export default function PainelPage() {
  const [users, setUsers] = useState<UserRecord[]>([]); const [selected, setSelected] = useState<UserRecord | null>(null); const [permissions, setPermissions] = useState<PermissionMap>({}); const [module, setModule] = useState<typeof PERMISSION_KEYS[number]>("carregamentos"); const [loading, setLoading] = useState(true); const [saving, setSaving] = useState(false); const [message, setMessage] = useState(""); const [error, setError] = useState("");
  const load = useCallback(async () => { setLoading(true); try { const r = await fetch("/api/users", { cache: "no-store" }); const d = await r.json(); if (!r.ok) throw new Error(d.error); setUsers(d.users || []); } catch (e) { setError(e instanceof Error ? e.message : "Não foi possível carregar o painel."); } finally { setLoading(false); } }, []);
  useEffect(() => {
    void load();
    const onDataChanged = (event: Event) => {
      const modules = (event as CustomEvent<{ modules?: string[] }>).detail?.modules ?? [];
      if (modules.includes("usuarios")) void load();
    };
    const onPresenceChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ userId: string; online: boolean; lastSeenAt?: string }>).detail;
      if (!detail?.userId) return;
      const updatePresence = (user: UserRecord): UserRecord => user.id === detail.userId ? { ...user, online: detail.online, lastSeenAt: detail.lastSeenAt ?? user.lastSeenAt } : user;
      setUsers((current) => current.map(updatePresence));
      setSelected((current) => current ? updatePresence(current) : current);
    };

    window.addEventListener("logistica:presence-changed", onPresenceChanged);
    window.addEventListener("logistica:data-changed", onDataChanged);
    return () => {
      window.removeEventListener("logistica:presence-changed", onPresenceChanged);
      window.removeEventListener("logistica:data-changed", onDataChanged);
    };
  }, [load]);
  function selectUser(user: UserRecord) { setSelected(user); setPermissions(user.permissions || {}); setMessage(""); setError(""); }
  async function save() { if (!selected) return; setSaving(true); try { const response = await fetch("/api/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: selected.id, permissions }) }); const data = await response.json(); if (!response.ok) throw new Error(data.error || "Não foi possível salvar."); setMessage("Permissões salvas. O usuário deve entrar novamente para aplicar a nova sessão."); await load(); } catch (e) { setError(e instanceof Error ? e.message : "Erro ao salvar permissões."); } finally { setSaving(false); } }
  async function toggle(user: UserRecord) { const r = await fetch("/api/users", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: user.id, isActive: !user.isActive }) }); const d = await r.json(); if (!r.ok) setError(d.error || "Não foi possível alterar o status."); else await load(); }
  return <div className="space-y-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
  <div>
    <h1 className="text-2xl font-bold tracking-tight">Painel</h1>
    <p className="text-muted-foreground">Controle de abas e botões por usuário.</p>
  </div>
  <Button asChild variant="outline">
    <Link href="/painel/entregas-concluidas">
      <ClipboardCheck className="mr-2 h-4 w-4" />
      Entregas concluídas
    </Link>
  </Button>
</div>{error && <p role="alert" className="text-sm text-destructive">{error}</p>}{false && message && <p role="status" className="text-sm text-green-600">{message}</p>}<div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]"><Card><CardHeader className="pb-3"><CardTitle className="text-base">Usuários</CardTitle><CardDescription className="text-xs">O ponto verde indica que está online.</CardDescription></CardHeader><CardContent className="space-y-1.5">{loading ? <Loader2 className="h-5 w-5 animate-spin" /> : users.map(user => <div key={user.id} className={`rounded-md border p-2 ${selected?.id === user.id ? "border-primary bg-accent" : ""}`}><button type="button" onClick={() => selectUser(user)} className="w-full text-left"><div className="flex items-center justify-between gap-2"><span className="truncate text-sm font-medium">{user.name}</span><span className={`h-2.5 w-2.5 shrink-0 rounded-full ${user.online ? "bg-green-500" : "bg-slate-300"}`} title={user.online ? "Online" : "Offline"} /></div><p className="truncate text-[11px] text-muted-foreground">@{user.username} - {user.cargoUsuario || roleLabel[user.role] || user.role}</p></button><div className="mt-1 flex items-center justify-between"><span className="text-[10px] text-muted-foreground">{user.online ? <Wifi className="inline h-3 w-3 text-green-600" /> : "Offline"} {user.isActive ? "Ativo" : "Inativo"}</span><Button type="button" variant="ghost" size="sm" className="h-6 px-1 text-[10px]" onClick={() => void toggle(user)}>{user.isActive ? "Desativar" : "Ativar"}</Button></div></div>)}</CardContent></Card><Card><CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><ShieldCheck className="h-4 w-4" /> Permissões {selected && `- ${selected.name}`}</CardTitle><CardDescription className="text-xs">Selecione uma aba e libere cada botão individualmente.</CardDescription></CardHeader><CardContent>{selected ? <>{selected.role === "ADMIN" && <p className="mb-3 rounded-md bg-emerald-50 p-2 text-xs text-emerald-700">Administradores possuem acesso total.</p>}<div className="mb-4 flex flex-wrap gap-1.5">{PERMISSION_KEYS.map(key => <Button key={key} type="button" size="sm" variant={module === key ? "default" : "outline"} className="h-7 text-xs" onClick={() => setModule(key)}>{PERMISSION_LABELS[key]}</Button>)}</div><div className="grid gap-2 sm:grid-cols-2">{Object.entries(MODULE_ACTIONS[module]).map(([action, label]) => { const id = permissionId(module, action); const checked = selected.role === "ADMIN" || permissions[id] === true; return <label key={id} className="flex cursor-pointer items-center gap-2 rounded-md border p-2 text-xs"><input type="checkbox" checked={checked} disabled={selected.role === "ADMIN"} onChange={e => setPermissions({ ...permissions, [id]: e.target.checked })} /><span>{label}</span>{checked && <Check className="ml-auto h-3.5 w-3.5 text-green-600" />}</label>; })}</div><Button className="mt-5" onClick={() => void save()} disabled={saving || selected.role === "ADMIN"}>{saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Salvar permissões</Button></> : <p className="text-sm text-muted-foreground">Selecione um usuário para configurar os acessos.</p>}</CardContent></Card></div></div>;
}
