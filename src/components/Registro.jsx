import Explore from "./Explore";
import { useEffect, useState, useRef } from "react";
import { filtrar, fecha, csv, gravedad } from "../../lib/shared.mjs";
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
function Select({ label, value, set, options, icon: Icon }) {
  return (
    <label className={"select" + (value ? " active" : "")}>
      <Icon size={16} />
      {options.find((o) => o[0] === value)?.[1] || label}
      <ChevronDown size={15} />
      <select
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
      >
        <option value="">{label}</option>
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
    function shortcut(e) {
      if (
        e.key === "/" &&
        !["INPUT", "SELECT", "TEXTAREA"].includes(e.target.tagName) &&
        !e.ctrlKey &&
        !e.altKey &&
        !e.metaKey
      ) {
        e.preventDefault();
        search.current.focus();
      }
    }
    document.addEventListener("keydown", shortcut);
    return () => document.removeEventListener("keydown", shortcut);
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
  const names = rows.reduce(
    (map, c) => map.set(c.nombre, (map.get(c.nombre) || 0) + 1),
    new Map(),
  );
  const tabs = [
    ["", "Todas"],
    ["documentada", "Documentadas"],
    ["en_investigacion", "En investigación"],
    ["sin_confirmar", "Sin confirmar"],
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
        <div className="row tabs" role="group" aria-label="Categoría">
          <button aria-pressed={!seguridad} onClick={() => categoria(false)}>
            Filtraciones{" "}
            <span>{filtrar(rows, { q, riesgo, anio }).length}</span>
          </button>
          <button aria-pressed={seguridad} onClick={() => categoria(true)}>
            <b className="incidentTag">Incidente de seguridad</b>{" "}
            <span>{alertas.length}</span>
          </button>
        </div>
        <div className="filters">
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
            {orden === "nombre"
              ? "Nombre A–Z"
              : orden === "reciente"
                ? "Más recientes"
                : "Más antiguos"}
            <select
              aria-label="Orden"
              value={orden}
              onChange={(e) => setOrder(e.target.value)}
            >
              <option value="reciente">Más recientes</option>
              <option value="anterior">Más antiguos</option>
              <option value="nombre">Nombre A–Z</option>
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
      {list.length ? (
        <div className="caseList">
          <div className="grid head">
            <button
              onClick={() =>
                setOrder(orden === "reciente" ? "anterior" : "reciente")
              }
            >
              Fecha{" "}
              {orden === "anterior" ? (
                <ArrowUp size={15} />
              ) : (
                <ArrowDown size={15} />
              )}
            </button>
            <button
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
            <span>Gravedad potencial</span>
          </div>
          {visible.map((c) => (
            <a
              href={c.href ?? "/casos/" + c.id}
              className="grid item"
              key={c.id}
            >
              <time dateTime={c.fecha}>{fecha(c.fecha)}</time>
              <div className="who">
                <Entity nombre={c.nombre} />
                <div>
                  <strong>{c.nombre}</strong>
                  <span className="flagUpdate" data-update={c.id}>
                    {c.distintivo}
                  </span>
                  <small>{names.get(c.nombre) > 1 ? c.titulo : c.sector}</small>
                </div>
              </div>
              <div className="details">
                {seguridad ? (
                  <>
                    <span>{c.incidente.tipo}</span>
                    <div>
                      <b className="incidentTag">Incidente de seguridad</b>
                    </div>
                  </>
                ) : (
                  <>
                    <span>{c.datos.join(", ")}</span>
                    <div>
                      <span>{c.incidente.tipo} </span>
                      <Status c={c} tipo="incidente" /> · Filtración{" "}
                      <Status c={c} />
                    </div>
                  </>
                )}
              </div>
              <Risk c={c} />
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
          Un incidente confirmado puede afectar un servicio sin exponer datos.
          Abre la ficha para ver el alcance y las fuentes. La fecha corresponde
          al aviso o la publicación citada.{" "}
          <a href="/criterios">Ver criterios</a>
        </span>
      </div>
    </section>
  );
}
