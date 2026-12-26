/**
 * La marca de Cardly: un arco con los dos terminales cortados en diagonal.
 *
 * Va como SVG en línea y no como <img>: así escala sin pedir un fichero más y
 * hereda el tamaño exacto que le pidan, que es lo que necesita una marca que
 * aparece desde 24 px en la barra lateral hasta 72 px en la portada.
 *
 * El favicon es una variante más simple (src/app/icon.svg): misma silueta, sin
 * los cortes, porque a 16 px no se distinguen y solo ensucian.
 */
export function CardlyLogo({ size = 32 }: { size?: number }) {
  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      aria-hidden
      focusable="false"
      className="shrink-0 text-brand-500"
      style={{ width: size, height: size }}
    >
      <path
        d="M 51.07 19.14 A 23 23 0 1 0 41.35 53.01 L 46.09 41.51 A 17 17 0 1 1 38.91 16.47 Z"
        fill="currentColor"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinejoin="round"
      />
    </svg>
  );
}
