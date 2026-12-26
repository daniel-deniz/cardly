import type { Metadata } from "next";
import { Ubuntu_Sans, Ubuntu_Sans_Mono } from "next/font/google";
import "./globals.css";

/**
 * Ubuntu Sans en vez de Geist. No es nostalgia: todas las interfaces de chat
 * con IA minimalistas se parecen entre sí, y la tipografía es lo que distingue
 * a esta de las demás sin añadir ni un elemento a la pantalla.
 *
 * Las dos son variables, así que un solo fichero cubre todos los pesos.
 */
const ubuntuSans = Ubuntu_Sans({
  variable: "--font-ubuntu-sans",
  subsets: ["latin"],
  display: "swap",
});

const ubuntuMono = Ubuntu_Sans_Mono({
  variable: "--font-ubuntu-mono",
  subsets: ["latin"],
  display: "swap",
});

const TITULO = "Cardly - Tarjetas de producto listas para el kanban";
const DESCRIPCION =
  "Describe una funcionalidad o un bug con tus palabras y Cardly te devuelve una tarjeta con título, descripción, requisitos y criterios de validación. Pruébalo sin registrarte.";

// Sin esto Next no puede construir las URL absolutas que exige Open Graph, y la
// previsualización del enlace sale sin imagen. En Vercel se rellena sola.
const URL_BASE =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(URL_BASE),
  title: TITULO,
  description: DESCRIPCION,
  // La demo está pensada para que la encuentren: es un escaparate.
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "es_ES",
    siteName: "Cardly",
    title: TITULO,
    description: DESCRIPCION,
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Cardly" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO,
    description: DESCRIPCION,
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${ubuntuSans.variable} ${ubuntuMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Se aplica el tema antes de pintar; si no, quien tenga modo oscuro vería
            un fogonazo blanco en cada carga. Por defecto, claro. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{if(localStorage.getItem('cardly-tema')==='dark'){document.documentElement.classList.add('dark')}}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
