import {
  ShieldAlert,
  MessagesSquare,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChartColumn,
  Eye,
  EyeOff,
  Inbox,
  KeyRound,
  LogOut,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { GestionAvisos, Moderacion } from "./Gestion";
import Vistas, { Presencia } from "./Vistas";
import { roles } from "../../lib/observatorio.mjs";
import { useState, useRef, useEffect, useCallback } from "react";
import {
  clean,
  fecha,
  diasEC,
  incidentes,
  filtraciones,
  grupo,
  gravedad,
} from "../../lib/shared.mjs";
import { External } from "./ui";
const source = { medio: "", titulo: "", url: "" };
const template = () => ({
  visible: false,
  version: 0,
  ficha: {
    id: "",
    nombre: "",
    titulo: "",
    fecha: diasEC(),
    sector: "",
    estado: "sin_confirmar",
    incidente: { tipo: "", estado: "sin_confirmar" },
    filtracion: "sin_confirmar",
    personasAfectadas: { total: null, nota: "" },
    riesgo: "",
    motivoGravedad: "",
    datos: [],
    detalle: "",
    resumen: "",
    alcance: "",
    accion: "",
    fuentes: [source],
    cronologia: [],
  },
});
const sections = [
  ["casos", "Fichas", BookOpen],
  ["avisos", "Incidentes", ShieldAlert],
  ["comentarios", "Comentarios", MessagesSquare],
  ["aportes", "Fuentes", Inbox],
  ["monitor", "Monitor", Radio],
  ["vistas", "Estadísticas", ChartColumn],
];
const anchors = [
  ["general", "Datos generales"],
  ["verificar", "Verificación"],
  ["contenido", "Contenido"],
  ["fuentes", "Fuentes"],
  ["analisis", "Análisis"],
  ["historia", "Cronología"],
  ["publicar", "Publicación"],
];

function Login({ children, busy, error, enter }) {
  const [reveal, setReveal] = useState(false);
  return (
    <div className="editorLogin">
      {children}
      <h1>Panel de edición</h1>
      <p>Ingresa tu clave para gestionar el registro.</p>
      <form
        method="post"
        onSubmit={(e) => {
          e.preventDefault();
          enter(new FormData(e.currentTarget).get("key").trim());
        }}
      >
        <label htmlFor="editorKey">Clave de edición</label>
        <div className="keyBox">
          <KeyRound size={18} aria-hidden="true" />
          <input
            id="editorKey"
            name="key"
            type={reveal ? "text" : "password"}
            required
            autoComplete="current-password"
            placeholder="Escribe tu clave"
          />
          <button
            type="button"
            aria-label={reveal ? "Ocultar clave" : "Mostrar clave"}
            onClick={() => setReveal(!reveal)}
          >
            {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        <button className="btn primary" disabled={busy}>
          {busy ? "Entrando…" : "Entrar"}
          <ArrowRight size={17} />
        </button>
      </form>
      <a href="/">
        <ArrowLeft size={15} />
        Volver al registro
      </a>
    </div>
  );
}

export default function Panel({ children }) {
  const [section, select] = useState("casos");
  const [fuente, setFuente] = useState(null);
  const [query, search] = useState("");
  const [filter, filterBy] = useState("");
  const original = useRef("");
  function start(record) {
    original.current = JSON.stringify(record);
    open(record);
    warn("");
    say("");
    window.scrollTo(0, 0);
  }
  function cancel() {
    if (dirty && !confirm("¿Descartar los cambios sin guardar?")) return;
    open(null);
    warn("");
    window.scrollTo(0, 0);
  }
  const key = useRef("");
  const [state, show] = useState(null),
    [edit, open] = useState(null),
    [error, warn] = useState(""),
    [busy, lock] = useState(false),
    [msg, say] = useState("");
  const dirty = !!edit && JSON.stringify(edit) !== original.current;
  useEffect(() => {
    if (!dirty) return;
    const prevent = (e) => {
      e.preventDefault();
      e.returnValue = true;
    };
    window.addEventListener("beforeunload", prevent);
    return () => window.removeEventListener("beforeunload", prevent);
  }, [dirty]);
  const action = useCallback(async (body) => {
    const r = await fetch("/api/editor", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + key.current,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    if (r.status === 401) {
      key.current = "";
      show(null);
      open(null);
    }
    const data = await r.json();
    if (!r.ok) throw Error(data.error);
    return data;
  }, []);
  async function update(body, message = "") {
    warn("");
    say("");
    lock(true);
    try {
      if (body) {
        const out = await action(body);
        if (body.accion === "monitor") {
          message =
            out.nuevos === 1
              ? "1 enlace nuevo en Fuentes."
              : out.nuevos + " enlaces nuevos en Fuentes.";
        }
      }
      const next = await action({ accion: "leer" });

      show(next);
      open(null);
      say(message);
      window.scrollTo(0, 0);
      return true;
    } catch (e) {
      warn(e.message);
    } finally {
      lock(false);
    }
  }
  const c = edit?.ficha;
  const incidente = c?.incidente ?? { tipo: "", estado: "sin_confirmar" };
  const personas = c?.personasAfectadas ?? { total: null, nota: "" };
  const analisis = c?.analisis ?? [];
  function patch(p) {
    open({ ...edit, ficha: { ...c, ...p } });
  }
  function item(k, i, p) {
    if (k === "fuentes" && "url" in p && c.fuentes[i].url) {
      const replace = (url) => (url === c.fuentes[i].url ? p.url : url);
      patch({
        fuentes: c.fuentes.map((v, j) => (i === j ? { ...v, ...p } : v)),
        analisis: analisis.map((b) => ({
          ...b,
          referencias: b.referencias.map(replace),
        })),
        cronologia: c.cronologia.map((h) => ({ ...h, url: replace(h.url) })),
      });
      return;
    }
    patch({ [k]: c[k].map((v, j) => (j === i ? { ...v, ...p } : v)) });
  }
  if (!state)
    return (
      <Login
        busy={busy}
        error={error}
        enter={(value) => {
          key.current = value;
          update();
        }}
      >
        {children}
      </Login>
    );
  if (!edit) {
    const drafts = state.casos.filter((o) => !o.visible).length;
    const matches = state.casos.filter(
      ({ ficha: f, visible }) =>
        (!filter || visible === (filter === "publica")) &&
        clean([f.nombre, f.titulo, f.id, f.sector].join(" ")).includes(
          clean(query.trim()),
        ),
    );
    return (
      <div className="desk">
        <header className="deskHead">
          <div>
            <span className="deskLabel">Acceso privado</span>
            <h1>Panel de edición</h1>
          </div>
          <div className="deskTools">
            <button
              className="btn"
              disabled={busy}
              title="Actualizar registro"
              aria-label="Actualizar registro"
              onClick={() => update(undefined, "Registro actualizado.")}
            >
              <RefreshCw size={16} />
            </button>
            <button
              className="btn"
              disabled={busy}
              onClick={() => {
                key.current = "";
                show(null);
                say("");
                warn("");
                select("casos");
                search("");
                filterBy("");
              }}
            >
              <LogOut size={16} />
              Salir
            </button>
            <button
              className="btn primary"
              disabled={busy}
              onClick={() => start(template())}
            >
              <Plus size={17} />
              Nuevo caso
            </button>
          </div>
        </header>
        <Presencia action={action} />
        <nav className="deskNav" aria-label="Secciones del editor">
          {sections.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-current={section === id ? "page" : undefined}
              onClick={() => {
                setFuente(null);
                select(id);
                warn("");
                say("");
              }}
            >
              <Icon size={17} />
              {label}
              {id === "comentarios" && (
                <span title="Pendientes de revisión">{state.totales.pendiente ?? 0}</span>
              )}
              {id === "aportes" && <span>{state.aportes.length}</span>}
            </button>
          ))}
        </nav>
        {error && <p role="alert">{error}</p>}
        {msg && <p role="status">{msg}</p>}
        {section === "avisos" && (
          <GestionAvisos {...{ state, update, busy, start, fuente }} />
        )}

        {section === "comentarios" && (
          <Moderacion {...{ state, update, busy, action }} />
        )}
        {section === "vistas" && <Vistas action={action} casos={state.casos} />}
        {section === "monitor" && (
          <section>
            <div className="deskHead">
              <h2>Monitor de noticias</h2>
              <button
                className="btn"
                onClick={() => update({ accion: "monitor" })}
                disabled={busy}
              >
                <Radio size={16} />
                {busy ? "Consultando…" : "Buscar noticias"}
              </button>
            </div>
            <p>
              Se ejecuta a las 07:30 y 14:30 de Ecuador continental. Los enlaces
              pasan por revisión antes de publicar.
            </p>
            <h3>Seguimiento de X · T3</h3>
            <p>
              Revisión diaria a las 08:00 de Ecuador continental. Los resultados
              se guardan en Fuentes.
            </p>
            {!state.monitorX.length && (
              <p>Sin revisiones registradas todavía.</p>
            )}
            {state.monitorX.map((x) => (
              <p key={x.cuenta}>
                @{x.cuenta} ·{" "}
                {new Date(x.ultima_consulta).toLocaleString("es-EC", {
                  timeZone: "America/Guayaquil",
                })}{" "}
                · {x.estado} · {x.nuevos} enlaces nuevos
              </p>
            ))}
            <details>
              <summary>Fuentes de consulta manual</summary>
              <p>
                Algunos portales restringen las consultas automáticas. Revisa
                directamente sus publicaciones cuando busques novedades.
              </p>
              <div className="actions">
                <External href="https://www.ecuavisa.com/tema/filtracion-de-datos-t110765">
                  Ecuavisa
                </External>
                <External href="https://www.lahora.com.ec/">La Hora</External>
                <External href="https://www.nestle.com.ec/es/media">
                  Nestlé Ecuador
                </External>
              </div>
            </details>
            {state.monitor ? (
              <>
                <p>
                  Última consulta el{" "}
                  {new Date(state.monitor.fecha).toLocaleString("es-EC", {
                    timeZone: "America/Guayaquil",
                  })}{" "}
                  · {state.monitor.nuevos} enlaces nuevos.
                  {state.monitor.repetidos != null && ` ${state.monitor.repetidos} coincidencias repetidas.`}
                </p>
                <details>
                  <summary>
                    Canales disponibles (
                    {
                      state.monitor.fuentes.filter((f) => f.detectados !== null)
                        .length
                    }
                    /{state.monitor.fuentes.length})
                  </summary>
                  {state.monitor.fuentes.map((f, i) => (
                    <div key={i} className="kv">
                      <span>{f.fuente}</span>
                      <b>
                        {f.detectados === null
                          ? f.motivo || "Sin respuesta"
                          : f.detectados + " encontrados" + (f.leidos == null ? "" : ` de ${f.leidos} leídos · ${f.intentos} intento(s)`)}
                      </b>
                    </div>
                  ))}
                </details>
              </>
            ) : (
              <p>
                Pulsa «Buscar noticias» para consultar las fuentes y guardar el
                primer informe de esta versión.
              </p>
            )}
          </section>
        )}
        {section === "aportes" && (
          <section>
            <h2>Fuentes pendientes ({state.aportes.length})</h2>
            {!state.aportes.length && <p>No hay aportes pendientes.</p>}
            {state.aportes.map((a) => (
              <div className="panel suggestion" key={a.id}>
                <b>
                  {a.origen} · {a.caso || "Nuevo caso"} ·{" "}
                  {new Date(a.creado).toLocaleDateString("es-EC", {
                    timeZone: "America/Guayaquil",
                  })}
                </b>
                <p>
                  <External href={a.url}>{a.url}</External>
                </p>
                {a.url.startsWith("https://news.google.com/") && (
                  <p>Localiza la publicación original y comprueba su contenido. Sustituye el enlace de Google News por la URL canónica del medio antes de publicar.</p>
                )}
                <div className="actions">
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() => {
                      const linked = state.casos.find(
                        (item) => item.ficha.id === a.caso,
                      );
                      const draft = linked
                        ? structuredClone(linked)
                        : template();
                      const f = { ...source, url: a.url };
                      if (!linked) draft.ficha.fuentes = [f];
                      else if (
                        !draft.ficha.fuentes.some((x) => x.url === a.url)
                      )
                        draft.ficha.fuentes.push(f);
                      start(draft);
                    }}
                  >
                    Preparar ficha
                  </button>
                  <button
                    className="btn"
                    onClick={() => {
                      setFuente(a);
                      select("avisos");
                    }}
                  >
                    Preparar incidente
                  </button>
                  <button
                    className="btn"
                    disabled={busy}
                    onClick={() =>
                      update({ accion: "revisar", id: a.id }, "Fuente revisada")
                    }
                  >
                    Marcar como revisada
                  </button>
                </div>
              </div>
            ))}
          </section>
        )}
        {section === "casos" && (
          <section>
            <div className="deskHead">
              <h2>Fichas y borradores</h2>
              <div className="deskSearch">
                <Search size={17} />
                <input
                  aria-label="Buscar fichas"
                  placeholder="Buscar entidad, título o sector"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                {query && (
                  <button
                    aria-label="Limpiar búsqueda"
                    onClick={() => search("")}
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <div className="deskFilters">
              {[
                ["", "Todas", state.casos.length],
                ["publica", "Públicas", state.casos.length - drafts],
                ["borrador", "Borradores", drafts],
              ].map(([id, label, n]) => (
                <button
                  key={id}
                  aria-pressed={filter === id}
                  onClick={() => filterBy(id)}
                >
                  {label} <b>{n}</b>
                </button>
              ))}
            </div>
            <div className="deskList">
              {matches.map((o) => (
                <div className="deskRow" key={o.ficha.id}>
                  <div>
                    <strong>{o.ficha.nombre}</strong>
                    <p>{o.ficha.titulo}</p>
                  </div>
                  <time dateTime={o.ficha.fecha}>{fecha(o.ficha.fecha)}</time>
                  <span className={o.visible ? "published" : "draft"}>
                    {o.visible ? "Pública" : "Borrador"}
                  </span>
                  <button
                    className="btn"
                    disabled={busy}
                    aria-label={
                      "Editar " + o.ficha.nombre + " · " + o.ficha.titulo
                    }
                    onClick={() => start(o)}
                  >
                    <Pencil size={15} />
                    Editar
                  </button>
                </div>
              ))}
              {!matches.length && (
                <p className="deskEmpty">
                  No hay fichas para esta selección.{" "}
                  <button
                    onClick={() => {
                      filterBy("");
                      search("");
                    }}
                  >
                    Limpiar filtros
                  </button>
                </p>
              )}
            </div>
          </section>
        )}
      </div>
    );
  }
  return (
    <div className="editorSheet">
      <button className="backDesk" disabled={busy} onClick={cancel}>
        <ArrowLeft size={16} />
        Volver al panel
      </button>
      <h1>{edit.version ? "Editar ficha" : "Nuevo caso"}</h1>
      <div className="sheetBody">
        <nav aria-label="Secciones de la ficha">
          {anchors.map(([id, label]) => (
            <a key={id} href={"#" + id}>
              {label}
            </a>
          ))}
        </nav>
        <form
          className="form sheetForm"
          onSubmit={(e) => {
            e.preventDefault();
            if (
              (edit.visible || edit.version > 0) &&
              !confirm(
                edit.visible
                  ? "¿Publicar esta versión?"
                  : "¿Guardar como borrador fuera del registro público?",
              )
            )
              return;
            update(
              {
                accion: "guardar",
                ...edit,
                ficha: {
                  ...c,
                  datos: c.datos.map((s) => s.trim()).filter(Boolean),
                },
              },
              "Cambios guardados.",
            );
          }}
        >
          <h2 id="general">Datos generales</h2>
          <label>
            Identificador de URL (ej. entidad-2026)
            <input
              required
              disabled={edit.version > 0}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={c.id}
              onChange={(e) => patch({ id: e.target.value })}
            />
          </label>
          {[
            ["nombre", "Nombre"],
            ["sector", "Sector"],
            ["titulo", "Título descriptivo"],
            ["fecha", "Fecha de referencia"],
          ].map(([k, t]) => (
            <label key={k}>
              {t}
              <input
                required
                type={k === "fecha" ? "date" : "text"}
                max={k === "fecha" ? diasEC() : undefined}
                value={c[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
          <h2 id="verificar">Verificación del caso</h2>
          <label>
            Tipo de incidente (p. ej. Ciberataque)
            <input
              required
              maxLength={60}
              value={incidente.tipo}
              onChange={(e) =>
                patch({ incidente: { ...incidente, tipo: e.target.value } })
              }
            />
          </label>
          <label>
            Estado del incidente
            <select
              required
              value={incidente.estado}
              onChange={(e) =>
                patch({ incidente: { ...incidente, estado: e.target.value } })
              }
            >
              {Object.entries(incidentes).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Filtración de datos
            <select
              required
              value={c.filtracion ?? ""}
              onChange={(e) =>
                patch({
                  filtracion: e.target.value,
                  estado: grupo(e.target.value),
                  personasAfectadas: { ...personas, total: null },
                })
              }
            >
              <option disabled value="">
                Selecciona el estado
              </option>
              {Object.entries(filtraciones).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          {c.filtracion === "documentada" && (
            <label>
              Total verificado de personas afectadas en Ecuador
              <input
                type="number"
                min="1"
                step="1"
                max="9007199254740991"
                placeholder="Deja vacío si solo hay cifras de cuentas o registros"
                value={personas.total ?? ""}
                onChange={(e) =>
                  patch({
                    personasAfectadas: {
                      ...personas,
                      total:
                        e.target.value === "" ? null : e.target.valueAsNumber,
                    },
                  })
                }
              />
            </label>
          )}
          <label>
            Personas afectadas y contexto de las cifras
            <textarea
              required
              maxLength={350}
              value={personas.nota}
              rows={3}
              onChange={(e) =>
                patch({
                  personasAfectadas: { ...personas, nota: e.target.value },
                })
              }
            />
          </label>
          <label>
            Gravedad potencial
            <select
              required
              value={c.riesgo}
              onChange={(e) => patch({ riesgo: e.target.value })}
            >
              <option value="">Selecciona el nivel</option>
              {Object.entries(gravedad).map(([k, t]) => (
                <option key={k} value={k}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label>
            Motivo de la gravedad potencial
            <textarea
              required
              maxLength={600}
              value={c.motivoGravedad ?? ""}
              onChange={(e) => patch({ motivoGravedad: e.target.value })}
            />
          </label>
          <h2 id="contenido">Contenido</h2>
          <label>
            Tipos de datos separados por comas
            <input
              required
              value={c.datos.join(",")}
              onChange={(e) => patch({ datos: e.target.value.split(",") })}
            />
          </label>
          {[
            ["detalle", "Categorías de datos en detalle"],
            ["resumen", "Qué se sabe"],
            ["alcance", "Límites de la evidencia y respuesta"],
            ["accion", "Recomendación"],
          ].map(([k, t]) => (
            <label key={k}>
              {t}
              <textarea
                required
                rows={3}
                value={c[k]}
                onChange={(e) => patch({ [k]: e.target.value })}
              />
            </label>
          ))}
          <h2 id="fuentes">Fuentes</h2>
          {c.fuentes.map((f, i) => (
            <div key={i} className="panel form">
              {[
                ["medio", "Medio o entidad"],
                ["titulo", "Descripción"],
                ["url", "URL pública (https)"],
              ].map(([k, t]) => (
                <label key={k}>
                  {t}
                  <input
                    type={k === "url" ? "url" : "text"}
                    required
                    value={f[k]}
                    onChange={(e) =>
                      item("fuentes", i, { [k]: e.target.value })
                    }
                  />
                </label>
              ))}
              {c.fuentes.length > 1 && (
                <button
                  type="button"
                  onClick={() =>
                    patch({
                      fuentes: c.fuentes.filter((_, j) => i !== j),
                      analisis: analisis.map((b) => ({
                        ...b,
                        referencias: b.referencias.filter(
                          (url) => url !== f.url,
                        ),
                      })),
                    })
                  }
                >
                  Quitar fuente
                </button>
              )}
            </div>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() => patch({ fuentes: [...c.fuentes, source] })}
          >
            Agregar fuente
          </button>
          <h2 id="analisis">Análisis y referencias</h2>
          {analisis.map((b, i) => (
            <div key={i} className="panel form">
              <label>
                Título del apartado
                <input
                  required
                  maxLength={130}
                  value={b.titulo}
                  onChange={(e) =>
                    item("analisis", i, { titulo: e.target.value })
                  }
                />
              </label>
              <label>
                Texto
                <textarea
                  required
                  maxLength={1200}
                  rows={5}
                  value={b.texto}
                  onChange={(e) =>
                    item("analisis", i, { texto: e.target.value })
                  }
                />
              </label>
              <fieldset className="referenceOptions">
                <legend>Elige al menos una fuente</legend>
                {c.fuentes.map((f, j) => (
                  <label key={j}>
                    <input
                      type="checkbox"
                      disabled={!f.url}
                      checked={b.referencias.includes(f.url)}
                      onChange={(e) =>
                        item("analisis", i, {
                          referencias: e.target.checked
                            ? [...b.referencias, f.url]
                            : b.referencias.filter((url) => url !== f.url),
                        })
                      }
                    />
                    {j + 1}. {f.medio} · {f.titulo}
                  </label>
                ))}
              </fieldset>
              <button
                type="button"
                onClick={() =>
                  patch({ analisis: analisis.filter((_, j) => j !== i) })
                }
              >
                Quitar apartado
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn"
            disabled={analisis.length >= 12}
            onClick={() =>
              patch({
                analisis: [
                  ...analisis,
                  { titulo: "", texto: "", referencias: [] },
                ],
              })
            }
          >
            Agregar apartado
          </button>
          <h2 id="historia">Cronología</h2>
          {c.cronologia.map((f, i) => (
            <div key={i} className="panel form">
              <label>
                Fecha
                <input
                  type="date"
                  required
                  value={f.fecha}
                  onChange={(e) =>
                    item("cronologia", i, { fecha: e.target.value })
                  }
                />
              </label>
              <fieldset>
                <legend>Seguimiento con respaldo de la fuente</legend>
                {Object.entries(roles).map(([key, label]) => (
                  <label key={key}>
                    <input
                      type="checkbox"
                      checked={f.roles?.includes(key) ?? false}
                      onChange={(event) =>
                        item("cronologia", i, {
                          roles: event.target.checked
                            ? [...(f.roles ?? []), key]
                            : f.roles.filter((k) => k !== key),
                        })
                      }
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              <label>
                Hecho
                <textarea
                  required
                  value={f.hecho}
                  onChange={(e) =>
                    item("cronologia", i, { hecho: e.target.value })
                  }
                />
              </label>
              <label>
                Fuente
                <select
                  required
                  value={c.fuentes.some((s) => s.url === f.url) ? f.url : ""}
                  onChange={(e) =>
                    item("cronologia", i, { url: e.target.value })
                  }
                >
                  <option value="">Seleccionar</option>
                  {c.fuentes.map((x, j) => (
                    <option key={j} value={x.url}>
                      {x.titulo}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() =>
                  patch({ cronologia: c.cronologia.filter((_, j) => i !== j) })
                }
              >
                Quitar evento
              </button>
            </div>
          ))}
          <button
            type="button"
            className="btn"
            onClick={() =>
              patch({
                cronologia: [
                  ...c.cronologia,
                  { fecha: c.fecha, hecho: "", url: c.fuentes[0].url },
                ],
              })
            }
          >
            Agregar evento
          </button>
          <h2 id="publicar">Publicación</h2>
          <label>
            Visibilidad
            <select
              value={edit.visible ? "publica" : "borrador"}
              onChange={(e) =>
                open({ ...edit, visible: e.target.value === "publica" })
              }
            >
              <option value="borrador">Borrador privado</option>
              <option value="publica">Pública</option>
            </select>
          </label>
          <p>
            Verifica fuentes, versiones y fechas. No publiques datos personales
            ni enlaces a material filtrado. Revisa los enlaces de la cronología
            si cambiaste una fuente.
          </p>
          <div className="sheetActions">
            {error && <p role="alert">{error}</p>}
            <button className="btn primary" disabled={busy}>
              {busy
                ? "Guardando…"
                : edit.visible
                  ? "Guardar y publicar"
                  : "Guardar borrador"}
            </button>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={cancel}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
