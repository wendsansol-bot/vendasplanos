import {
  getMetasDoMes,
  getPeriodo,
  getRotuloMeta,
  hasPeriodoCustom,
  INICIO_GRAFICO_POR_MES,
  mesToIndex,
  SEMANAS_POR_MES,
  type Filters,
  type MetaMensal,
  type SaleRow,
} from "./dashboard";


export interface AccumPoint {
  dia: number;
  label?: string;
  meta: number;
  realizado: number | null;
  hoje: boolean;
}

/** Dias restantes (do dia seguinte até `end`, inclusive), sem domingos. */
function businessDaysUntil(today: Date, end: Date): number {
  let count = 0;
  const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
  while (d <= end) {
    if (d.getDay() !== 0) count++;
    d.setDate(d.getDate() + 1);
  }
  return count;
}

export interface WeekRow {
  semana: string;
  periodo: string;
  desafio: number;
  realizado: number | null;
  pct: number | null;
}

export interface PlanoRow {
  posicao: number;
  plano: string;
  qtd: number;
  faturamento: number;
  participacao: number;
}

export interface Metrics {
  isSimulated: boolean;
  rotuloMeta: "Meta" | "Desafio";
  // Mensal
  desafioMensal: number;
  realizadoMes: number;
  pctMensal: number;
  faltaMensal: number;
  // Semanal
  desafioSemanal: number;
  realizadoSemana: number;
  pctSemanal: number;
  faltaSemanal: number;
  // Diário
  desafioDiario: number;
  realizadoHoje: number;
  pctDiario: number;
  difDiario: number;
  // Ritmo
  diasUteisRestantes: number;
  necessarioPorDia: number;
  // Charts/tables
  acumulado: AccumPoint[];
  semanas: WeekRow[];
  planos: PlanoRow[];
  // Resumo
  ticketMedio: number;
  qtdVendas: number;
  melhorDiaLabel: string;
  melhorDiaValor: number;
}

const MES_LABEL = (d: Date) =>
  d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });

function businessDaysRemaining(today: Date): number {
  const year = today.getFullYear();
  const month = today.getMonth();
  // Conta do dia seguinte ao atual até o dia 30 do mês (incluindo o 30),
  // desconsiderando apenas os domingos. Sábado conta.
  const lastDay = Math.min(30, new Date(year, month + 1, 0).getDate());
  let count = 0;
  for (let d = today.getDate() + 1; d <= lastDay; d++) {
    const wd = new Date(year, month, d).getDay();
    if (wd !== 0) count++; // 0 = domingo
  }
  return count;
}

/* ------------------------- Simulated fallback ------------------------- */

/**
 * Conjunto de dados demonstrativos usado como fallback quando o mês
 * selecionado não possui vendas reais. As metas seguem o mês selecionado.
 */
