"use client";
import { useState, useMemo } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { membersApi, Member } from "@/lib/api";
import { PAGINATION } from "@/lib/constants";
import { Plus, Search, Pencil, Trash2, Users } from "lucide-react";
import DataTable, { Column } from "@/components/DataTable";
import FormDialog from "@/components/FormDialog";
import { useConfirm } from "@/components/ConfirmDialog";
import { useToast } from "@/components/Toast";

// ── Form state ─────────────────────────────────────────────────────────────

const emptyForm = { name: "", email: "", phone: "", address: "" };
type MemberForm = typeof emptyForm;

// ── Validation ─────────────────────────────────────────────────────────────

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_RE = /^[0-9 +\-()\s]*$/;

function validateMemberForm(form: MemberForm): Record<string, string> {
  const errors: Record<string, string> = {};

  const name = form.name.trim();
  if (!name) errors.name = "Name is required.";
  else if (name.length > 255) errors.name = "Name cannot exceed 255 characters.";

  const email = form.email.trim();
  if (!email) errors.email = "Email is required.";
  else if (!EMAIL_RE.test(email)) errors.email = "Please enter a valid email address.";

  const phone = form.phone.trim();
  if (phone) {
    if (!PHONE_RE.test(phone)) errors.phone = "Phone contains invalid characters.";
    else if (phone.length > 30) errors.phone = "Phone cannot exceed 30 characters.";
  }

  return errors;
}

// ── Page ───────────────────────────────────────────────────────────────────

