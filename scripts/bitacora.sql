-- Aplicar una vez en una transacción, sin ejecutar init ni importar semillas.
CREATE TABLE IF NOT EXISTS bitacora_editorial (
  entidad text NOT NULL, id text NOT NULL, version integer NOT NULL,
  fecha timestamptz NOT NULL DEFAULT now(),
  contexto jsonb NOT NULL, anterior jsonb, actual jsonb NOT NULL,
  PRIMARY KEY (entidad,id,version)
);

CREATE OR REPLACE FUNCTION registrar_edicion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO bitacora_editorial(entidad,id,version,contexto,anterior,actual)
  VALUES (TG_TABLE_NAME,NEW.id,NEW.version,
    coalesce(nullif(current_setting('filtraciones.contexto',true),'')::jsonb,
             '{"origen":"otro","accion":"guardado"}'::jsonb),
    CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) END,to_jsonb(NEW));
  RETURN NEW;
END $$;

CREATE OR REPLACE TRIGGER auditar_caso AFTER INSERT OR UPDATE ON casos
  FOR EACH ROW EXECUTE FUNCTION registrar_edicion();

CREATE OR REPLACE TRIGGER auditar_aviso AFTER INSERT OR UPDATE ON incidentes
  FOR EACH ROW EXECUTE FUNCTION registrar_edicion();

-- Igualar www, AMP, barra final y parámetros de seguimiento al comparar fuentes.
CREATE OR REPLACE FUNCTION clave_editorial(url text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT AS $$
  SELECT regexp_replace(regexp_replace(regexp_replace(
    split_part(split_part(url,'?',1),'#',1), '^https://(www[.])?', ''),
    '^([^/]+)/amp/', '\1/'), '(/amp)?/+$|/amp$', '')
$$;
