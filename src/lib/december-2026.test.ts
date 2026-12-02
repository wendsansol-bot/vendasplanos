import { test } from "node:test";
import assert from "node:assert/strict";
import {
  getMetasDoMes,
  getRotuloMeta,
  INICIO_GRAFICO_POR_MES,
  SEMANAS_POR_MES,
  statusTexto,
  type Filters,
  type SaleRow,
} from "./dashboard";
import { computeMetrics } from "./metrics";

const filters: Filters = {
  mes: "Dezembro",
  ano: "2026",
  responsavel: "Todos",
  empresa: "Todas",
  cidade: "Todas",
  plano: "Todos",
  pagamento: "Todos",
};

const sale = (month: number, day: number, valor: number, responsavel = "Ana"): SaleRow => ({
  date: new Date(2026, month, day),
  valor,
  plano: "OURO",
  responsavel,
  empresa: "Sansol",
  cidade: "Teste",
  pagamento: "Pix",
});

test("December targets are 30000 monthly, 7500 weekly and 1250 daily", () => {
  const metas = getMetasDoMes(2026, 11);
  const metrics = computeMetrics([], filters);
  assert.equal(metas.mensal, 30000);
  assert.equal(metas.semanal, 7500);
  assert.equal(metas.diario, 1250);
  assert.equal(metrics.desafioMensal, 30000);
  assert.equal(metrics.desafioSemanal, 7500);
  assert.equal(metrics.desafioDiario, 1250);
  assert.ok(metrics.semanas.every((week) => week.desafio === 7500));
});

for (const [index, start, end] of [[0, 1, 6], [1, 7, 13], [2, 14, 20], [3, 21, 31]]) {
  test(`December week ${index + 1} uses only its configured dates`, () => {
    assert.deepEqual(SEMANAS_POR_MES["2026-12"][index], {
      label: `Semana ${index + 1}`,
      start: [11, start],
      end: [11, end],
    });
    const metrics = computeMetrics(
      [sale(11, start - 1, 800), sale(11, start, 100), sale(11, end, 200), sale(11, end + 1, 900)],
      filters,
    );
    assert.equal(metrics.semanas[index].realizado, 300);
    assert.equal(metrics.semanas[index].desafio, 7500);
  });
}

test("December chart runs from December 1 to 31 using the 30000 target", () => {
  assert.equal(INICIO_GRAFICO_POR_MES["2026-12"], 1);
  const metrics = computeMetrics([sale(10, 30, 9000), sale(11, 1, 100)], filters);
  assert.deepEqual(metrics.acumulado.map((point) => point.dia), Array.from({ length: 31 }, (_, i) => i + 1));
  assert.equal(metrics.acumulado[0].realizado, 100);
  assert.equal(metrics.acumulado[0].meta, Math.round(30000 / 31));
  assert.equal(metrics.acumulado[30].meta, 30000);
});

test("December has zero sales without rows and never reuses another month", () => {
  const empty = computeMetrics([], filters);
  assert.equal(empty.isSimulated, false);
  assert.equal(empty.realizadoMes, 0);
  assert.equal(empty.realizadoSemana, 0);
  assert.equal(empty.realizadoHoje, 0);
  assert.equal(empty.pctMensal, 0);
  assert.equal(empty.qtdVendas, 0);
  assert.equal(empty.ticketMedio, 0);

  const filtered = computeMetrics(
    [sale(10, 30, 9000), sale(11, 1, 100), sale(11, 1, 400, "Bia"), sale(11, 31, 300), sale(0, 1, 8000)],
    { ...filters, responsavel: "Ana" },
  );
  assert.equal(filtered.realizadoMes, 400);
  assert.equal(filtered.qtdVendas, 2);
  assert.equal(filtered.ticketMedio, 200);
  assert.equal(filtered.semanas[0].realizado, 100);
  assert.equal(filtered.semanas[3].realizado, 300);
});

test("December progress and remaining value use the new monthly target", () => {
  const metrics = computeMetrics([sale(11, 1, 15000)], filters);
  assert.equal(metrics.pctMensal, 50);
  assert.equal(metrics.faltaMensal, 15000);
});

test("Only December uses Meta nomenclature", () => {
  assert.equal(getRotuloMeta(2026, 11), "Meta");
  assert.equal(computeMetrics([], filters).rotuloMeta, "Meta");
  assert.equal(statusTexto(50, "diária", "Meta"), "50% abaixo da meta diária");
  assert.equal(statusTexto(100, "mensal", "Meta"), "Meta atingida");
  assert.equal(statusTexto(150, "semanal", "Meta"), "50% acima da meta semanal");
  assert.equal(getRotuloMeta(2026, 10), "Desafio");
  assert.equal(computeMetrics([], { ...filters, mes: "Novembro" }).rotuloMeta, "Desafio");
  assert.equal(statusTexto(50, "diário"), "50% abaixo do desafio diário");
});

test("November targets, weeks and chart start remain unchanged", () => {
  assert.deepEqual(getMetasDoMes(2026, 10), { mensal: 40000, semanal: 10000, diario: 10000 / 6 });
  assert.deepEqual(SEMANAS_POR_MES["2026-11"].map((week) => [week.start, week.end]), [
    [[10, 3], [10, 7]],
    [[10, 9], [10, 14]],
    [[10, 16], [10, 21]],
    [[10, 23], [10, 30]],
  ]);
  assert.equal(INICIO_GRAFICO_POR_MES["2026-11"], 3);
});
