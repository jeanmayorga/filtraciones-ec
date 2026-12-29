import { useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import "../styles/gestion.css";

export default function Comentarios({ id }) {
  const [lista, setLista] = useState([]);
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
    if (busy) return;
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
        }),
      });
      const data = await r.json();
      if (!r.ok) {
        warn(data.error);
        return;
      }
      setLista((prev) =>
        [data, ...prev.filter((c) => c.id !== data.id)].slice(0, 50),
      );
      form.reset();
      say("Tu comentario ya está publicado.");
    } catch {
      warn(
        "No pudimos confirmar la publicación. Recarga antes de volver a intentarlo.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <div className="comentarios">
      <form
        method="post"
        action="/api/comentarios"
        className="gestion"
        onSubmit={enviar}
      >
        <div>
          <h3>
            <MessageCircle size={21} aria-hidden="true" /> ¿Qué piensas de esto?
          </h3>
          <p>
            Comparte tu experiencia o deja una pregunta. Solo necesitas un
            alias.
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
        <div className="enviarComentario">
          <input
            aria-label="Alias"
            name="alias"
            placeholder="Tu alias, por ejemplo Colibrí"
            required
            maxLength={35}
            autoComplete="off"
          />
          <button disabled={busy} className="btn primary">
            <Send size={16} aria-hidden="true" />
            {busy ? "Publicando…" : "Publicar comentario"}
          </button>
        </div>
        <small>
          Tu alias y comentario serán públicos de inmediato. Evita datos
          personales y enlaces.
        </small>
        {mensaje && <div role="status">{mensaje}</div>}
        {error && <div role="alert">{error}</div>}
      </form>
      {lista.map((c) => (
        <div className="respuesta" key={c.id}>
          <b>{c.alias}</b>
          {" · "}
          <time dateTime={c.creado}>
            {new Date(c.creado).toLocaleString("es-EC", {
              timeZone: "America/Guayaquil",
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </time>
          <p>{c.texto}</p>
        </div>
      ))}
    </div>
  );
}
