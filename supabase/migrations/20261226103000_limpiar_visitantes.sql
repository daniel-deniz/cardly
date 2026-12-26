-- Limpieza de los visitantes de la demo.
--
-- Cada persona que prueba Cardly sin registrarse deja un usuario anónimo en
-- auth.users y sus conversaciones. Sin limpiar, eso solo crece.
--
-- Borrar el usuario se lleva por delante sus conversaciones, sus mensajes y sus
-- filas de consumo, todo por las claves ajenas con on delete cascade. Eso no
-- falsea el tope diario: solo se borran visitantes de hace más de `dias`, y el
-- tope mira el gasto de hoy.

create or replace function public.limpiar_visitantes_antiguos(dias integer default 7)
returns integer
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  borrados integer;
begin
  if dias < 1 then
    raise exception 'Hay que dejar al menos un día de margen, no %', dias;
  end if;

  delete from auth.users
  where is_anonymous
    and created_at < now() - make_interval(days => dias);

  get diagnostics borrados = row_count;
  return borrados;
end;
$$;

-- Solo para quien administra: no la puede llamar ni un visitante ni una cuenta
-- del equipo, únicamente la service role key.
revoke all on function public.limpiar_visitantes_antiguos(integer) from public;
revoke all on function public.limpiar_visitantes_antiguos(integer) from authenticated;
revoke all on function public.limpiar_visitantes_antiguos(integer) from anon;

comment on function public.limpiar_visitantes_antiguos(integer) is
  'Borra visitantes anónimos con más de N días y, en cascada, sus datos. En el proyecto hosted se programa con pg_cron; en local se llama a mano.';
