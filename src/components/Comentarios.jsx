import { useState } from "react";
import { MessageCircle } from "lucide-react";
import "../styles/gestion.css";
export default function Comentarios({ id }) {
  const [lista, set] = useState(null),
    [busy, lock] = useState(false),
    [mensaje, say] = useState("");
  async function cargar(e) {
    if (!e.currentTarget.open || busy) return;
    lock(true);
    say("");
    try {
      const r = await fetch(
        "/api/comentarios?incidente=" + encodeURIComponent(id),
      );
      if (!r.ok) throw Error();
      set(await r.json());
    } catch {
      say("No se pudieron cargar los comentarios.");
    } finally {
      lock(false);
    }
  }
  async function enviar(e) {
    e.preventDefault();
    const form = e.currentTarget;
    lock(true);
    say("");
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
        say(data.error);
        return;
      }
      form.reset();
      say("Comentario recibido. Se publicará si el equipo lo aprueba.");
    } catch {
      say("No pudimos enviar tu comentario.");
    } finally {
      lock(false);
    }
  }
  return (
    <details className="comentarios" onToggle={cargar}>
      <summary>
        <MessageCircle size={16} /> ¿Qué piensas de esto?
      </summary>
      <div className="gestion">
        {lista?.length === 0 && <p>Todavía no hay comentarios publicados.</p>}
        {lista?.map((c) => (
          <div key={c.id}>
            <b>{c.alias}</b> ·{" "}
            <small>
              {new Date(c.creado).toLocaleDateString("es-EC", {
                timeZone: "America/Guayaquil",
              })}
            </small>
            <p>{c.texto}</p>
          </div>
        ))}
        <form
          method="post"
          action="/api/comentarios"
          className="gestion"
          onSubmit={enviar}
        >
          <p>
            Comenta sin registrarte. Usa un alias. El alias y el texto serán
            públicos tras la revisión. No incluyas datos personales, enlaces ni
            muestras de información filtrada.
          </p>
          <label>
            Alias
            <input
              name="alias"
              placeholder="Ej. Colibrí"
              required
              maxLength={35}
              autoComplete="off"
            />
          </label>
          <input name="website" hidden tabIndex="-1" autoComplete="off" />
          <label>
            Comentario
            <textarea name="texto" rows={3} required maxLength={600} />
          </label>
          <button disabled={busy} className="btn">
            Enviar a revisión
          </button>
        </form>
        <div role="status">{mensaje}</div>
      </div>
    </details>
  );
}
