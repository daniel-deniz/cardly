-- Feedback de calidad, versión del prompt y resumen de uso.
--
-- El formato común es lo que vende Cardly, y hasta ahora el prompt se podía
-- cambiar sin dejar rastro: la salida de todo el mundo cambiaba en silencio y no
-- había forma de saber si el cambio mejoró algo. Ahora cada generación y cada
-- voto guardan con qué versión del prompt se hicieron.

alter table usage_events add column prompt_version text;


create table feedback (
  id bigint generated always as identity primary key,
  message_id uuid not null references messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  util boolean not null,
  nota text,
  prompt_version text,
  created_at timestamptz not null default now(),
  -- Un voto por persona y tarjeta; volver a votar lo cambia, no lo duplica.
  unique (message_id, user_id)
);

create index feedback_prompt_version_idx on feedback (prompt_version, util);

alter table feedback enable row level security;

-- Se puede votar solo sobre tarjetas de conversaciones propias, y el voto queda
-- a nombre de quien lo emite: ni votar por otro ni votar tarjetas ajenas.
create policy "own_feedback" on feedback
  for all
  using (auth.uid() = user_id)
  with check (
    auth.uid() = user_id
    and exists (
      select 1
      from messages m
      join conversations c on c.id = m.conversation_id
      where m.id = feedback.message_id
        and c.user_id = auth.uid()
        and m.role = 'assistant'
    )
  );


-- Resumen para el panel. security definer para poder agregar lo de todo el
-- mundo, pero solo responde si quien pregunta está en team_members: un visitante
-- no puede sacar por aquí el gasto global.
create or replace function public.resumen_de_uso(dias integer default 14)
returns table (
  dia date,
  generaciones bigint,
  generaciones_anonimas bigint,
  coste_micros bigint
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
    count(e.id) as generaciones,
    count(e.id) filter (where e.is_anonymous) as generaciones_anonimas,
    coalesce(sum(e.cost_micros), 0)::bigint as coste_micros
  from generate_series(
         date_trunc('day', now()) - make_interval(days => dias - 1),
         date_trunc('day', now()),
         interval '1 day'
       ) as d
  left join usage_events e
    on e.created_at >= d
   and e.created_at < d + interval '1 day'
  group by d
  order by d;
end;
$$;

revoke all on function public.resumen_de_uso(integer) from public;
grant execute on function public.resumen_de_uso(integer) to authenticated;


-- Cómo va cada versión del prompt, para poder comparar una con otra.
create or replace function public.resumen_de_feedback()
returns table (
  prompt_version text,
  utiles bigint,
  no_utiles bigint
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
    coalesce(f.prompt_version, 'desconocida'),
    count(*) filter (where f.util),
    count(*) filter (where not f.util)
  from feedback f
  group by 1
  order by 1 desc;
end;
$$;

revoke all on function public.resumen_de_feedback() from public;
grant execute on function public.resumen_de_feedback() to authenticated;
