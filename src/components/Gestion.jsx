import { useState, useEffect } from "react";
import {
  diasEC,
  fecha,
  gravedad,
  entidadSlug,
  clean,
} from "../../lib/shared.mjs";
import { Entity } from "./ui";
import { Plus } from "lucide-react";
import "../styles/gestion.css";

const nuevo = (fuente) => ({
  visible: false,
  version: 0,
  aviso: {
    nombre: "",
    grupo: "seguridad",
    sector: "Sector público",
    dia: diasEC(),
    tipo: "",
    titular: "",
    texto: "",
    fuentes: [{ medio: fuente?.origen ?? "", url: fuente?.url ?? "" }],
  },
});
export function GestionAvisos({ state, update, busy, start, fuente }) {
  const [edit, set] = useState(() => (fuente ? nuevo(fuente) : null)),
    [q, buscar] = useState("");
  const a = edit?.aviso;
  useEffect(() => {
    if (!edit) return;
    const prevenir = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", prevenir);
    return () => window.removeEventListener("beforeunload", prevenir);
  }, [!!edit]);
  function patch(p) {
    set({ ...edit, aviso: { ...a, ...p } });
  }
  function field(k, label, max, required = true) {
    const props = {
      required,
      maxLength: max,
      value: a[k] ?? "",
      onChange: (e) => patch({ [k]: e.target.value }),
    };
    return (
      <label>
        {label}
        {max > 200 ? <textarea rows={4} {...props} /> : <input {...props} />}
      </label>
    );
  }
  if (a)
    return (
      <form
        className="gestion panel"
        onSubmit={async (e) => {
          e.preventDefault();
          const aviso = {
            ...a,
            id:
              a.id ||
              entidadSlug(a.nombre + "-" + a.dia + "-" + a.tipo)
                .slice(0, 96)
                .replace(/-+$/, ""),
          };
          if (!aviso.riesgo) delete aviso.riesgo;
          if (
            await update(
              {
                accion: "aviso",
                aviso,
                version: edit.version,
                visible: edit.visible,
              },
              "Incidente guardado.",
            )
          )
            set(null);
        }}
      >
        <h2>{edit.version ? "Editar incidente" : "Nuevo incidente"}</h2>
        <div className="par">
          {field("nombre", "Entidad o servicio", 90)}
          {field("sector", "Sector", 60)}
          <label>
            Fecha del aviso
            <input
              type="date"
              required
              value={a.dia}
              max={diasEC()}
              onChange={(e) => patch({ dia: e.target.value })}
            />
          </label>
          <label>
            Sección
            <select
              value={a.grupo}
              onChange={(e) => patch({ grupo: e.target.value })}
            >
              <option value="seguridad">Seguridad y disponibilidad</option>
              <option value="revision">Posible exposición en revisión</option>
            </select>
          </label>
          {field("tipo", "Tipo de aviso", 70)}
          <label>
            Gravedad potencial
            <select
              value={a.riesgo ?? ""}
              onChange={(e) => patch({ riesgo: e.target.value })}
            >
              <option value="">Sin evaluar</option>
              {Object.entries(gravedad).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </div>
        {field("titular", "Titular de portada", 155)}
        {field("texto", "Qué se sabe", 1400)}
        {field("consejo", "Qué hacer (opcional)", 800, false)}
        <h3>Fuentes públicas</h3>
        {a.fuentes.map((f, i) => (
          <div className="par" key={i}>
            {["medio", "url"].map((k) => (
              <label key={k}>
                {k === "medio" ? "Medio" : "Enlace HTTPS"}
                <input
                  type={k === "url" ? "url" : "text"}
                  required
                  value={f[k]}
                  onChange={(e) =>
                    patch({
                      fuentes: a.fuentes.map((v, j) =>
                        i === j ? { ...v, [k]: e.target.value } : v,
                      ),
                    })
                  }
                />
              </label>
            ))}
            {a.fuentes.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  patch({ fuentes: a.fuentes.filter((_, j) => j !== i) })
                }
              >
                Quitar fuente {i + 1}
              </button>
            )}
          </div>
        ))}
        <button
          className="btn"
          type="button"
          disabled={a.fuentes.length >= 10}
          onClick={() =>
            patch({ fuentes: [...a.fuentes, { medio: "", url: "" }] })
          }
        >
          Añadir fuente
        </button>
        <label>
          Publicación
          <select
            value={String(edit.visible)}
            onChange={(e) =>
              set({ ...edit, visible: e.target.value === "true" })
            }
          >
            <option value="false">Borrador privado</option>
            <option value="true">Visible en el sitio</option>
          </select>
        </label>
        <div className="actions">
          <button className="btn primary" disabled={busy}>
            {edit.visible ? "Guardar y publicar" : "Guardar borrador"}
          </button>
          <button type="button" className="btn" onClick={() => set(null)}>
            Cancelar
          </button>
        </div>
      </form>
    );
  const registros = [
    ...state.avisos,
    ...state.casos.filter(
      (r) =>
        r.ficha.id === "codigo-postal-2026" &&
        r.ficha.filtracion === "sin_confirmar",
    ),
  ].sort((x, y) =>
    (y.aviso?.dia ?? y.ficha.fecha).localeCompare(
      x.aviso?.dia ?? x.ficha.fecha,
    ),
  );
  return (
    <section className="gestion">
      <div className="deskHead">
        <h2>Incidentes ({registros.length})</h2>
        <button className="btn primary" onClick={() => set(nuevo())}>
          <Plus size={16} />
          Nuevo incidente
        </button>
      </div>
      <input
        type="search"
        aria-label="Buscar incidente"
        placeholder="Buscar por entidad o título"
        value={q}
        onChange={(e) => buscar(e.target.value)}
      />
      {registros.map((r) => {
        const f = r.aviso ?? r.ficha;
        const titulo = f.titular ?? f.titulo;
        if (!clean(f.nombre + " " + titulo).includes(clean(q))) return null;
        const promovido =
          r.aviso && state.casos.some((c) => c.ficha.id === f.id && c.visible);
        return (
          <div key={f.id} className="linea">
            <Entity nombre={f.nombre} />
            <div>
              <b>{f.nombre}</b>
              <p>{titulo}</p>
              <small>
                {fecha(f.dia ?? f.fecha)} ·{" "}
                {promovido
                  ? "Convertido en ficha"
                  : r.visible
                    ? "Publicado"
                    : "Borrador"}
              </small>
            </div>
            <button
              className="btn"
              disabled={promovido}
              onClick={() => (r.aviso ? set(r) : start(r))}
            >
              Editar
            </button>
          </div>
        );
      })}
    </section>
  );
}
export function Moderacion({ state, update, busy, action }) {
  const [filtro, set] = useState(state.totales.pendiente ? "pendiente" : "aprobado");
  const [pagina, cambiar] = useState(0);
  const [lista, mostrar] = useState([]);
  const [error, avisar] = useState("");
  const total = state.totales[filtro] ?? 0;
  const actual = Math.min(pagina, Math.max(0, Math.ceil(total / 50) - 1));
  useEffect(() => {
    let activo = true;
    mostrar(null);
    avisar("");
    action({ accion: "comentarios", estado: filtro, pagina: actual })
      .then((rows) => {
        if (activo) mostrar(rows);
      })
      .catch((e) => {
        if (activo) avisar(e.message);
      });
    return () => {
      activo = false;
    };
  }, [state, filtro, actual, action]);
  return (
    <section className="gestion">
      <h2>Comentarios</h2>
      <p>
        Los pendientes solo aparecen en el panel. Revisa si contienen datos personales o publicidad antes de publicarlos.
      </p>
      <select
        aria-label="Estado del comentario"
        value={filtro}
        onChange={(e) => {
          cambiar(0);
          set(e.target.value);
        }}
      >
        {(state.totales.pendiente || filtro === "pendiente") && (
          <option value="pendiente">Pendientes de revisión ({state.totales.pendiente ?? 0})</option>
        )}
        <option value="aprobado">Publicados</option>
        <option value="rechazado">Ocultos</option>
      </select>
      {error && <p role="alert">{error}</p>}
      {lista?.length === 0 && <p>No hay comentarios en esta categoría.</p>}
      {lista?.map((c) => (
        <article className="panel" key={c.id}>
          <b>
            {c.alias} · {c.incidente}
          </b>
          <p>{c.texto}</p>
          <div className="actions">
            {["aprobado", "rechazado"]
              .filter((x) => x !== filtro)
              .map((estado) => (
                <button
                  className="btn"
                  key={estado}
                  disabled={busy}
                  onClick={() =>
                    update(
                      {
                        accion: "moderar",
                        id: c.id,
                        anterior: c.estado,
                        estado,
                      },
                      "Moderación guardada.",
                    )
                  }
                >
                  {estado === "aprobado" ? "Publicar" : "Ocultar"}
                </button>
              ))}
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                if (
                  confirm(
                    "¿Eliminar definitivamente este comentario? Esta acción no se puede deshacer.",
                  )
                )
                  update(
                    {
                      accion: "moderar",
                      id: c.id,
                      anterior: c.estado,
                      estado: "eliminar",
                    },
                    "Comentario eliminado.",
                  );
              }}
            >
              Eliminar
            </button>
          </div>
        </article>
      ))}
      {total > 50 && (
        <div className="actions">
          <button
            className="btn"
            disabled={!actual}
            onClick={() => cambiar(actual - 1)}
          >
            Anterior
          </button>
          <span>
            {actual + 1} de {Math.ceil(total / 50)}
          </span>
          <button
            className="btn"
            disabled={(actual + 1) * 50 >= total}
            onClick={() => cambiar(actual + 1)}
          >
            Siguiente
          </button>
        </div>
      )}
    </section>
  );
}
