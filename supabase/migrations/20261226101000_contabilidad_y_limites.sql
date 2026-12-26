-- Contabilidad de consumo y cuotas de la demo pública.
--
-- Cardly se publica como demo abierta: cualquiera entra sin registrarse (sesión
-- anónima de Supabase Auth) y la factura de OpenAI la paga una tarjeta personal.
-- El presupuesto se protege en embudo y esta tabla es la capa que lleva la cuenta
-- con los tokens REALES que devuelve el modelo, no con estimaciones.

create table usage_events (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  conversation_id uuid references conversations(id) on delete set null,
  -- Se congela aquí en vez de mirarlo en auth.users al consultar: si la sesión
  -- anónima caduca y se borra, el gasto que generó tiene que seguir contando.
  is_anonymous boolean not null default true,
  model text not null,
  input_tokens integer not null default 0,
  cached_input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  -- Coste en millonésimas de dólar. Entero para que sumar no acumule error de
  -- coma flotante, y los precios de OpenAI se dan por millón de tokens, así que
  -- tokens * (precio por 1M) sale directamente en micros.
  cost_micros bigint not null default 0,
  created_at timestamptz not null default now()
);

create index usage_events_user_day_idx on usage_events (user_id, created_at desc);
create index usage_events_dia_idx on usage_events (created_at desc);

alter table usage_events enable row level security;

-- Solo lectura de lo propio, para poder enseñar "te quedan N de 3".
-- Sin políticas de insert/update/delete a propósito: si un visitante pudiera
-- borrar sus filas, se reiniciaría la cuota él solo y el control no serviría
-- de nada. Las escrituras van con la service role key, que salta el RLS.
create policy "read_own_usage" on usage_events
  for select using (auth.uid() = user_id);


-- Quién queda fuera del tope de la demo.
--
-- No se puede usar "tiene cuenta de email" como señal: abrir el sign-in anónimo
-- obliga a dejar enable_signup a true (en GoTrue el alta anónima pasa por la
-- misma puerta que el registro), así que un desconocido puede registrarse y
-- dejaría de ser anónimo. La pertenencia al equipo tiene que ser explícita.
--
-- Se da de alta a mano desde Studio o con la service role key; el RLS impide
-- que nadie se añada a sí mismo.
create table team_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  nota text,
  created_at timestamptz not null default now()
);

alter table team_members enable row level security;

create policy "read_own_membership" on team_members
  for select using (auth.uid() = user_id);


-- Devuelve de una sola consulta lo que la ruta de chat necesita para decidir.
-- security definer para poder sumar el gasto global pese al RLS; el recuento
-- personal va por auth.uid(), así que nadie puede preguntar por otro usuario.
create or replace function public.estado_de_cuota()
returns table (
  generaciones_hoy integer,
  coste_global_hoy_micros bigint,
  es_del_equipo boolean
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    (
      select count(*)::integer
      from usage_events
      where user_id = auth.uid()
        and created_at >= date_trunc('day', now())
    ),
    (
      -- El tope global solo mide el gasto de la demo: así un día viral no deja
      -- al equipo sin su propia herramienta.
      select coalesce(sum(u.cost_micros), 0)::bigint
      from usage_events u
      where u.created_at >= date_trunc('day', now())
        and not exists (select 1 from team_members t where t.user_id = u.user_id)
    ),
    exists (select 1 from team_members t where t.user_id = auth.uid());
$$;

revoke all on function public.estado_de_cuota() from public;
grant execute on function public.estado_de_cuota() to authenticated;


-- Renombrar tocaba el título sin mover updated_at, así que una conversación
-- renombrada se iba al fondo de la barra lateral. Con el trigger deja de
-- depender de que cada sitio se acuerde de actualizarlo a mano.
create or replace function public.tocar_updated_at()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger conversations_tocar_updated_at
  before update on conversations
  for each row
  execute function public.tocar_updated_at();


-- Y que guardar un mensaje suba su conversación en la barra lateral.
-- Antes la ruta de chat lo hacía a mano con un update explícito, lo que dejaba
-- el orden a merced de que cada camino se acordara de hacerlo.
--
-- security definer para que también funcione si algún día un mensaje se inserta
-- con la service role key; no amplía nada, porque la fila ya ha pasado por el
-- RLS de messages, que exige ser dueño de la conversación.
create or replace function public.tocar_conversacion()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update conversations set updated_at = now() where id = new.conversation_id;
  return new;
end;
$$;

create trigger messages_tocan_conversacion
  after insert on messages
  for each row
  execute function public.tocar_conversacion();