export function makeSimulated(metas: MetaMensal): Metrics {
  const realizadoMes = 27500;
  const realizadoSemana = 7800;
  const realizadoHoje = 2100;
  const diasUteisRestantes = 8;
  const desafioMensal = metas.mensal;
  const desafioSemanal = metas.semanal;
  const desafioDiario = metas.diario;
  const faltaMensal = Math.max(0, desafioMensal - realizadoMes);
  return {
    isSimulated: true,
    rotuloMeta: "Desafio",
    desafioMensal,
    realizadoMes,
    pctMensal: (realizadoMes / desafioMensal) * 100,
    faltaMensal,
    desafioSemanal,
    realizadoSemana,
    pctSemanal: (realizadoSemana / desafioSemanal) * 100,
    faltaSemanal: Math.max(0, desafioSemanal - realizadoSemana),
    desafioDiario,
    realizadoHoje,
    pctDiario: (realizadoHoje / desafioDiario) * 100,
    difDiario: realizadoHoje - desafioDiario,
    diasUteisRestantes,
    necessarioPorDia: diasUteisRestantes > 0 ? faltaMensal / diasUteisRestantes : 0,
    acumulado: (() => {
      const pts: AccumPoint[] = [];
      const total = 30;
      const hoje = 12;
      let acc = 0;
      for (let d = 1; d <= total; d++) {
        acc += d <= hoje ? realizadoMes / hoje : 0;
        pts.push({
          dia: d,
          meta: Math.round((desafioMensal * d) / total),
          realizado: d <= hoje ? Math.round(acc) : null,
          hoje: d === hoje,
        });
      }
      return pts;
    })(),
    semanas: [
      { semana: "Semana 1", periodo: "01/06 - 06/06", desafio: desafioSemanal, realizado: 8500, pct: (8500 / desafioSemanal) * 100 },
      { semana: "Semana 2", periodo: "08/06 - 13/06", desafio: desafioSemanal, realizado: 12000, pct: (12000 / desafioSemanal) * 100 },
      { semana: "Semana 3", periodo: "15/06 - 20/06", desafio: desafioSemanal, realizado: 6000, pct: (6000 / desafioSemanal) * 100 },
      { semana: "Semana 4", periodo: "22/06 - 30/06", desafio: desafioSemanal, realizado: null, pct: null },
    ],
    planos: [
      { posicao: 1, plano: "Platinum", qtd: 18, faturamento: 22000, participacao: 45 },
      { posicao: 2, plano: "Ouro", qtd: 12, faturamento: 15000, participacao: 31 },
      { posicao: 3, plano: "Prata", qtd: 7, faturamento: 8500, participacao: 17 },
      { posicao: 4, plano: "Bronze", qtd: 3, faturamento: 3000, participacao: 7 },
    ],
    ticketMedio: 3750,
    qtdVendas: 34,
    melhorDiaLabel: "03/06/2025",
    melhorDiaValor: 2100,
  };
}

/* --------------------------- Filtering --------------------------- */

export function applyFilters(rows: SaleRow[], f: Filters): SaleRow[] {
  return rows.filter((r) => {
    if (f.responsavel !== "Todos" && r.responsavel !== f.responsavel) return false;
    if (f.empresa !== "Todas" && r.empresa !== f.empresa) return false;
    if (f.cidade !== "Todas" && r.cidade !== f.cidade) return false;
    if (f.plano !== "Todos" && r.plano !== f.plano) return false;
    if (f.pagamento !== "Todos" && r.pagamento !== f.pagamento) return false;
    return true;
  });
}

