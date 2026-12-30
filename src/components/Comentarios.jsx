import { useEffect, useRef, useState } from "react";
import { CircleCheck, MessageCircle, Send, UserRound } from "lucide-react";
import "../styles/gestion.css";

const colores = [
  ["#dceaff", "#214d97"],
  ["#d3f3e7", "#126049"],
  ["#ffe4cf", "#8f4213"],
  ["#eae2ff", "#603e9b"],
  ["#ffdfeb", "#95365a"],
  ["#d7f1f7", "#14586a"],
];

function Avatar({ alias }) {
  const nombre = alias.trim().normalize("NFC");
  const partes = nombre.split(/[ _-]+/).filter(Boolean);
  const iniciales = (partes.length > 1 ? [partes[0], partes.at(-1)] : partes)
    .map((parte) => Array.from(parte)[0])
    .join("")
    .toLocaleUpperCase("es");
  let tono = 0;
  for (const letra of nombre.toLocaleLowerCase("es"))
    tono = (tono * 31 + letra.codePointAt(0)) % colores.length;
  const [backgroundColor, color] = colores[tono];
  return (
    <span
      aria-hidden="true"
      className="avatarComentario"
      style={iniciales ? { backgroundColor, color } : undefined}
    >
      {iniciales || <UserRound size={16} />}
    </span>
  );
}

const fechaComentario = new Intl.DateTimeFormat("es-EC", {
  timeZone: "America/Guayaquil",
  dateStyle: "medium",
  timeStyle: "short",
});

let carga;
function cargarTurnstile() {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return (carga ??= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.onload = () => resolve(window.turnstile);
    script.onerror = () => {
      carga = null;
      script.remove();
      reject(Error());
    };
    document.head.append(script);
  }));
}

export default function Comentarios({ id, siteKey, nombre }) {
  const contenedor = useRef(null);
  const widget = useRef(null);
  const [activo, activar] = useState(false);
  const [token, guardarToken] = useState("");
  useEffect(() => {
    if (!siteKey || !activo) return;
    let vivo = true;
    const fallo = () => {
      if (!vivo) return;
      guardarToken("");
      warn(
        "No se pudo completar la verificación. Revisa tu conexión y recarga la página.",
      );
    };
    cargarTurnstile()
      .then((api) => {
        if (!vivo) return;
        widget.current = api.render(contenedor.current, {
          sitekey: siteKey,
          action: "comentario",
          size: "flexible",
          language: "es",
          "response-field": false,
          callback: (valor) => {
            if (vivo) {
              guardarToken(valor);
              warn("");
            }
          },
          "expired-callback": () => guardarToken(""),
          "error-callback": fallo,
        });
      })
      .catch(fallo);
    return () => {
      vivo = false;
      if (widget.current != null) window.turnstile.remove(widget.current);
      widget.current = null;
    };
  }, [siteKey, activo]);
  const [lista, setLista] = useState([]);
  const [alias, setAlias] = useState("");
  const [busy, lock] = useState(false);
  const [mensaje, say] = useState("");
  const [error, warn] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/comentarios?incidente=" + encodeURIComponent(id), {
      signal: controller.signal,
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then((rows) =>
        setLista((prev) =>
          [
            ...prev,
            ...rows.filter((row) => !prev.some((c) => c.id === row.id)),
          ].slice(0, 50),
        ),
      )
      .catch(() => {
        if (!controller.signal.aborted)
          warn("No se pudieron cargar los comentarios anteriores.");
      });
    return () => controller.abort();
  }, [id]);
  async function enviar(e) {
    e.preventDefault();
    if (busy || (siteKey && !token)) return;
    const form = e.currentTarget;
    lock(true);
    say("");
    warn("");
    try {
      const r = await fetch("/api/comentarios", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...Object.fromEntries(new FormData(form)),
          incidente: id,
          token,
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        warn(data.error);
        return;
      }
      const pendiente = r.status === 202;
      if (!pendiente) {
        setLista((prev) =>
          [data, ...prev.filter((c) => c.id !== data.id)].slice(0, 50),
        );
      }
      form.reset();
      setAlias("");
      say(
        pendiente
          ? "Recibimos tu comentario. Quedará en revisión antes de publicarse."
          : "Comentario publicado",
      );
    } catch {
      warn(
        "No pudimos confirmar la publicación. Recarga antes de volver a intentarlo.",
      );
    } finally {
      lock(false);
      if (widget.current != null) {
        guardarToken("");
        window.turnstile.reset(widget.current);
      }
    }
  }
  const formulario = (
    <form
      method="post"
      action="/api/comentarios"
      className="gestion"
      onSubmit={enviar}
      onFocus={() => activar(true)}
    >
      <div>
        <h3>
          <MessageCircle size={21} aria-hidden="true" /> ¿Qué piensas de esto?
        </h3>
        <p>
          Comparte tu experiencia o deja una pregunta. Solo necesitas un alias.
        </p>
      </div>
      <textarea
        aria-label="Comentario"
        name="texto"
        rows={3}
        placeholder="Escribe tu comentario…"
        required
        maxLength={600}
      />
      <input name="website" hidden tabIndex="-1" autoComplete="off" />
      {siteKey && <div ref={contenedor} />}
      <div className="enviarComentario">
        <label className="aliasComentario">
          <Avatar alias={alias} />
          <input
            aria-label="Alias"
            name="alias"
            value={alias}
            onChange={(e) => setAlias(e.target.value)}
            placeholder="Tu alias, por ejemplo Colibrí"
            required
            maxLength={35}
            autoComplete="off"
          />
        </label>
        <button
          disabled={busy || Boolean(siteKey && !token)}
          className="btn primary"
        >
          <Send size={16} aria-hidden="true" />
          {busy ? "Enviando…" : "Enviar comentario"}
        </button>
      </div>
      <small>
        {siteKey
          ? "Algunos comentarios pasan por revisión."
          : "Revisamos tu comentario antes de publicarlo."}{" "}
        Tu alias será público. Evita datos personales y enlaces.
      </small>
      {mensaje && (
        <div role="status">
          <CircleCheck size={16} aria-hidden="true" />
          {mensaje}
        </div>
      )}
      {!nombre && error && <div role="alert">{error}</div>}
    </form>
  );
  const Titulo = nombre ? "h2" : "h3";
  const conversacion = (nombre || lista.length > 0) && (
    <div className="conversacion">
      <Titulo>
        Comentarios{" "}
        {lista.length > 0 && lista.length < 50 && <span>{lista.length}</span>}
      </Titulo>
      <ul>
        {lista.map((c) => (
          <li className="respuesta" key={c.id}>
            <Avatar alias={c.alias} />
            <div>
              <div className="autorComentario">
                <strong>{c.alias}</strong>
                <time dateTime={c.creado}>
                  {fechaComentario.format(new Date(c.creado))}
                </time>
              </div>
              <p>{c.texto}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
  if (!nombre)
    return (
      <div className="comentarios">
        {formulario}
        {conversacion}
      </div>
    );
  return (
    <div className="comentarios charla">
      {conversacion}
      <details>
        <summary>
          {id === "data593-2026"
            ? "¿Tuviste problemas con DATA593? Comparte tu experiencia"
            : "Comparte tu experiencia o haz una pregunta"}
        </summary>
        {formulario}
      </details>
      {error && <div role="alert">{error}</div>}
    </div>
  );
}
