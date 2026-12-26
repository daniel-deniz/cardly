# Cardly

Convierte una idea suelta en una tarjeta lista para el kanban.

Describes una funcionalidad o un bug con tus palabras y Cardly te devuelve una tarjeta
con **título, descripción, requisitos y criterios de validación**, con el mismo formato
para todo el equipo.

Está publicado como demo abierta: se puede probar sin registrarse.

![Cardly](public/og.png)

## Stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) + Tailwind CSS v4, en Vercel.
- [Vercel AI SDK](https://ai-sdk.dev) (`useChat`, `streamText`) para el chat con streaming.
- [Supabase](https://supabase.com): Auth (sesiones anónimas para la demo, email para el
  equipo) y Postgres con RLS por usuario.
- OpenAI `gpt-5.5`, configurable con `OPENAI_MODEL`.

## Identidad

Todas las interfaces de chat con IA minimalistas se parecen entre sí, así que
Cardly toma prestado de Ubuntu lo que la distingue sin añadir un solo elemento
a la pantalla: su naranja (`#E95420`), la berenjena del modo oscuro y la
tipografía Ubuntu Sans. Es un guiño, no un disfraz: nada aquí imita la estética
corporativa de Canonical.

El logotipo es un arco con los terminales cortados en diagonal; el favicon es
el mismo arco sin los cortes, porque a 16 px no se distinguen y solo ensucian.
Cada versión está dibujada para el tamaño donde vive.

El contraste está medido, no estimado: el naranja `500` vale para gráficos pero
no para texto (3,65), así que todo relleno con texto blanco usa el `600` (4,86)
y el texto secundario va en un token `--muted` con un valor por modo.

## Cómo se controla el gasto

La demo está abierta a cualquiera y la factura la paga una tarjeta personal con un techo
de 20 €/mes, así que el presupuesto se protege en embudo y no con una sola medida:

| Capa | Qué hace | Dónde |
|---|---|---|
| 1 | 30 altas anónimas por hora y por IP | `supabase/config.toml` |
| 2 | 3 generaciones por visitante y día | `estado_de_cuota()` |
| 3 | Tope de gasto global diario (0,60 $) | `estado_de_cuota()` |
| 4 | 1500 caracteres de entrada, 8 mensajes por conversación, 700 tokens de salida | `src/lib/limites.ts` |
| 5 | Límite de gasto duro | panel de OpenAI |

El gasto se calcula con los tokens **reales** que devuelve el modelo, no con estimaciones,
y se guarda en `usage_events`. La comprobación ocurre antes de llamar al modelo, así que
una petición bloqueada no cuesta nada.

Dos decisiones que no son obvias:

- **El servidor no se fía del historial que manda el cliente.** De la petición solo se usa
  el último mensaje del usuario; el resto del contexto se reconstruye desde la base de
  datos. Si no, cualquiera podría inflar el historial a su antojo o inventarse turnos de
  asistente previos para condicionar la generación.
- **`usage_events` no admite escrituras desde la sesión del usuario.** Poder borrar las
  filas propias sería poder reiniciarse la cuota, así que se escribe con la service role key.

## Cuentas

| | Cómo entra | Cuota |
|---|---|---|
| Visitante | Sesión anónima automática, sin registro | 3 tarjetas al día |
| Equipo | Email y contraseña, alta manual + fila en `team_members` | Sin tope |

La pertenencia al equipo va en una tabla explícita y no se deduce de "tiene cuenta de
email": abrir el sign-in anónimo obliga a dejar el registro abierto en Supabase, porque
el alta anónima pasa por la misma puerta que el registro.

## Desarrollo local

Necesitas Docker y la [CLI de Supabase](https://supabase.com/docs/guides/cli).

```bash
cp .env.example .env.local   # rellena OPENAI_API_KEY; las de Supabase las da `supabase start`
supabase start
supabase db reset            # aplica las migraciones
npm install
npm run seed:local           # crea ana@cardly.test (equipo) y luis@cardly.test
npm run dev
```

Contraseña de las dos cuentas de prueba: `test123456`.

| Comando | Para qué |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Tests de la aritmética del presupuesto |
| `npm run seed:local` | Cuentas de prueba |
| `npm run og` | Regenera `public/og.png` |

## Estructura

```
src/app/(app)        Layout con la barra lateral, chat, 404 y frontera de error
src/app/(app)/admin  Panel de uso y coste, solo para el equipo
src/app/api/chat     Genera la tarjeta: cuota, límites, persistencia y contabilidad
src/lib/limites.ts   Topes y tarifas de OpenAI
src/lib/cuota.ts     Consulta de cuota y registro del consumo
src/lib/prompt.ts    Reglas del asistente y versión (hash de su contenido)
src/lib/visitas.ts   Recuento de visitas, con huella de un día
src/lib/log.ts       Trazas en una línea de JSON
supabase/migrations  Esquema, RLS, cuotas, limpieza y resúmenes
```

## Medir si la demo funciona

El gasto dice si esto sobrevive; la conversión, si merece la pena que
sobreviva. Hasta tener el dato no se sabía cuánta gente llegaba y se iba sin
escribir nada, porque la sesión anónima no se crea hasta que alguien envía algo.

Las visitas se cuentan en el servidor, dentro de `after()`, así que se registran
con la respuesta ya enviada y no añaden latencia. **No se guarda ninguna IP**:
se almacena un hash de IP + navegador con una sal que cambia cada día, de forma
que la misma persona produce huellas distintas de un día para otro. Sirve para
contar cuántos, nunca para seguir a nadie, y la limpieza programada se lleva las
huellas pasada una semana.

Los rastreadores y los previsualizadores de enlaces (LinkedIn, Google, curl…) se
descartan por `user-agent`: si contaran, la conversión mentiría. La conversión
compara generaciones **de visitante** contra visitantes; si entraran también las
del equipo, usar Cardly uno mismo inflaría el número.

## Calidad

`PROMPT_VERSION` es un hash del propio prompt, no un número a mano: cambiar el texto
cambia la salida de todo el equipo, y con el hash es imposible que la versión registrada
y el texto real se desincronicen. Cada generación y cada voto 👍/👎 guardan con qué
versión se hicieron, y `/admin` enseña el porcentaje de acierto de cada una.

## Despliegue

1. Proyecto de Supabase, con las migraciones de `supabase/migrations` aplicadas.
2. En Authentication → Providers, activar las sesiones anónimas.
3. Variables de entorno en Vercel: las de `.env.example`.
4. Añadir tu usuario a `team_members` para tener acceso a `/admin`.
5. Programar `limpiar_visitantes_antiguos()` con pg_cron.