export function uniqueValues(rows: SaleRow[], key: keyof SaleRow): string[] {
  const set = new Set<string>();
  rows.forEach((r) => {
    const v = String(r[key] ?? "").trim();
    if (v) set.add(v);
  });
  return Array.from(set).sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/* --------------------------- Week ranges --------------------------- */

const fmtDay = (d: number) => String(d).padStart(2, "0");

interface Range {
  label: string;
  startDate: Date;
  endDate: Date;
  periodo: string;
}

function weekRanges(y: number, m: number): Range[] {
  const key = `${y}-${fmtDay(m + 1)}`;
  const config = SEMANAS_POR_MES[key];

  if (config) {
    return config.map((w) => {
      const startDate = new Date(y, w.start[0], w.start[1]);
      const endDate = new Date(y, w.end[0], w.end[1], 23, 59, 59);
      return {
        label: w.label,
        startDate,
        endDate,
        periodo: `${fmtDay(w.start[1])}/${fmtDay(w.start[0] + 1)} - ${fmtDay(w.end[1])}/${fmtDay(w.end[0] + 1)}`,
      };
    });
  }

  const last = new Date(y, m + 1, 0).getDate();
  const mm = fmtDay(m + 1);
  return [
    { label: "Semana 1", start: 1, end: 6 },
    { label: "Semana 2", start: 8, end: 13 },
    { label: "Semana 3", start: 15, end: 20 },
    { label: "Semana 4", start: 22, end: last },
  ].map((w) => ({
    label: w.label,
    startDate: new Date(y, m, w.start),
    endDate: new Date(y, m, w.end, 23, 59, 59),
    periodo: `${fmtDay(w.start)}/${mm} - ${fmtDay(w.end)}/${mm}`,
  }));
}

/* --------------------------- Main compute --------------------------- */

export function computeMetrics(allRows: SaleRow[], filters: Filters): Metrics {
  const rows = applyFilters(allRows, filters);
  const now = new Date();
  const y = Number(filters.ano) || now.getFullYear();
  const m = mesToIndex(filters.mes);
  const rotuloMeta = getRotuloMeta(y, m);
  const totalDays = new Date(y, m + 1, 0).getDate();

  // Período efetivo do mês (pode diferir do mês civil, ex.: Set/2026 até 03/10).
  const periodo = getPeriodo(y, m);
  const custom = hasPeriodoCustom(y, m);

  // Data de referência: hoje se estiver dentro do período; caso contrário,
  // considera o período como encerrado (último dia) para o histórico.
  const isCurrentPeriod = now >= periodo.start && now <= periodo.end;
  const today = isCurrentPeriod ? now : new Date(periodo.end);
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

  const inMonth = rows.filter((r) => r.date && r.date >= periodo.start && r.date <= periodo.end);

  const realizadoMes = inMonth.reduce((s, r) => s + r.valor, 0);

  // Metas históricas correspondentes ao mês/ano selecionado.
  const metas = getMetasDoMes(y, m);

  const desafioMensal = metas.mensal;
  const desafioSemanal = metas.semanal;
  const desafioDiario = metas.diario;

  const pctMensal = (realizadoMes / desafioMensal) * 100;
  const faltaMensal = Math.max(0, desafioMensal - realizadoMes);

  // Semanas do mês (podem atravessar para o mês seguinte, ex.: 27/07 a 01/08).
  // Somam vendas dentro do intervalo, por isso usam `rows` (não `inMonth`).
  const ranges = weekRanges(y, m);
  const currentWeek =
    ranges.find((w) => today >= w.startDate && today <= w.endDate) ??
    ranges[ranges.length - 1];
  const realizadoSemana = rows
    .filter((r) => r.date && r.date >= currentWeek.startDate && r.date <= currentWeek.endDate)
    .reduce((s, r) => s + r.valor, 0);
  const pctSemanal = (realizadoSemana / desafioSemanal) * 100;
  const faltaSemanal = Math.max(0, desafioSemanal - realizadoSemana);

  // Hoje
  const realizadoHoje = inMonth
    .filter((r) => sameDay(r.date!, today))
    .reduce((s, r) => s + r.valor, 0);
  const pctDiario = (realizadoHoje / desafioDiario) * 100;
  const difDiario = realizadoHoje - desafioDiario;

  // Ritmo
  const diasUteisRestantes = custom
    ? businessDaysUntil(today, periodo.end)
    : businessDaysRemaining(today);
  const necessarioPorDia = diasUteisRestantes > 0 ? faltaMensal / diasUteisRestantes : 0;

  // Acumulado diário (percorre o período efetivo, dia a dia)
  const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const perDayMap = new Map<string, number>();
  inMonth.forEach((r) => {
    const k = dayKey(r.date!);
    perDayMap.set(k, (perDayMap.get(k) ?? 0) + r.valor);
  });
  const startDay =
    INICIO_GRAFICO_POR_MES[`${y}-${String(m + 1).padStart(2, "0")}`] ?? periodo.start.getDate();
  const chartStart = new Date(y, m, startDay);
  const chartEnd = new Date(periodo.end.getFullYear(), periodo.end.getMonth(), periodo.end.getDate());
  const dias: Date[] = [];
  for (let d = new Date(chartStart); d <= chartEnd; d.setDate(d.getDate() + 1)) {
    dias.push(new Date(d));
  }
  const spanDays = dias.length;
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const acumulado: AccumPoint[] = [];
  let acc = 0;
  dias.forEach((d, i) => {
    acc += perDayMap.get(dayKey(d)) ?? 0;
    const overflow = d.getMonth() !== m;
    acumulado.push({
      dia: overflow ? totalDays + d.getDate() : d.getDate(),
      label: overflow ? `${fmtDay(d.getDate())}/${fmtDay(d.getMonth() + 1)}` : String(d.getDate()),
      meta: Math.round((desafioMensal * (i + 1)) / spanDays),
      realizado: d <= todayStart ? Math.round(acc) : null,
      hoje: sameDay(d, today),
    });
  });


  // Evolução semanal
  const semanas: WeekRow[] = ranges.map((w) => {
    const real = rows
      .filter((r) => r.date && r.date >= w.startDate && r.date <= w.endDate)
      .reduce((s, r) => s + r.valor, 0);
    const future = w.startDate > today;
    return {
      semana: w.label,
      periodo: w.periodo,
      desafio: desafioSemanal,
      realizado: future && real === 0 ? null : real,
      pct: future && real === 0 ? null : (real / desafioSemanal) * 100,
    };
  });

  // Ranking por tipo de plano
  const grupos = new Map<string, { qtd: number; fat: number }>();
  inMonth.forEach((r) => {
    const key = r.plano || "Sem plano";
    const g = grupos.get(key) ?? { qtd: 0, fat: 0 };
    g.qtd += 1;
    g.fat += r.valor;
    grupos.set(key, g);
  });
  const planos: PlanoRow[] = Array.from(grupos.entries())
    .map(([plano, g]) => ({ plano, qtd: g.qtd, faturamento: g.fat }))
    .sort((a, b) => b.faturamento - a.faturamento)
    .slice(0, 6)
    .map((p, i) => ({
      ...p,
      plano: titleCase(p.plano),
      posicao: i + 1,
      participacao: realizadoMes > 0 ? (p.faturamento / realizadoMes) * 100 : 0,
    }));

  // Resumo
  const qtdVendas = inMonth.length;

  // Ticket médio apenas dos planos principais (PLATINUM, OURO, PRATA, BRONZE)
  const planosValidosTicket = new Set(["PLATINUM", "OURO", "PRATA", "BRONZE"]);
  const vendasTicket = inMonth.filter((r) => {
    const planoNorm = String(r.plano ?? "").trim().toUpperCase();
    return planosValidosTicket.has(planoNorm);
  });
  const qtdVendasTicket = vendasTicket.length;
  const totalTicket = vendasTicket.reduce((s, r) => s + r.valor, 0);
  const ticketMedio = qtdVendasTicket > 0 ? totalTicket / qtdVendasTicket : 0;
  let melhorData: Date | null = null;
  let melhorValor = 0;
  const diasPeriodo: Date[] = [];
  for (
    let d = new Date(periodo.start.getFullYear(), periodo.start.getMonth(), periodo.start.getDate());
    d <= periodo.end;
    d.setDate(d.getDate() + 1)
  ) {
    diasPeriodo.push(new Date(d));
  }
  diasPeriodo.forEach((d) => {
    const v = perDayMap.get(dayKey(d)) ?? 0;
    if (v > melhorValor) {
      melhorValor = v;
      melhorData = d;
    }
  });
  const melhorDiaLabel = melhorData ? MES_LABEL(melhorData) : "—";

  return {
    isSimulated: false,
    rotuloMeta,
    desafioMensal,
    realizadoMes,
    pctMensal,
    faltaMensal,
    desafioSemanal,
    realizadoSemana,
    pctSemanal,
    faltaSemanal,
    desafioDiario,
    realizadoHoje,
    pctDiario,
    difDiario,
    diasUteisRestantes,
    necessarioPorDia,
    acumulado,
    semanas,
    planos,
    ticketMedio,
    qtdVendas,
    melhorDiaLabel,
    melhorDiaValor: melhorValor,
  };
}

function titleCase(s: string): string {
  return s
    .toLowerCase()
    .replace(/(^|\s|-)(\p{L})/gu, (_m, sep, ch) => sep + ch.toUpperCase());
}
