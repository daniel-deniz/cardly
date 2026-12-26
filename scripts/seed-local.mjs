/**
 * Cuentas de prueba para el stack LOCAL.
 *
 *   npm run seed:local        (después de `supabase db reset`)
 *
 * Se hace con la API de administración y no con SQL a pelo: insertar en
 * auth.users directamente deja a NULL columnas de token que GoTrue lee como
 * cadenas no nulas, y el login revienta con "Database error querying schema".
 * Además, así el seed no se acopla al esquema interno de Auth.
 *
 * Las credenciales son de usar y tirar, para la base de datos en Docker de la
 * máquina de desarrollo. En producción las cuentas se dan de alta desde el
 * dashboard de Supabase.
 */

const URL_API = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "http://127.0.0.1:54321";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SERVICE_ROLE_KEY) {
  console.error("Falta SUPABASE_SERVICE_ROLE_KEY. Ejecuta con: node --env-file=.env.local scripts/seed-local.mjs");
  process.exit(1);
}

if (!URL_API.includes("127.0.0.1") && !URL_API.includes("localhost")) {
  console.error(`Esto es solo para local y NEXT_PUBLIC_SUPABASE_URL apunta a ${URL_API}. Abortado.`);
  process.exit(1);
}

const CUENTAS = [
  { email: "ana@cardly.test", password: "test123456", equipo: true },
  { email: "luis@cardly.test", password: "test123456", equipo: false },
];

const cabeceras = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json",
};

async function crearUsuario({ email, password }) {
  const respuesta = await fetch(`${URL_API}/auth/v1/admin/users`, {
    method: "POST",
    headers: cabeceras,
    body: JSON.stringify({ email, password, email_confirm: true }),
  });

  const cuerpo = await respuesta.json();

  if (!respuesta.ok) {
    // Si ya existe, lo buscamos en vez de fallar: el script es idempotente.
    if (respuesta.status === 422 || respuesta.status === 409) {
      const lista = await fetch(`${URL_API}/auth/v1/admin/users`, { headers: cabeceras });
      const { users } = await lista.json();
      const existente = users?.find((u) => u.email === email);
      if (existente) return existente;
    }
    throw new Error(`No se pudo crear ${email}: ${JSON.stringify(cuerpo)}`);
  }

  return cuerpo;
}

async function marcarComoEquipo(userId, email) {
  const respuesta = await fetch(`${URL_API}/rest/v1/team_members`, {
    method: "POST",
    headers: { ...cabeceras, Prefer: "resolution=merge-duplicates" },
    body: JSON.stringify({ user_id: userId, nota: `Cuenta de equipo de prueba (${email})` }),
  });

  if (!respuesta.ok) {
    throw new Error(`No se pudo añadir ${email} al equipo: ${await respuesta.text()}`);
  }
}

for (const cuenta of CUENTAS) {
  const usuario = await crearUsuario(cuenta);
  if (cuenta.equipo) await marcarComoEquipo(usuario.id, cuenta.email);
  console.log(`✓ ${cuenta.email}${cuenta.equipo ? " (equipo, exenta del tope de la demo)" : ""}`);
}

console.log("\nContraseña de ambas: test123456");
