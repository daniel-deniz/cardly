import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refresca la sesión en cada petición y mantiene /login solo para quien no ha
 * entrado todavía.
 *
 * Ya NO redirige al visitante sin sesión: Cardly se publica como demo abierta y
 * cualquiera tiene que poder ver la app y generar una tarjeta sin registrarse.
 * La sesión anónima se crea en la ruta de chat, en la primera petición que de
 * verdad va a generar algo, y no aquí: si se creara en el proxy, cada rastreador
 * que pasara por la portada dejaría un usuario anónimo tirado en la base de datos.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Una sesión anónima no cuenta como "haber entrado": quien esté probando la
  // demo tiene que poder ir a /login a entrar con su cuenta del equipo.
  const haIniciadoSesion = Boolean(user) && !user?.is_anonymous;

  if (haIniciadoSesion && request.nextUrl.pathname.startsWith("/login")) {
    const url = request.nextUrl.clone();
    url.pathname = "/";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
