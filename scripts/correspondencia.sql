-- Solo copias públicas ya revisadas. No almacenar identificadores del proveedor.
create table if not exists correspondencia (
  id integer primary key,
  documento jsonb not null check (documento->>'id' = id::text),
  visible boolean not null default true,
  version integer not null default 1,
  motivo text not null check (motivo in ('consulta','entrega','respuesta','correccion','reserva','restauracion')),
  actualizado timestamptz not null default now()
);

create unique index if not exists correspondencia_envio on correspondencia
  ((documento->>'fecha'), (case when documento->>'entidad'='titular' then documento->'fichas'->>0 else documento->>'entidad' end), (lower(documento->>'asunto')));

create table if not exists historial_correspondencia (
  id integer not null,
  version integer not null,
  documento jsonb not null,
  visible boolean not null,
  motivo text not null,
  actualizado timestamptz not null,
  primary key (id,version)
);

revoke all on correspondencia,historial_correspondencia from public;

create or replace function version_correspondencia() returns trigger language plpgsql as $$
begin
  insert into historial_correspondencia(id,version,documento,visible,motivo,actualizado)
    values(new.id,new.version,new.documento,new.visible,new.motivo,new.actualizado);
  return new;
end $$;

create or replace trigger versionar_correspondencia after insert or update on correspondencia
  for each row execute function version_correspondencia();

-- Misma prioridad que la página pública. Cada enlace exige además el tipo
-- revisado para que nunca pase de una ficha a un aviso homónimo ni a la inversa.
create or replace view enlaces_correspondencia as
  select id, ficha->>'nombre' as nombre, (ficha->>'filtracion' = 'sin_confirmar') as incidente,
    ficha->>'fecha' as fecha, 'ficha'::text as tipo from casos where visible
  union all
  select id, aviso->>'nombre', true, aviso->>'dia', 'aviso' from incidentes a
    where a.visible and not exists(select 1 from casos c where c.visible and c.id=a.id);
