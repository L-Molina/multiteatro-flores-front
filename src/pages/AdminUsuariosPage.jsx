import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../api/client";
import Modal from "../components/ui/Modal";
import Toast from "../components/ui/Toast";
import useToast from "../hooks/useToast";
import useDocumentTitle from "../hooks/useDocumentTitle";

const ROLES_BACKEND = [
  { value: "CLIENTE", label: "Usuario común" },
  { value: "ADMIN", label: "Dueño de teatro" },
  { value: "SUPERADMIN", label: "Superadmin" },
];

const ROLE_LABEL = Object.fromEntries(
  ROLES_BACKEND.map((rol) => [rol.value, rol.label])
);

const ROLE_TONE = {
  CLIENTE:
    "bg-surface-dark border border-panel-border text-on-surface-muted",
  ADMIN: "bg-primary-container text-primary border border-primary/30",
  SUPERADMIN: "bg-tertiary-container text-tertiary border border-tertiary/30",
};

export default function AdminUsuariosPage() {
  useDocumentTitle("Usuarios y roles");
  const { message, tone, showToast } = useToast();

  const [usuarios, setUsuarios] = useState([]);
  const [teatros, setTeatros] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");

  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ rol: "CLIENTE", teatroId: "" });
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const cargar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [listaUsuarios, listaTeatros] = await Promise.all([
        api.get("/usuarios"),
        api.get("/teatros", { auth: false }),
      ]);
      setUsuarios(listaUsuarios || []);
      setTeatros(listaTeatros || []);
    } catch (err) {
      setError(err?.message || "No pudimos cargar los usuarios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const teatroDe = useCallback(
    (usuario) =>
      teatros.find(
        (teatro) => Number(teatro.admin?.id) === Number(usuario.id)
      ) || null,
    [teatros]
  );

  const filtrados = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return usuarios;
    return usuarios.filter((usuario) => {
      const teatro = teatroDe(usuario);
      return `${usuario.nombre} ${usuario.email} ${
        ROLE_LABEL[usuario.rol] || usuario.rol
      } ${teatro?.nombre || ""}`
        .toLowerCase()
        .includes(term);
    });
  }, [usuarios, search, teatroDe]);

  const resumen = useMemo(() => {
    const admins = usuarios.filter((usuario) => usuario.rol === "ADMIN").length;
    const superadmins = usuarios.filter(
      (usuario) => usuario.rol === "SUPERADMIN"
    ).length;
    return { admins, superadmins };
  }, [usuarios]);

  const abrirEdicion = (usuario) => {
    const teatro = teatroDe(usuario);
    setEditing(usuario);
    setForm({
      rol: usuario.rol,
      teatroId: teatro ? String(teatro.id) : "",
    });
    setFormError("");
  };

  const guardar = async (event) => {
    event.preventDefault();
    if (!editing || saving) return;
    if (form.rol === "ADMIN" && !form.teatroId) {
      setFormError("Elegí el teatro que va a administrar este usuario.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      await api.put(`/usuarios/${editing.id}`, {
        nombre: editing.nombre,
        email: editing.email,
        rol: form.rol,
        teatroId: form.rol === "ADMIN" ? Number(form.teatroId) : null,
      });
      await cargar();
      setEditing(null);
      showToast(`Rol de ${editing.nombre} actualizado correctamente.`);
    } catch (err) {
      setFormError(err?.message || "No pudimos actualizar el usuario.");
    } finally {
      setSaving(false);
    }
  };

  const teatroSeleccionado = teatros.find(
    (teatro) => String(teatro.id) === String(form.teatroId)
  );
  const otroAdmin =
    editing && teatroSeleccionado?.admin
      ? Number(teatroSeleccionado.admin.id) !== Number(editing.id)
        ? usuarios.find(
            (usuario) => usuario.id === teatroSeleccionado.admin.id
          )
        : null
      : null;

  return (
    <div className="w-full px-4 md:px-8 py-8 flex flex-col gap-8 max-w-[1400px] mx-auto">
      <section className="flex flex-col gap-6">
        <div className="flex items-center gap-2 text-secondary">
          <span className="material-symbols-outlined text-[1.2rem]">
            manage_accounts
          </span>
          <span className="text-xs uppercase tracking-wider font-bold">
            Administración de accesos
          </span>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-2 border-b border-panel-border/60">
          <div className="flex flex-col gap-1.5 max-w-3xl">
            <h1 className="text-2xl md:text-3xl font-bold text-on-surface tracking-tight">
              Usuarios, roles y teatros asignados
            </h1>
          </div>
        </div>
      </section>

      <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 rounded-xl bg-surface-card border border-panel-border shadow-sm">
        <div className="relative flex-1 min-w-[240px]">
          <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-muted text-[1.2rem]">
            search
          </span>
          <input
            className="w-full pl-10 pr-4 py-2.5 rounded-lg bg-surface-dark border border-panel-border text-xs text-on-surface placeholder:text-on-surface-muted/60 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary transition-all"
            placeholder="Buscar por nombre, email, rol o teatro..."
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar usuarios"
          />
        </div>
        <button
          type="button"
          onClick={cargar}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-surface-dark border border-panel-border hover:bg-surface-elevated text-on-surface text-xs font-semibold transition-colors"
        >
          <span className="material-symbols-outlined text-[1.15rem]">
            refresh
          </span>
          Actualizar
        </button>
      </section>

      {error ? (
        <p
          className="text-xs text-tertiary bg-tertiary-container/30 border border-tertiary/40 rounded-lg px-3 py-2"
          role="alert"
        >
          {error}
        </p>
      ) : null}

      <section className="hidden lg:block w-full overflow-x-auto rounded-xl bg-surface-card border border-panel-border shadow-lg">
        <table className="w-full text-left border-collapse min-w-[760px]">
          <thead>
            <tr className="bg-surface-dark/80 border-b border-panel-border text-on-surface-muted text-[0.7rem] uppercase tracking-wider font-semibold">
              <th className="py-3 px-4">Usuario</th>
              <th className="py-3 px-4">Rol</th>
              <th className="py-3 px-4">Teatro asignado</th>
              <th className="py-3 px-4 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-panel-border/60 text-xs">
            {loading ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-on-surface-muted">
                  Cargando usuarios…
                </td>
              </tr>
            ) : null}
            {!loading && !filtrados.length ? (
              <tr>
                <td colSpan={4} className="py-10 text-center text-on-surface-muted">
                  No encontramos usuarios con ese criterio.
                </td>
              </tr>
            ) : null}
            {!loading
              ? filtrados.map((usuario) => {
                  const teatro = teatroDe(usuario);
                  return (
                    <tr
                      key={usuario.id}
                      className="hover:bg-surface-elevated/40 transition-colors"
                    >
                      <td className="py-3.5 px-4">
                        <div className="flex flex-col">
                          <span className="text-sm text-on-surface font-semibold">
                            {usuario.nombre}
                          </span>
                          <span className="text-xs text-on-surface-muted">
                            {usuario.email}
                          </span>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded text-[0.65rem] uppercase font-bold ${
                            ROLE_TONE[usuario.rol] || ROLE_TONE.CLIENTE
                          }`}
                        >
                          {ROLE_LABEL[usuario.rol] || usuario.rol}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        {teatro ? (
                          <span className="text-on-surface">
                            {teatro.nombre}
                          </span>
                        ) : (
                          <span className="text-on-surface-muted">N/A</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => abrirEdicion(usuario)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface-dark border border-panel-border hover:bg-secondary hover:text-[#071510] text-on-surface-muted text-[11px] font-semibold transition-colors"
                        >
                          <span className="material-symbols-outlined text-[1rem]">
                            edit
                          </span>
                          Asignar
                        </button>
                      </td>
                    </tr>
                  );
                })
              : null}
          </tbody>
        </table>
      </section>

      <div className="lg:hidden flex flex-col gap-3">
        {loading ? (
          <p className="py-8 px-4 text-center text-on-surface-muted text-sm rounded-xl bg-surface-card border border-panel-border">
            Cargando usuarios…
          </p>
        ) : null}
        {!loading
          ? filtrados.map((usuario) => {
              const teatro = teatroDe(usuario);
              return (
                <article
                  key={usuario.id}
                  className="rounded-xl border border-panel-border bg-surface-card p-4 flex flex-col gap-3"
                >
                  <div className="flex flex-col min-w-0 gap-1">
                    <span className="text-sm font-semibold text-on-surface break-words">
                      {usuario.nombre}
                    </span>
                    <span className="text-xs text-on-surface-muted break-all">
                      {usuario.email}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                      <span
                        className={`inline-flex whitespace-nowrap px-2 py-0.5 rounded text-[0.65rem] uppercase font-bold ${
                          ROLE_TONE[usuario.rol] || ROLE_TONE.CLIENTE
                        }`}
                      >
                        {ROLE_LABEL[usuario.rol] || usuario.rol}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col gap-0.5 text-xs">
                    <span className="text-[0.65rem] uppercase tracking-wider font-semibold text-outline">
                      Teatro asignado
                    </span>
                    {teatro ? (
                      <span className="text-on-surface">{teatro.nombre}</span>
                    ) : (
                      <span className="text-on-surface-muted">N/A</span>
                    )}
                  </div>

                  <div className="flex items-center pt-3 border-t border-panel-border/60">
                    <button
                      type="button"
                      onClick={() => abrirEdicion(usuario)}
                      className="w-full inline-flex items-center justify-center gap-1.5 min-h-10 px-3 rounded-lg bg-surface-dark border border-panel-border hover:bg-secondary hover:text-[#071510] text-on-surface-muted text-[0.7rem] font-bold uppercase tracking-wider transition-colors"
                    >
                      <span className="material-symbols-outlined text-[1.1rem]">
                        edit
                      </span>
                      Asignar
                    </button>
                  </div>
                </article>
              );
            })
          : null}
        {!loading && !filtrados.length ? (
          <p className="py-8 px-4 text-center text-on-surface-muted text-sm rounded-xl bg-surface-card border border-panel-border">
            No encontramos usuarios con ese criterio.
          </p>
        ) : null}
      </div>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Asignar rol y teatro"
        description="El cambio se aplica sobre la cuenta existente; la contraseña no se modifica."
        labelledBy="usuario-modal-title"
      >
        {editing ? (
          <form className="flex flex-col gap-3.5" onSubmit={guardar} noValidate>
            <div className="rounded-lg border border-panel-border bg-surface-dark p-3">
              <p className="text-sm font-bold text-on-surface">
                {editing.nombre}
              </p>
              <p className="text-xs text-on-surface-muted">{editing.email}</p>
            </div>

            <div className="admin-field">
              <label className="admin-label" htmlFor="usuario-rol">
                Rol
              </label>
              <select
                id="usuario-rol"
                className="admin-input"
                value={form.rol}
                onChange={(event) => {
                  const rol = event.target.value;
                  setForm((prev) => ({
                    ...prev,
                    rol,
                    ...(rol !== "ADMIN" ? { teatroId: "" } : {}),
                  }));
                  setFormError("");
                }}
              >
                {ROLES_BACKEND.map((rol) => (
                  <option key={rol.value} value={rol.value}>
                    {rol.label}
                  </option>
                ))}
              </select>
            </div>

            {form.rol === "ADMIN" ? (
              <div className="admin-field">
                <label className="admin-label" htmlFor="usuario-teatro">
                  Teatro que administra
                </label>
                <select
                  id="usuario-teatro"
                  className="admin-input"
                  value={form.teatroId}
                  onChange={(event) => {
                    setForm((prev) => ({
                      ...prev,
                      teatroId: event.target.value,
                    }));
                    setFormError("");
                  }}
                >
                  <option value="">Seleccioná un teatro...</option>
                  {teatros.map((teatro) => (
                    <option key={teatro.id} value={teatro.id}>
                      {teatro.nombre}
                    </option>
                  ))}
                </select>
                {otroAdmin ? (
                  <p className="text-[11px] text-primary mt-1">
                    Hoy este teatro está asignado a {otroAdmin.nombre}. Al
                    guardar, se reasigna a {editing.nombre}.
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="text-[11px] text-on-surface-muted rounded-lg border border-panel-border bg-surface-dark px-3 py-2">
                {form.rol === "SUPERADMIN"
                  ? "El Superadmin tiene acceso total y no queda asociado a un teatro."
                  : "El usuario común compra entradas y ve solo sus propias compras."}
              </p>
            )}

            {formError ? (
              <p
                className="text-xs text-tertiary bg-tertiary-container/30 border border-tertiary/40 rounded-lg px-3 py-2"
                role="alert"
              >
                {formError}
              </p>
            ) : null}

            <div className="flex items-center justify-end gap-2 pt-4 mt-2 border-t border-panel-border">
              <button
                type="button"
                className="admin-btn-ghost"
                onClick={() => setEditing(null)}
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="admin-btn-primary"
                disabled={saving}
              >
                <span className="material-symbols-outlined text-base">
                  {saving ? "hourglass_top" : "save"}
                </span>
                {saving ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>
        ) : null}
      </Modal>

      <Toast message={message} tone={tone} />
    </div>
  );
}