export default function MembersPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const toast = useToast();

  // Search + pagination
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState<number>(PAGINATION.DEFAULT_PAGE_SIZE);

  // Dialog state
  const [showForm, setShowForm] = useState(false);
  const [editMember, setEditMember] = useState<Member | null>(null);
  const [form, setForm] = useState<MemberForm>(emptyForm);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");

  // ── Data ──────────────────────────────────────────────────────────────────

  const { data: allMembers = [], isLoading } = useQuery({
    queryKey: ["members", search],
    queryFn: () => membersApi.list(search || undefined),
  });

  const paginatedMembers = useMemo(() => {
    const start = (page - 1) * pageSize;
    return allMembers.slice(start, start + pageSize);
  }, [allMembers, page, pageSize]);

  function handleSearchChange(value: string) {
    setSearch(value);
    setPage(1);
  }

  // ── Mutations ─────────────────────────────────────────────────────────────

  const createMutation = useMutation({
    mutationFn: membersApi.create,
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["members"] });
      toast(`"${m.name}" registered successfully.`, "success");
      closeForm();
    },
    onError: (e: any) =>
      setSubmitError(e.response?.data?.detail || "Failed to create member."),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: Partial<Member> }) =>
      membersApi.update(id, data),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["members"] });
      toast(`"${m.name}" updated successfully.`, "success");
      closeForm();
    },
    onError: (e: any) =>
      setSubmitError(e.response?.data?.detail || "Failed to update member."),
  });

  const deleteMutation = useMutation({
    mutationFn: membersApi.delete,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["members"] });
      toast("Member deleted.", "success");
    },
    onError: (e: any) =>
      toast(e.response?.data?.detail || "Failed to delete member.", "error"),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
      membersApi.update(id, { is_active }),
    onSuccess: (m) => {
      qc.invalidateQueries({ queryKey: ["members"] });
      toast(
        `${m.name} ${m.is_active ? "activated" : "deactivated"}.`,
        "info"
      );
    },
    onError: (e: any) =>
      toast(e.response?.data?.detail || "Failed to update status.", "error"),
  });

  // ── Dialog helpers ────────────────────────────────────────────────────────

  function openCreate() {
    setEditMember(null);
    setForm(emptyForm);
    setFieldErrors({});
    setSubmitError("");
    setShowForm(true);
  }

  function openEdit(m: Member) {
    setEditMember(m);
    setForm({
      name: m.name,
      email: m.email,
      phone: m.phone || "",
      address: m.address || "",
    });
    setFieldErrors({});
    setSubmitError("");
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditMember(null);
    setForm(emptyForm);
    setFieldErrors({});
    setSubmitError("");
  }

  // ── Form submit with client-side validation ───────────────────────────────

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors = validateMemberForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }
    setFieldErrors({});

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      address: form.address.trim() || undefined,
    };

    if (editMember) {
      updateMutation.mutate({ id: editMember.id, data: payload });
    } else {
      createMutation.mutate(payload as any);
    }
  }

  // ── Delete with confirm dialog ────────────────────────────────────────────

  async function handleDelete(m: Member) {
    const ok = await confirm({
      title: "Delete Member",
      message: `Are you sure you want to delete "${m.name}"? This cannot be undone.`,
      confirmLabel: "Delete",
    });
    if (ok) deleteMutation.mutate(m.id);
  }

  // ── Table columns ─────────────────────────────────────────────────────────

  const columns: Column<Member>[] = [
    {
      key: "name",
      header: "Name",
      render: (m) => <span className="font-medium text-gray-800">{m.name}</span>,
    },
    {
      key: "email",
      header: "Email",
      render: (m) => <span className="text-gray-600">{m.email}</span>,
    },
    {
      key: "phone",
      header: "Phone",
      render: (m) => <span className="text-gray-500">{m.phone || "—"}</span>,
    },
    {
      key: "joined",
      header: "Joined",
      render: (m) => (
        <span className="text-gray-400 text-xs">
          {new Date(m.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <button
          onClick={() =>
            toggleActiveMutation.mutate({ id: m.id, is_active: !m.is_active })
          }
          title={m.is_active ? "Click to deactivate" : "Click to activate"}
          className={`px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${
            m.is_active
              ? "bg-green-100 text-green-700 hover:bg-green-200"
              : "bg-gray-100 text-gray-500 hover:bg-gray-200"
          }`}
        >
          {m.is_active ? "Active" : "Inactive"}
        </button>
      ),
    },
    {
      key: "actions",
      header: "",
      render: (m) => (
        <div className="flex gap-2 justify-end">
          <button
            onClick={() => openEdit(m)}
            className="text-indigo-400 hover:text-indigo-600 transition-colors"
            title="Edit member"
            aria-label={`Edit ${m.name}`}
          >
            <Pencil size={15} />
          </button>
          <button
            onClick={() => handleDelete(m)}
            className="text-red-400 hover:text-red-600 transition-colors"
            title="Delete member"
            aria-label={`Delete ${m.name}`}
            disabled={deleteMutation.isPending}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ),
    },
  ];

  const isSaving = createMutation.isPending || updateMutation.isPending;
  const activeCount = allMembers.filter((m) => m.is_active).length;

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Members</h1>
          {!isLoading && (
            <p className="text-sm text-gray-400 mt-0.5">
              {allMembers.length} member{allMembers.length !== 1 ? "s" : ""} · {activeCount} active
            </p>
          )}
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
        >
          <Plus size={16} /> Add Member
        </button>
      </div>

      {/* Search */}
      <div className="relative mb-6">
        <Search
          size={16}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
        />
        <input
          type="text"
          placeholder="Search by name or email…"
          value={search}
          onChange={(e) => handleSearchChange(e.target.value)}
          className="input pl-9"
          aria-label="Search members"
        />
      </div>

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center gap-3 text-gray-400 py-12 justify-center">
          <span className="spinner" /> Loading members…
        </div>
      ) : allMembers.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center text-gray-400 gap-3">
          <Users size={48} className="text-gray-200" />
          <p className="text-lg font-medium">
            {search ? "No members match your search" : "No members yet"}
          </p>
          {!search && (
            <button
              onClick={openCreate}
              className="text-indigo-500 hover:underline text-sm"
            >
              Register your first member →
            </button>
          )}
        </div>
      ) : (
        <DataTable
          columns={columns}
          data={paginatedMembers}
          rowKey={(m) => m.id}
          page={page}
          pageSize={pageSize}
          total={allMembers.length}
          onPageChange={setPage}
          onPageSizeChange={(s) => { setPageSize(s); setPage(1); }}
        />
      )}

      {/* Create / Edit dialog */}
      <FormDialog
        title={editMember ? "Edit Member" : "Add Member"}
        open={showForm}
        onClose={closeForm}
        onSubmit={handleSubmit}
        submitLabel={editMember ? "Update Member" : "Add Member"}
        isSubmitting={isSaving}
        error={submitError}
      >
        {/* Name */}
        <div>
          <input
            type="text"
            placeholder="Full name *"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className={`input ${fieldErrors.name ? "border-red-400" : ""}`}
            aria-label="Full name"
          />
          {fieldErrors.name && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.name}</p>
          )}
        </div>

        {/* Email */}
        <div>
          <input
            type="email"
            placeholder="Email *"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className={`input ${fieldErrors.email ? "border-red-400" : ""}`}
            aria-label="Email"
          />
          {fieldErrors.email && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.email}</p>
          )}
        </div>

        {/* Phone */}
        <div>
          <input
            type="tel"
            placeholder="Phone (optional)"
            value={form.phone}
            onChange={(e) => setForm({ ...form, phone: e.target.value })}
            className={`input ${fieldErrors.phone ? "border-red-400" : ""}`}
            aria-label="Phone"
          />
          {fieldErrors.phone && (
            <p className="text-red-500 text-xs mt-1">{fieldErrors.phone}</p>
          )}
        </div>

        {/* Address */}
        <textarea
          placeholder="Address (optional)"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="input resize-none"
          rows={2}
          aria-label="Address"
        />
      </FormDialog>
    </div>
  );
}
