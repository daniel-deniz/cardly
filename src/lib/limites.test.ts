import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { costeEnMicros, LIMITES } from "./limites.ts";

// Esta es la aritmética de la que depende que la demo no se coma el presupuesto.
// Si se equivoca por lo bajo, el tope global deja pasar más de la cuenta.

describe("costeEnMicros", () => {
  test("cobra entrada y salida a la tarifa publicada de gpt-5.5", () => {
    // 1M de entrada a 5 $ y 1M de salida a 30 $ = 35 $ = 35.000.000 de micros.
    const micros = costeEnMicros("gpt-5.5", {
      inputTokens: 1_000_000,
      cachedInputTokens: 0,
      outputTokens: 1_000_000,
    });

    assert.equal(micros, 35_000_000);
  });

  test("una tarjeta real cuesta algo más de un céntimo de dólar", () => {
    // Medido en local: 928 tokens de entrada y 290 de salida.
    const micros = costeEnMicros("gpt-5.5", {
      inputTokens: 928,
      cachedInputTokens: 0,
      outputTokens: 290,
    });

    assert.equal(micros, 13_340);
  });

  test("descuenta la parte cacheada en vez de cobrarla dos veces", () => {
    // cachedInputTokens es un subconjunto de inputTokens, no se suma aparte.
    const micros = costeEnMicros("gpt-5.5", {
      inputTokens: 1000,
      cachedInputTokens: 1000,
      outputTokens: 0,
    });

    // Todo cacheado: 1000 * 0,5 $/1M = 500 micros, no 5000.
    assert.equal(micros, 500);
  });

  test("un modelo sin tarifa conocida se cobra como el más caro", () => {
    // Un despiste al cambiar OPENAI_MODEL no puede abrir el grifo en silencio.
    const desconocido = costeEnMicros("modelo-que-no-existe", {
      inputTokens: 1000,
      cachedInputTokens: 0,
      outputTokens: 1000,
    });
    const caro = costeEnMicros("gpt-5.5", {
      inputTokens: 1000,
      cachedInputTokens: 0,
      outputTokens: 1000,
    });

    assert.equal(desconocido, caro);
  });

  test("nunca devuelve negativo aunque el proveedor reporte incoherencias", () => {
    // Si cachedInputTokens viniera mayor que inputTokens, restar a secas daría
    // un coste negativo y restaría del gasto del día.
    const micros = costeEnMicros("gpt-5.5", {
      inputTokens: 100,
      cachedInputTokens: 500,
      outputTokens: 0,
    });

    assert.ok(micros >= 0, `el coste no puede ser negativo, era ${micros}`);
  });
});

describe("el presupuesto cuadra con el tope mensual", () => {
  test("el tope diario mantiene el gasto por debajo de 20 € al mes", () => {
    // 20 € son unos 21-22 $; se opera contra 18 $ para dejar margen.
    const dolaresAlMes = (LIMITES.costeGlobalDiarioMicros / 1_000_000) * 31;

    assert.ok(
      dolaresAlMes <= 19,
      `el peor mes costaría ${dolaresAlMes.toFixed(2)} $, demasiado cerca del tope`
    );
  });

  test("una tarjeta entera cabe de sobra en maxOutputTokens", () => {
    // Las tarjetas medidas rondan los 290 tokens de salida.
    assert.ok(LIMITES.maxOutputTokens > 290 * 2);
  });
});
