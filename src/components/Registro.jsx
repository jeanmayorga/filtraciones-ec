import Explore from "./Explore";
import { useEffect, useState, useRef } from "react";
import { filtrar, fecha, csv, gravedad, incidentes } from "../../lib/shared.mjs";
import {
  Search,
  ArrowRight,
  ArrowUpDown,
  ArrowDown,
  ArrowUp,
  Download,
  SlidersHorizontal,
  ChevronDown,
  CalendarDays,
  Shield,
  SearchX,
  X,
  Info,
} from "lucide-react";
import { Entity, Status, Risk } from "./ui";
const ordenes = {
  reciente: "Más recientes",
  anterior: "Más antiguos",
  nombre: "Nombre A–Z",
  mayor: "Mayor gravedad",
  menor: "Menor gravedad",
};

function Select({
  label,
  value,
  set,
  options,
  icon: Icon,
  defaultLabel = label,
}) {
  return (
    <label className={"select" + (value ? " active" : "")}>
      <Icon size={16} />
      {options.find((o) => o[0] === value)?.[1] || defaultLabel}
      <ChevronDown size={15} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{defaultLabel}</option>
        {options.map(([k, n]) => (
          <option value={k} key={k}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}
export default function Registro({ rows, counts, preview, avisos, inicial }) {
  const [seguridad, setSeguridad] = useState(inicial);
  const [expanded, toggle] = useState(inicial);
  const [q, setQ] = useState(""),
    [filtracion, setStatus] = useState(""),
    [incidente, setIncidente] = useState(""),
    [riesgo, setR] = useState(""),
    [anio, setA] = useState(""),
    [orden, setOrder] = useState("reciente");
  const search = useRef(null);
  const registry = useRef(null);
  function showResults() {
    if (registry.current?.getBoundingClientRect().top < 0)
      registry.current.scrollIntoView();
  }
  useEffect(() => {
    // El HTML ya está disponible mientras se carga el buscador.
    if (search.current?.value) setQ(search.current.value);
    const button = registry.current?.querySelector(".filterButton[data-pending]");
    if (button) {
      button.removeAttribute("data-pending");
      toggle((open) => !open);
    }
  }, []);
  function categoria(activa) {
    setSeguridad(activa);
    setStatus("");
    setIncidente("");
    const url = new URL(location.href);
    if (activa) url.searchParams.set("categoria", "incidente");
    else url.searchParams.delete("categoria");
    history.replaceState(history.state, "", url);
  }
  function clear() {
    categoria(false);
    setQ("");
    setStatus("");
    setIncidente("");
    setR("");
    setA("");
    setOrder("reciente");
  }
  const alertas = filtrar(avisos, { q, riesgo, anio, orden });
  const base = seguridad
      ? alertas
      : filtrar(rows, { q, riesgo, anio, orden, incidente }),
    list = base.filter((c) => !filtracion || filtracion === c.filtracion);
  useEffect(() => {
    if (!q.trim()) return;
    const timer = setTimeout(
      () => window.gtag?.("event", "registry_search"),
      900,
    );
    return () => clearTimeout(timer);
  }, [q]);
  function download() {
    window.gtag?.("event", "download_csv");
    const a = document.createElement("a");
    a.download = seguridad ? "incidentes-ec.csv" : "filtraciones-ec.csv";
    a.href = URL.createObjectURL(
      new Blob([csv(list)], { type: "text/csv;charset=utf-8;" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  const activeCount = [anio, incidente, riesgo, filtracion, seguridad].filter(
    Boolean,
  ).length;
  const visible =
    preview && !q.trim() && !activeCount && orden === "reciente"
      ? list.slice(0, 10)
      : list;
  const yr = [...new Set([...rows, ...avisos].map((c) => c.fecha.slice(0, 4)))]
    .sort()
    .reverse();
  const tabs = [
    ["", "Todas"],
    ["documentada", "Documentadas"],
    ["en_investigacion", "En investigación"],
    ["descartada_por_entidad", "Aclaraciones"],
  ].map(([key, name]) => [
    key,
    name,
    base.filter((c) => !key || key === c.filtracion).length,
  ]);
  return (
    <section
      ref={registry}
      className="registry"
      id="registro"
      aria-label="Registro de casos"
    >
      <div className="toolbar">
        <Explore active="filtraciones" counts={counts} preview={preview} />
        <div className="tools">
          <label className="search">
            <Search size={20} />
            <input
              ref={search}
              type="search"
              aria-label="Buscar entidad o dato"
              placeholder="Buscar entidad o dato…"
              maxLength={100}
              value={q}
              onChange={(e) => {
                showResults();
                setQ(e.target.value);
              }}
            />
            {!q && <kbd>/</kbd>}
          </label>
          <button
            className="filterButton"
            aria-expanded={expanded}
            aria-controls="caseFilters"
            onClick={() => {
              toggle(!expanded);
              requestAnimationFrame(showResults);
            }}
          >
            <SlidersHorizontal size={17} />
            Filtros{activeCount > 0 && " (" + activeCount + ")"}
          </button>
        </div>
      </div>
      <div id="caseFilters" hidden={!expanded}>
        <div className="filters">
          <Select
            label="Categoría"
            value={seguridad ? "incidente" : ""}
            set={(value) => categoria(value === "incidente")}
            icon={SlidersHorizontal}
            options={[
              ["incidente", "Incidentes y alertas (" + alertas.length + ")"],
            ]}
            defaultLabel="Filtraciones"
          />
          <Select
            label="Todos los años"
            value={anio}
            set={setA}
            options={yr.map((y) => [y, y])}
            icon={CalendarDays}
          />
          {!seguridad && (
            <Select
              label="Incidente"
              value={incidente}
              set={setIncidente}
              icon={Shield}
              options={[
                ["confirmado", "Confirmado"],
                ["sin_confirmar", "Sin confirmar"],
                ["descartado_por_entidad", "Descartado"],
              ]}
            />
          )}
          <Select
            label="Gravedad potencial"
            value={riesgo}
            set={setR}
            options={Object.entries(gravedad)}
            icon={SlidersHorizontal}
          />
        </div>
        {!seguridad && <div className="facetTitle">Filtración de datos</div>}
        <div
          className="row tabs"
          role="group"
          aria-label={
            seguridad
              ? "Ordenar incidentes"
              : "Filtrar por estado de la filtración de datos"
          }
        >
          {!seguridad &&
            tabs.map(([k, n, count]) => (
              <button
                key={k}
                aria-pressed={filtracion === k}
                onClick={() => setStatus(k)}
              >
                {n} <span>{count}</span>
              </button>
            ))}
          <label className="order">
            <ArrowUpDown size={15} />
            {ordenes[orden]}
            <select
              aria-label="Orden"
              value={orden}
              onChange={(e) => setOrder(e.target.value)}
            >
              {Object.entries(ordenes).map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="filterActions">
          <button onClick={clear}>Limpiar selección</button>
          <button className="export" disabled={!list.length} onClick={download}>
            <Download size={16} />
            Descargar CSV
          </button>
        </div>
      </div>
      <div className="sr" role="status">
        {list.length === 1 ? "1 resultado" : list.length + " resultados"}
      </div>
      {!seguridad && q.trim() && alertas.length > 0 && (
        <p>
          <button className="btn" onClick={() => { categoria(true); toggle(true); }}>
            Ver coincidencias en incidentes y alertas ({alertas.length})
          </button>
        </p>
      )}
      {list.length ? (
        <div className={seguridad ? "caseList avisos" : "caseList"}>
          <div className="grid head">
            <button
              aria-pressed={orden === "reciente" || orden === "anterior"}
              onClick={() =>
                setOrder(orden === "reciente" ? "anterior" : "reciente")
              }
            >
              Fecha{" "}
              {orden === "anterior" ? (
                <ArrowUp size={15} />
              ) : orden === "reciente" ? (
                <ArrowDown size={15} />
              ) : (
                <ArrowUpDown size={13} />
              )}
            </button>
            <button
              aria-pressed={orden === "nombre"}
              onClick={() =>
                setOrder(orden === "nombre" ? "reciente" : "nombre")
              }
            >
              Entidad{" "}
              {orden === "nombre" ? (
                <ArrowUp size={15} />
              ) : (
                <ArrowUpDown size={13} />
              )}
            </button>
            <span>{seguridad ? "Tipo de aviso" : "Datos mencionados"}</span>
            {!seguridad && <span>Filtración</span>}
            <button
              aria-pressed={orden === "mayor" || orden === "menor"}
              onClick={() => setOrder(orden === "mayor" ? "menor" : "mayor")}
            >
              Gravedad potencial
              {orden === "mayor" ? <ArrowDown size={15} /> :
                orden === "menor" ? <ArrowUp size={15} /> : <ArrowUpDown size={13} />}
            </button>
          </div>
          {visible.map((c) => (
            <a
              href={c.href ?? "/casos/" + c.id}
              className="grid item"
              key={c.id}
            >
              <div className="caseDate">
                <time dateTime={c.fecha}>{fecha(c.fecha)}</time>
                <span className="flagUpdate" data-update={c.id}>{c.distintivo}</span>
              </div>
              <div className="who">
                <Entity nombre={c.nombre} size={30} />
                <div>
                  <strong>{c.nombre}</strong>
                  <small>{c.sector}</small>
                </div>
              </div>
              <div className="details">
                {seguridad ? (
                  <>
                    <span>{c.incidente.tipo}</span>
                    <div>
                      <b className="incidentTag">{c.grupo === "revision" ? "Alerta sin verificar" : "Incidente de seguridad"}</b>
                    </div>
                  </>
                ) : (
                  <>
                    <span>{c.datos.join(", ")}</span>
                    <div>
                      {c.incidente.tipo} · Incidente {incidentes[c.incidente.estado].toLowerCase()}
                    </div>
                  </>
                )}
              </div>
              {!seguridad && (
                <div className="caseStatus">
                  <span className="mobileLabel">Filtración</span>
                  <Status c={c} />
                </div>
              )}
              <div className="caseRisk">
                <span className="mobileLabel">Gravedad potencial</span>
                <Risk c={c} />
              </div>
            </a>
          ))}
        </div>
      ) : (
        <div className="empty">
          <SearchX size={32} />
          <h3>No encontramos coincidencias</h3>
          <p>Prueba con otro nombre o cambia los filtros.</p>
          <button className="btn" onClick={clear}>
            Limpiar filtros
          </button>
        </div>
      )}
      {preview && !seguridad && (
        <div className="allCases">
          <a className="btn primary" href="/filtraciones">
            Ver todas las filtraciones <ArrowRight size={17} />
          </a>
        </div>
      )}
      <div className="under">
        <Info size={16} />
        <span>
          {!seguridad && <><a href="/incidentes">Consultar las alertas sin verificar</a>.{" "}</>}
          Un incidente confirmado puede afectar un servicio sin exponer datos.
          Abre la ficha para ver el alcance y las fuentes. La fecha corresponde
          al aviso o la publicación citada.{" "}
          <a href="/criterios">Ver criterios</a>
        </span>
      </div>
    </section>
  );
}
