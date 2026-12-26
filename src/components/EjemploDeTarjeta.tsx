"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

const EJEMPLO = `Título: Facturas - Exportar a Excel

Descripción: Se necesita exportar el listado de facturas a un archivo Excel para
poder revisarlo fuera del sistema. La acción debe estar disponible solo para
usuarios administradores.

Requisitos:
- Añadir una acción de exportación en la vista de facturas.
- Permitir la exportación únicamente a usuarios con rol administrador.
- Respetar los filtros aplicados en el listado al generar el archivo.
- Ocultar la acción para usuarios sin permisos.

Validación:
- Un administrador exporta el listado y el archivo contiene las facturas filtradas.
- Un usuario sin permisos no ve la acción.
- Con el listado vacío, la exportación avisa en lugar de generar un archivo sin datos.`;

/**
 * Enseña cómo es el resultado antes de que haya que escribir nada.
 *
 * Quien llega desde LinkedIn no tiene por qué saber qué es una "tarjeta de
 * funcionalidad": es más rápido verla que leer una explicación. Va plegado para
 * no tapar el campo de entrada en el móvil.
 */
export function EjemploDeTarjeta() {
  const [abierto, setAbierto] = useState(false);

  return (
    <div className="w-full rounded-xl border border-border-subtle bg-surface text-left">
      <button
        type="button"
        onClick={() => setAbierto((previo) => !previo)}
        aria-expanded={abierto}
        className="flex w-full items-center gap-2 px-4 py-3 text-sm text-neutral-600 dark:text-neutral-300"
      >
        <ChevronDown
          className={`size-4 shrink-0 transition-transform ${abierto ? "rotate-180" : ""}`}
        />
        <span>Ver un ejemplo de lo que genera</span>
      </button>

      {abierto && (
        <pre className="overflow-x-auto border-t border-border-subtle px-4 py-3 text-xs leading-relaxed text-neutral-600 dark:text-neutral-300">
          {EJEMPLO}
        </pre>
      )}
    </div>
  );
}
