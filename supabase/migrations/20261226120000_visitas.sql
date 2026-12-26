-- Medir el embudo, no solo el gasto.
--
-- Hasta ahora se sabía cuántas tarjetas se generaban, pero no cuánta gente
-- llegaba y se iba sin escribir nada: la sesión anónima no se crea hasta que
-- alguien envía algo, así que una visita que no convierte no dejaba rastro.
-- Para decidir si la demo funciona, la conversión es el número que importa.

create table visitas (
  dia date not null default current_date,
  -- Hash con sal diaria de IP + navegador. No se guarda la IP, y como la sal
  -- cambia cada día la misma persona no es enlazable de un día para otro: sirve
  -- para contar cuántos, nunca para saber quién.
  huella text not null,
  vistas integer not null default 1,
  primary key (dia, huella)
);

alter table visitas enable row level security;
-- Sin políticas a propósito: solo se escribe con la service role key y solo se
-- lee a través de resumen_de_uso, que ya exige ser del equipo.

create index visitas_dia_idx on visitas (dia);


-- Anota una visita. Va como función y no como upsert desde el cliente porque
-- hace falta incrementar el contador, y un upsert normal lo sobrescribiría.
create or replace function public.anotar_visita(p_huella text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$
  insert into visitas (dia, huella)
  values (current_date, p_huella)
  on conflict (dia, huella) do update set vistas = visitas.vistas + 1;
$$;

-- Solo la escribe el servidor con la service role key. Si la pudiera llamar
-- cualquiera, el contador de visitas sería inventable desde fuera.
revoke all on function public.anotar_visita(text) from public;
revoke all on function public.anotar_visita(text) from anon;
revoke all on function public.anotar_visita(text) from authenticated;
grant execute on function public.anotar_visita(text) to service_role;


-- El resumen gana dos columnas, así que hay que recrearlo: no se puede
-- reemplazar una función cambiándole el tipo de retorno.
drop function if exists public.resumen_de_uso(integer);

create or replace function public.resumen_de_uso(dias integer default 14)
returns table (
  dia date,
  generaciones bigint,
  generaciones_anonimas bigint,
  coste_micros bigint,
  visitantes bigint,
  vistas bigint
)
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
begin
  if not exists (select 1 from team_members t where t.user_id = auth.uid()) then
    raise exception 'Solo para cuentas del equipo';
  end if;

  return query
  select
    d::date as dia,
    coalesce(g.generaciones, 0) as generaciones,
    coalesce(g.generaciones_anonimas, 0) as generaciones_anonimas,
    coalesce(g.coste_micros, 0)::bigint as coste_micros,
    coalesce(v.visitantes, 0) as visitantes,
    coalesce(v.vistas, 0) as vistas
  from generate_series(
         date_trunc('day', now()) - make_interval(days => dias - 1),
         date_trunc('day', now()),
         interval '1 day'
       ) as d
  left join lateral (
    select
      count(e.id) as generaciones,
      count(e.id) filter (where e.is_anonymous) as generaciones_anonimas,
      coalesce(sum(e.cost_micros), 0) as coste_micros
    from usage_events e
    where e.created_at >= d and e.created_at < d + interval '1 day'
  ) g on true
  left join lateral (
    select count(*) as visitantes, coalesce(sum(x.vistas), 0) as vistas
    from visitas x
    where x.dia = d::date
  ) v on true
  order by d;
end;
$$;

revoke all on function public.resumen_de_uso(integer) from public;
grant execute on function public.resumen_de_uso(integer) to authenticated;


-- La limpieza programada se lleva también las huellas viejas: pasado el plazo
-- ya no dicen nada que el recuento por día no diga, y guardarlas sin motivo
-- sería acumular por acumular.
create or replace function public.limpiar_visitantes_antiguos(dias integer default 7)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  borrados integer;
begin
  delete from auth.users
  where is_anonymous
    and created_at < now() - make_interval(days => dias);
  get diagnostics borrados = row_count;

  delete from visitas where dia < current_date - dias;

  return borrados;
end;
$$;

revoke all on function public.limpiar_visitantes_antiguos(integer) from public;
revoke all on function public.limpiar_visitantes_antiguos(integer) from authenticated;
revoke all on function public.limpiar_visitantes_antiguos(integer) from anon;
