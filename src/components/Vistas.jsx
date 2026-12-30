import { useCallback, useEffect, useState } from "react";
const labels = {
  directo: "Directo o desconocido",
  interno: "Navegación interna",
  google: "Google",
  x: "X / Twitter",
  facebook: "Facebook",
  instagram: "Instagram",
  whatsapp: "WhatsApp",
  telegram: "Telegram",
  linkedin: "LinkedIn",
  otros: "Otros sitios",
};
function Serie({ titulo, datos, nombres = {} }) {
  const max = Math.max(1, ...(datos ?? []).map((x) => x.total));
  return (
    <div className="vistasSerie">
      <h3>{titulo}</h3>
      {!datos?.length && <p>Sin vistas registradas.</p>}
      {datos?.map(({ etiqueta, total }) => (
        <div className="vistasDato" key={etiqueta}>
          {etiqueta.startsWith("/casos/") || etiqueta.startsWith("/incidente/") ? (
            <a href={etiqueta}>{nombres[etiqueta] || etiqueta.split("/").at(-1)}</a>
          ) : (
            <span>{labels[etiqueta] || etiqueta}</span>
          )}
          <b>{total.toLocaleString("es-EC")}</b>
          <meter aria-label={etiqueta} min={0} max={max} value={total} />
        </div>
      ))}
    </div>
  );
}
function Tendencia({ horas, dias }) {
  const [daily, setDaily] = useState(false);
  const [selected, setSelected] = useState(null);
  const series = daily ? dias : horas;
  if (!series?.length) return null;
  const max = Math.max(1, ...series.map((x) => x.total));
  const point = series[selected] ?? series.at(-1);
  return (
    <div className="vistasSerie">
      <div className="deskHead">
        <h3>Evolución de vistas</h3>
        <div className="deskFilters">
          {["24 horas", "30 días"].map((label, i) => (
            <button
              key={label}
              aria-pressed={daily === !!i}
              onClick={() => {
                setDaily(!!i);
                setSelected(null);
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <p className="trendValue">
        {point.etiqueta} ·{" "}
        <b>
          {point.total.toLocaleString("es-EC")}{" "}
          {point.total === 1 ? "vista" : "vistas"}
        </b>
      </p>
      <div className="trendPlot" onMouseLeave={() => setSelected(null)}>
        {series.map(({ etiqueta, total }, i) => (
          <button
            key={etiqueta}
            aria-label={etiqueta + ", vistas: " + total}
            onFocus={() => setSelected(i)}
            onClick={() => setSelected(i)}
            onMouseEnter={() => setSelected(i)}
            aria-pressed={i === (selected ?? series.length - 1)}
          >
            <span style={{ height: (100 * total) / max + "%" }} />
          </button>
        ))}
      </div>
      <div className="trendLabels" aria-hidden="true">
        <span>{series[0].etiqueta}</span>
        <span>{series.at(-1).etiqueta}</span>
      </div>
    </div>
  );
}

export function Presencia({ action }) {
  const [total, setTotal] = useState();
  useEffect(() => {
    let active = true;
    async function refresh() {
      if (document.hidden) return;
      try {
        const result = await action({ accion: "presencia" });
        if (active) setTotal(result.total);
      } catch {
        if (active) setTotal(null);
      }
    }
    refresh();
    const timer = setInterval(refresh, 60000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [action]);
  return (
    <div className="presencia" role="status">
      <strong>{total?.toLocaleString("es-EC") ?? "—"}</strong>
      <div>
        <b>{total === 1 ? "Usuario en línea" : "Usuarios en línea"}</b>
        <p>
          {total === null
            ? "Dato no disponible"
            : "Estimación de los últimos 90 segundos"}
        </p>
      </div>
    </div>
  );
}

export default function Vistas({ action, casos }) {
  const [data, set] = useState(null),
    [loading, busy] = useState(false),
    [error, warn] = useState(false);
  const nombres = Object.fromEntries(
    casos
      .filter((c) => c.visible)
      .map(({ ficha: c }) => [
        (c.filtracion === "sin_confirmar" ? "/incidente/" : "/casos/") + c.id,
        c.nombre + " · " + c.titulo,
      ]),
  );
  const cargar = useCallback(async () => {
    busy(true);
    warn(false);
    try {
      set(await action({ accion: "vistas" }));
    } catch {
      warn(true);
    } finally {
      busy(false);
    }
  }, [action]);
  useEffect(() => {
    cargar();
  }, [cargar]);
  return (
    <section id="vistas">
      <h2>Páginas vistas</h2>
      <p>
        Cada carga visible cuenta una vez. Las recargas suman otra vista. No
        identificamos personas. Hora de Ecuador continental.
      </p>
      <button className="btn" disabled={loading} onClick={cargar}>
        {loading ? "Consultando…" : data ? "Actualizar vistas" : "Reintentar"}
      </button>
      {error && <p role="alert">No se pudieron consultar las vistas.</p>}
      {data && (
        <>
          <p role="status">
            Corte del {data.corte} · Se incluye el minuto en curso.
          </p>
          <div className="vistasTotales">
            {[
              ["cinco", "Últimos 5 min"],
              ["treinta", "Últimos 30 min"],
              ["hoy", "Hoy"],
              ["mes", "Este mes"],
            ].map(([key, text]) => (
              <div key={key}>
                <strong>{data.totales[key].toLocaleString("es-EC")}</strong>
                {text}
              </div>
            ))}
          </div>
          <Tendencia horas={data.horas} dias={data.dias} />
          <div className="vistasGrid">
            <Serie
              titulo="Casos más vistos · 30 días"
              datos={data.casos}
              nombres={nombres}
            />
            <Serie titulo="Procedencia · 30 días" datos={data.origenes} />
          </div>
          <details>
            <summary>Ver evolución por hora y día</summary>
            <div className="vistasGrid">
              <Serie titulo="Últimas 24 horas" datos={data.horas} />
              <Serie titulo="Últimos 30 días" datos={data.dias} />
            </div>
          </details>
        </>
      )}
    </section>
  );
}
