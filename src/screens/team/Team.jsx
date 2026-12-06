// Team & roles (super admin only). Roles are a name + the sidebar pages they open; accounts are a
// person with a phone number, a 6-digit PIN and one role. An account signs in on this portal with
// phone + PIN ("Team" on the sign-in screen) and sees only its role's pages — the server refuses
// everything else.

import { useState } from "react";
import { KeyRound, Pencil, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from "@/components/admin/Toaster";
import { useConfirm } from "@/components/admin/useConfirm";
import { teamApi, useTeamMembers, useTeamMutation, useTeamRoles, useTeamSections } from "@/hooks/admin/useTeam";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import AdminLayout from "../AdminLayout";

const firstFieldError = (err) => {
  const fe = err?.response?.data?.details?.fieldErrors ?? err?.fieldErrors;
  const first = fe && Object.values(fe)[0];
  return first?.[0] ?? null;
};
const messageOf = (err) => firstFieldError(err) ?? err?.response?.data?.message ?? err?.message ?? "Something went wrong";

function Modal({ title, children, onClose }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl"
      >
        <h2 className="mb-4 text-lg font-bold">{title}</h2>
        {children}
      </div>
    </div>
  );
}

function RoleDialog({ role, sections, onClose }) {
  const toast = useToast();
  const [name, setName] = useState(role?.name ?? "");
  const [picked, setPicked] = useState(new Set(role?.sections ?? []));
  const [error, setError] = useState(null);
  const save = useTeamMutation(role ? teamApi.updateRole : teamApi.createRole);

  const groups = [];
  for (const s of sections) {
    const g = s.group ?? "Main";
    let bucket = groups.find((x) => x.name === g);
    if (!bucket) groups.push((bucket = { name: g, items: [] }));
    bucket.items.push(s);
  }
  const toggle = (key) =>
    setPicked((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) return setError("Enter a role name");
    if (!picked.size) return setError("Tick at least one page");
    try {
      await save.mutateAsync({ ...(role ? { id: role._id } : {}), name: name.trim(), sections: [...picked] });
      toast.success(role ? "Role updated." : "Role created.");
      onClose();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <Modal title={role ? `Edit ${role.name}` : "New role"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Role name
          <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Accounts, HR, Coupon desk" maxLength={80} autoFocus />
        </label>
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold">Pages this role can see</p>
            <button
              type="button"
              className="text-xs font-semibold text-brand-orange"
              onClick={() => setPicked(picked.size === sections.length ? new Set() : new Set(sections.map((s) => s.key)))}
            >
              {picked.size === sections.length ? "Clear all" : "Select all"}
            </button>
          </div>
          {groups.map((g) => (
            <fieldset key={g.name} className="mb-3">
              <legend className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{g.name}</legend>
              <div className="grid grid-cols-2 gap-1.5">
                {g.items.map((s) => (
                  <label
                    key={s.key}
                    className={cn(
                      "flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-sm",
                      picked.has(s.key) ? "border-brand-orange bg-brand-orange/5" : "border-brand-cream",
                    )}
                  >
                    <input type="checkbox" checked={picked.has(s.key)} onChange={() => toggle(s.key)} className="accent-[var(--brand-orange,#E8590C)]" />
                    {s.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
        {error ? <p role="alert" className="text-sm text-brand-maroon">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : role ? "Save role" : "Create role"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function MemberDialog({ member, roles, onClose }) {
  const toast = useToast();
  const editing = !!member;
  const [form, setForm] = useState({ name: member?.name ?? "", employeeId: member?.employeeId ?? "", phone: member?.phone ?? "", pin: "", roleId: member?.role?._id ?? "" });
  const [error, setError] = useState(null);
  const save = useTeamMutation(editing ? teamApi.updateMember : teamApi.createMember);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: k === "pin" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (form.name.trim().length < 2) return setError("Enter a name");
    const employeeId = form.employeeId.trim().toUpperCase();
    // Required for a new account; an older account without one may keep it empty when edited.
    if ((!editing || employeeId) && !/^[A-Z0-9-]{2,20}$/.test(employeeId)) {
      return setError("Enter the employee ID: 2 to 20 letters, numbers or dashes, e.g. YS001");
    }
    if (!editing && !/^\d{10}$/.test(form.phone.replace(/\D/g, "").slice(-10))) return setError("Enter a valid 10-digit mobile number");
    if (!editing && form.pin.length !== 6) return setError("The PIN must be exactly 6 digits");
    if (!form.roleId) return setError("Choose a role");
    try {
      await save.mutateAsync(
        editing
          ? { id: member._id, name: form.name.trim(), roleId: form.roleId, ...(employeeId ? { employeeId } : {}) }
          : { name: form.name.trim(), employeeId, phone: form.phone, pin: form.pin, roleId: form.roleId },
      );
      toast.success(editing ? "Account updated." : "Account created. Share the phone number and PIN with them.");
      onClose();
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <Modal title={editing ? `Edit ${member.name}` : "New team account"} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Name
          <Input value={form.name} onChange={set("name")} maxLength={80} autoFocus />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Employee ID
          <Input value={form.employeeId} onChange={set("employeeId")} maxLength={20} placeholder="e.g. YS001" className="uppercase" />
          <span className="text-xs font-normal text-muted-foreground">
            Unique. A business they refer enters this as its Reference ID on the seller application form.
          </span>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Phone number
          <Input value={form.phone} onChange={set("phone")} inputMode="tel" placeholder="10-digit mobile number" disabled={editing} />
        </label>
        {!editing ? (
          <label className="flex flex-col gap-1.5 text-sm font-semibold">
            6-digit PIN
            <Input value={form.pin} onChange={set("pin")} inputMode="numeric" maxLength={6} placeholder="••••••" className="tracking-[0.3em]" />
            <span className="text-xs font-normal text-muted-foreground">They sign in with this. You can reset it later; it can&rsquo;t be viewed again.</span>
          </label>
        ) : null}
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Role
          <select value={form.roleId} onChange={set("roleId")} className="h-10 rounded-lg border border-input bg-white px-2 text-sm font-normal">
            <option value="">Choose a role</option>
            {roles.map((r) => (
              <option key={r._id} value={r._id}>
                {r.name}
              </option>
            ))}
          </select>
        </label>
        {error ? <p role="alert" className="text-sm text-brand-maroon">{error}</p> : null}
        <div className="mt-1 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : editing ? "Save" : "Create account"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function ResetPinDialog({ member, onClose }) {
  const toast = useToast();
  const [pin, setPin] = useState("");
  const [error, setError] = useState(null);
  const save = useTeamMutation(teamApi.updateMember);
  async function submit(e) {
    e.preventDefault();
    if (pin.length !== 6) return setError("The PIN must be exactly 6 digits");
    try {
      await save.mutateAsync({ id: member._id, pin });
      toast.success(`New PIN set for ${member.name}.`);
      onClose();
    } catch (err) {
      setError(messageOf(err));
    }
  }
  return (
    <Modal title={`New PIN for ${member.name}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-3">
        <Input
          aria-label="New 6-digit PIN"
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          maxLength={6}
          placeholder="••••••"
          className="tracking-[0.3em]"
          autoFocus
        />
        <p className="text-xs text-muted-foreground">The old PIN stops working, and a lock from wrong PINs is cleared.</p>
        {error ? <p role="alert" className="text-sm text-brand-maroon">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Set PIN"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function Team() {
  const toast = useToast();
  const confirm = useConfirm();
  const sections = useTeamSections();
  const roles = useTeamRoles();
  const members = useTeamMembers();
  const [dialog, setDialog] = useState(null); // { kind: 'role'|'member'|'pin', item? }
  const updateMember = useTeamMutation(teamApi.updateMember);
  const removeMember = useTeamMutation(teamApi.deleteMember);
  const removeRole = useTeamMutation(teamApi.deleteRole);
  const labelOf = Object.fromEntries((sections.data ?? []).map((s) => [s.key, s.label]));
  const roleList = roles.data ?? [];

  return (
    <AdminLayout
      title="Team & roles"
      subtitle="Give your team their own sign-in (phone + 6-digit PIN) and choose which pages each role can see. Only you can manage this page."
    >
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h2 className="font-semibold">Roles</h2>
          <Button size="sm" onClick={() => setDialog({ kind: "role" })} disabled={!sections.data}>
            <Plus /> New role
          </Button>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {roleList.length === 0 && !roles.isLoading ? (
            <p className="text-sm text-muted-foreground">No roles yet. Create one, then add accounts to it.</p>
          ) : null}
          {roleList.map((r) => (
            <div key={r._id} className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-brand-cream px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {r.name}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    · {r.memberCount} account{r.memberCount === 1 ? "" : "s"}
                  </span>
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {r.sections.map((k) => (
                    <Badge key={k} variant="muted">
                      {labelOf[k] ?? k}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "role", item: r })} aria-label={`Edit ${r.name}`}>
                  <Pencil /> Edit
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  aria-label={`Delete ${r.name}`}
                  onClick={() =>
                    confirm.ask({
                      title: `Delete the ${r.name} role?`,
                      description: r.memberCount ? "Move its accounts to another role first." : "This can't be undone.",
                      confirmLabel: "Delete role",
                      tone: "danger",
                      onConfirm: () =>
                        removeRole.mutateAsync(r._id, { onSuccess: () => toast.success("Role deleted."), onError: (err) => toast.error(err, messageOf(err)) }),
                    })
                  }
                >
                  <Trash2 />
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-2">
          <h2 className="font-semibold">Team accounts</h2>
          <Button size="sm" onClick={() => setDialog({ kind: "member" })} disabled={!roleList.length} title={roleList.length ? undefined : "Create a role first"}>
            <Plus /> New account
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto p-0">
          <Table>
            <TableHeader>
              <TableRow className="border-brand-cream/60">
                <TableHead className="pl-6">Name</TableHead>
                <TableHead>Employee ID</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="pr-6 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(members.data ?? []).map((m) => (
                <TableRow key={m._id}>
                  <TableCell className="pl-6 font-semibold">{m.name}</TableCell>
                  <TableCell className="font-mono text-sm">{m.employeeId ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">{m.phone}</TableCell>
                  <TableCell>{m.role?.name ?? "—"}</TableCell>
                  <TableCell>
                    {!m.isActive ? <Badge variant="muted">Turned off</Badge> : m.locked ? <Badge variant="warn">Locked (wrong PINs)</Badge> : <Badge variant="ok">Active</Badge>}
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(m.createdAt)}</TableCell>
                  <TableCell className="pr-6">
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "member", item: m })} aria-label={`Edit ${m.name}`}>
                        <Pencil />
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => setDialog({ kind: "pin", item: m })} aria-label={`Reset PIN for ${m.name}`}>
                        <KeyRound /> PIN
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={updateMember.isPending}
                        onClick={() =>
                          updateMember.mutate(
                            { id: m._id, isActive: !m.isActive },
                            {
                              onSuccess: () => toast.success(m.isActive ? `${m.name} turned off and signed out.` : `${m.name} can sign in again.`),
                              onError: (err) => toast.error(err, messageOf(err)),
                            },
                          )
                        }
                      >
                        {m.isActive ? "Turn off" : "Turn on"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Delete ${m.name}`}
                        onClick={() =>
                          confirm.ask({
                            title: `Delete ${m.name}'s account?`,
                            description: "They're signed out and can't sign in again. This can't be undone — use Turn off to pause instead.",
                            confirmLabel: "Delete account",
                            tone: "danger",
                            onConfirm: () =>
                              removeMember.mutateAsync(m._id, { onSuccess: () => toast.success("Account deleted."), onError: (err) => toast.error(err, messageOf(err)) }),
                          })
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
              {!members.isLoading && !(members.data ?? []).length ? (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                    No team accounts yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {dialog?.kind === "role" ? <RoleDialog role={dialog.item} sections={sections.data ?? []} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "member" ? <MemberDialog member={dialog.item} roles={roleList} onClose={() => setDialog(null)} /> : null}
      {dialog?.kind === "pin" ? <ResetPinDialog member={dialog.item} onClose={() => setDialog(null)} /> : null}
      {confirm.dialog}
    </AdminLayout>
  );
}
