CREATE TABLE IF NOT EXISTS casos (
 id text PRIMARY KEY CHECK (id = ficha->>'id'), ficha jsonb NOT NULL, version integer NOT NULL DEFAULT 1, visible boolean NOT NULL DEFAULT true, actualizado timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS aportes (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, url text NOT NULL UNIQUE, caso text, origen text NOT NULL, creado timestamptz NOT NULL DEFAULT now(), revisado boolean NOT NULL DEFAULT false
);
CREATE TABLE IF NOT EXISTS limites (clave text PRIMARY KEY, usos int NOT NULL, vence timestamptz NOT NULL);
CREATE TABLE IF NOT EXISTS revisiones (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, caso text NOT NULL, anterior jsonb NOT NULL, guardado timestamptz DEFAULT now());
CREATE OR REPLACE FUNCTION historial() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN INSERT INTO revisiones(caso, anterior) VALUES (OLD.id, to_jsonb(OLD)); RETURN NEW; END $$;
CREATE OR REPLACE TRIGGER cambios BEFORE UPDATE ON casos FOR EACH ROW EXECUTE FUNCTION historial();
CREATE TABLE IF NOT EXISTS monitor_estado (id smallint PRIMARY KEY CHECK (id=1), resumen jsonb NOT NULL);
CREATE TABLE IF NOT EXISTS avisos_push (endpoint text PRIMARY KEY, keys jsonb NOT NULL, desde timestamptz NOT NULL DEFAULT now());

CREATE TABLE IF NOT EXISTS vistas_minuto (
  minuto timestamptz NOT NULL,
  pagina text NOT NULL CHECK (length(pagina) BETWEEN 1 AND 140),
  origen text NOT NULL CHECK (length(origen) BETWEEN 1 AND 24),
  vistas bigint NOT NULL DEFAULT 1 CHECK (vistas > 0),
  PRIMARY KEY (minuto, pagina, origen)
);

CREATE TABLE IF NOT EXISTS presencia (
  clave text PRIMARY KEY,
  vence timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS presencia_vence ON presencia (vence);
CREATE TABLE IF NOT EXISTS incidentes (
 id text PRIMARY KEY CHECK (id = aviso->>'id'), aviso jsonb NOT NULL,
 visible boolean NOT NULL DEFAULT false, version integer NOT NULL DEFAULT 1,
 actualizado timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS monitor_x (
 cuenta text PRIMARY KEY, ultima_consulta timestamptz NOT NULL DEFAULT now(),
 ultimo_id text, estado text NOT NULL, nuevos integer NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS comentarios (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, incidente text NOT NULL, alias text NOT NULL, texto text NOT NULL, creado timestamptz NOT NULL DEFAULT now(), estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','aprobado','rechazado')), revisado timestamptz
);
CREATE INDEX IF NOT EXISTS comentarios_aviso ON comentarios (incidente,estado,creado DESC);
