// Core data layer for the META DE VENDAS dashboard.
import { externalSupabase } from "@/lib/external-supabase";


export const SHEET_CSV_URL =
  "https://docs.google.com/spreadsheets/d/1HnYDs_jCm67cken5p3tQ3N_3v8NiORsjBNLCwXwypEk/gviz/tq?tqx=out:csv&gid=1638124845";

export const MAKE_WEBHOOK_URL =
  "https://hook.us1.make.com/zhgilgemm94769fx97nakeoobbqbvuv4";

// Business challenge configuration (not present in the sheet).
// Metas padrão (fallback quando o mês não estiver configurado abaixo).
export const DESAFIO_MENSAL = 40000;
export const DESAFIO_SEMANAL = 10000;
export const DESAFIO_DIARIO = DESAFIO_SEMANAL / 6; // 1666.67

// Nomes dos meses (índice 0 = Janeiro).
export const MESES = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export interface MetaMensal {
  mensal: number;
  semanal: number;
  diario: number;
}

/**
 * Metas históricas por mês. Chave no formato "AAAA-MM" (mês de 01 a 12).
 * Para adicionar novos meses no futuro, basta acrescentar uma nova linha aqui.
 */
export const METAS_POR_MES: Record<string, { mensal: number; semanal: number }> = {
  "2026-06": { mensal: 40000, semanal: 10000 }, // Junho/2026
  "2026-07": { mensal: 40000, semanal: 10000 }, // Julho/2026
  "2026-08": { mensal: 50000, semanal: 12500 }, // Agosto/2026
  "2026-09": { mensal: 40000, semanal: 10000 }, // Setembro/2026
  "2026-10": { mensal: 40000, semanal: 10000 }, // Outubro/2026
  "2026-11": { mensal: 40000, semanal: 10000 }, // Novembro/2026
  "2026-12": { mensal: 30000, semanal: 7500 }, // Dezembro/2026
};

// Meta padrão usada quando o mês selecionado não estiver configurado acima.
export const META_PADRAO = { mensal: DESAFIO_MENSAL, semanal: DESAFIO_SEMANAL };

/** Retorna as metas (mensal/semanal/diária) do mês informado. */
export function getMetasDoMes(ano: number, mes0: number): MetaMensal {
  const key = `${ano}-${String(mes0 + 1).padStart(2, "0")}`;
  const base = METAS_POR_MES[key] ?? META_PADRAO;
  return { mensal: base.mensal, semanal: base.semanal, diario: base.semanal / 6 };
}

/** Converte o nome do mês para o índice 0-11 (fallback: mês atual). */
export function mesToIndex(nome: string): number {
  const i = MESES.indexOf(nome);
  return i >= 0 ? i : new Date().getMonth();
}

/* --------------------------- Semanas por mês --------------------------- */

/**
 * Configuração de semanas específicas por mês. Chave "AAAA-MM".
 * Cada semana define início e fim como [mês0, dia] (mês0 = 0-11), permitindo
 * que uma semana atravesse para o mês seguinte (ex.: 27/07 a 01/08).
 * Meses sem configuração aqui usam as semanas padrão calculadas no metrics.
 */
export interface SemanaConfig {
  label: string;
  start: [number, number]; // [mes0, dia]
  end: [number, number]; // [mes0, dia]
}

export const SEMANAS_POR_MES: Record<string, SemanaConfig[]> = {
  "2026-07": [
    { label: "Semana 1", start: [6, 6], end: [6, 11] },
    { label: "Semana 2", start: [6, 13], end: [6, 18] },
    { label: "Semana 3", start: [6, 20], end: [6, 25] },
    { label: "Semana 4", start: [6, 27], end: [7, 1] },
  ],
  "2026-08": [
    { label: "Semana 1", start: [7, 3], end: [7, 8] },
    { label: "Semana 2", start: [7, 10], end: [7, 15] },
    { label: "Semana 3", start: [7, 17], end: [7, 22] },
    { label: "Semana 4", start: [7, 24], end: [7, 31] },
  ],
  "2026-09": [
    { label: "Semana 1", start: [8, 1], end: [8, 5] },
    { label: "Semana 2", start: [8, 7], end: [8, 12] },
    { label: "Semana 3", start: [8, 14], end: [8, 19] },
    { label: "Semana 4", start: [8, 21], end: [8, 30] },
  ],
  "2026-10": [
    { label: "Semana 1", start: [9, 5], end: [9, 10] },
    { label: "Semana 2", start: [9, 12], end: [9, 17] },
    { label: "Semana 3", start: [9, 19], end: [9, 24] },
    { label: "Semana 4", start: [9, 26], end: [9, 31] },
  ],
  "2026-11": [
    { label: "Semana 1", start: [10, 3], end: [10, 7] },
    { label: "Semana 2", start: [10, 9], end: [10, 14] },
    { label: "Semana 3", start: [10, 16], end: [10, 21] },
    { label: "Semana 4", start: [10, 23], end: [10, 30] },
  ],
  "2026-12": [
    { label: "Semana 1", start: [11, 1], end: [11, 6] },
    { label: "Semana 2", start: [11, 7], end: [11, 13] },
    { label: "Semana 3", start: [11, 14], end: [11, 20] },
    { label: "Semana 4", start: [11, 21], end: [11, 31] },
  ],
};

/**
 * Primeiro dia exibido no gráfico "Previsto x Realizado Acumulado" por mês.
 * Usado apenas onde o mês começa em um dia diferente de 1 (ex.: Agosto/2026).
 */
export const INICIO_GRAFICO_POR_MES: Record<string, number> = {
  "2026-08": 3,
  "2026-10": 5,
  "2026-11": 3,
  "2026-12": 1,
};

/**
 * Período efetivo de contabilização por mês (quando difere do mês civil).
 * start/end no formato [mes0, dia]. Ex.: Setembro/2026 fecha em 03/10/2026,
 * então Outubro/2026 começa em 04/10/2026.
 */
export const PERIODOS_POR_MES: Record<string, { start: [number, number]; end: [number, number] }> = {
  "2026-09": { start: [8, 1], end: [9, 3] },
  "2026-10": { start: [9, 4], end: [9, 31] },
};

/** Retorna início/fim (inclusive) do período efetivo do mês. */
export function getPeriodo(ano: number, mes0: number): { start: Date; end: Date } {
  const key = `${ano}-${String(mes0 + 1).padStart(2, "0")}`;
  const p = PERIODOS_POR_MES[key];
  if (p) {
    return {
      start: new Date(ano, p.start[0], p.start[1]),
      end: new Date(ano, p.end[0], p.end[1], 23, 59, 59, 999),
    };
  }
  return {
    start: new Date(ano, mes0, 1),
    end: new Date(ano, mes0 + 1, 0, 23, 59, 59, 999),
  };
}

/** Indica se o mês possui período efetivo customizado. */
export function hasPeriodoCustom(ano: number, mes0: number): boolean {
  return `${ano}-${String(mes0 + 1).padStart(2, "0")}` in PERIODOS_POR_MES;
}



export interface SaleRow {
  valor: number;
  date: Date | null;
  plano: string;
  responsavel: string;
  empresa: string;
  cidade: string;
  pagamento: string;
}

export interface Filters {
  mes: string;
  ano: string;
  responsavel: string;
  empresa: string;
  cidade: string;
  plano: string;
  pagamento: string;
}

/** Filtros padrão: mês e ano atuais, demais em "Todos". */
export function defaultFilters(): Filters {
  const now = new Date();
  let y = now.getFullYear();
  let m = now.getMonth();
  // Se hoje ainda pertence ao fechamento do mês anterior, abre nele.
  const prevY = m === 0 ? y - 1 : y;
  const prevM = m === 0 ? 11 : m - 1;
  const prev = getPeriodo(prevY, prevM);
  if (now >= prev.start && now <= prev.end) {
    y = prevY;
    m = prevM;
  }
  return {
    mes: MESES[m],
    ano: String(y),
    responsavel: "Todos",
    empresa: "Todas",
    cidade: "Todas",
    plano: "Todos",
    pagamento: "Todos",
  };
}

/* ----------------------------- Formatting ----------------------------- */

export function formatarMoeda(valor: number): string {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor || 0);
}

export function formatarPercentual(valor: number, decimals = 0): string {
  return `${new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(valor || 0)}%`;
}

/* --------------------------- Color by percent ------------------------- */

export type StatusColor = "red" | "yellow" | "green";

export function statusFromPercent(pct: number): StatusColor {
  if (pct >= 100) return "green";
  if (pct >= 80) return "yellow";
  return "red";
}

export const COLOR_HEX: Record<StatusColor, string> = {
  red: "#ff3b30",
  yellow: "#facc15",
  green: "#35c94a",
};

export function colorHexFromPercent(pct: number): string {
  return COLOR_HEX[statusFromPercent(pct)];
}

/** Retorna a nomenclatura de acompanhamento usada no mês informado. */
export function getRotuloMeta(ano: number, mes0: number): "Meta" | "Desafio" {
  return ano === 2026 && mes0 === 11 ? "Meta" : "Desafio";
}

/** Texto padrão de acima/abaixo da meta ou desafio. */
export function statusTexto(
  pct: number,
  escopo: string,
  rotulo: "Meta" | "Desafio" = "Desafio",
): string {
  const rounded = Math.round(pct);
  const feminino = rotulo === "Meta";
  if (rounded === 100) return `${rotulo} atingid${feminino ? "a" : "o"}`;
  const artigo = feminino ? "da" : "do";
  if (rounded < 100) return `${100 - rounded}% abaixo ${artigo} ${rotulo.toLowerCase()} ${escopo}`;
  return `${rounded - 100}% acima ${artigo} ${rotulo.toLowerCase()} ${escopo}`;
}

/* ------------------------------ Parsing ------------------------------ */

/** Converte valores BR e US ("$803.33", "1.199,99", "R$ 1.199,99"). */
export function parseValor(raw: unknown): number {
  if (raw == null) return 0;
  if (typeof raw === "number") return raw;
  let s = String(raw).trim();
  if (!s) return 0;
  s = s.replace(/[R$\s]/gi, "").replace(/[^\d.,-]/g, "");
  if (!s) return 0;

  const hasComma = s.includes(",");
  const hasDot = s.includes(".");

  if (hasComma && hasDot) {
    // O último separador é o decimal.
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) {
      s = s.replace(/\./g, "").replace(",", ".");
    } else {
      s = s.replace(/,/g, "");
    }
  } else if (hasComma) {
    s = s.replace(",", ".");
  } else if (hasDot) {
    // Apenas ponto: decimal (2 casas) ou milhar (3 casas).
    const after = s.split(".").pop() ?? "";
    if (after.length === 3 && s.split(".").length === 2) {
      s = s.replace(/\./g, ""); // milhar: "1.199" -> 1199
    }
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/** Interpreta DATA_VENDA_OK em vários formatos. Ignora DATA VENDA. */
export function parseData(raw: unknown): Date | null {
  if (raw == null) return null;
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw;
  const s = String(raw).trim();
  if (!s) return null;

  // dd/mm/yyyy (com hora opcional)
  const br = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (br) {
    const [, d, m, y, hh, mm, ss] = br;
    const date = new Date(+y, +m - 1, +d, +(hh ?? 0), +(mm ?? 0), +(ss ?? 0));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  // yyyy-mm-dd
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) {
    const [, y, m, d] = iso;
    const date = new Date(+y, +m - 1, +d);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const fallback = new Date(s);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

/* ------------------------------ CSV ------------------------------ */

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") {
      field += c;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

function normalizeKey(k: string): string {
  return k
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
}

const PLANO_KEYS = ["PLANO", "TIPO_PLANO", "TIPO_DE_PLANO", "TIPO_DE_SERVICO"];

export function parseSheet(csvText: string): SaleRow[] {
  const matrix = parseCsv(csvText);
  if (matrix.length < 2) return [];
  const header = matrix[0].map(normalizeKey);

  const idx = (candidates: string[]) =>
    candidates.map((c) => header.indexOf(c)).find((i) => i >= 0) ?? -1;

  const iValor = idx(["VALOR"]);
  const iData = idx(["DATA_VENDA_OK"]);
  const iPlano = idx(PLANO_KEYS);
  const iResp = idx(["RESP_VENDA", "RESPONSAVEL", "RESP"]);
  const iEmpresa = idx(["EMPRESA"]);
  const iCidade = idx(["CIDADE"]);
  const iPagamento = idx(["PAGAMENTO"]);

  const out: SaleRow[] = [];
  for (let r = 1; r < matrix.length; r++) {
    const cols = matrix[r];
    if (!cols || cols.length === 0) continue;
    const valor = iValor >= 0 ? parseValor(cols[iValor]) : 0;
    const date = iData >= 0 ? parseData(cols[iData]) : null;
    if (valor === 0 && !date) continue;
    out.push({
      valor,
      date,
      plano: (iPlano >= 0 ? cols[iPlano] : "").trim() || "Sem plano",
      responsavel: (iResp >= 0 ? cols[iResp] : "").trim(),
      empresa: (iEmpresa >= 0 ? cols[iEmpresa] : "").trim(),
      cidade: (iCidade >= 0 ? cols[iCidade] : "").trim(),
      pagamento: (iPagamento >= 0 ? cols[iPagamento] : "").trim(),
    });
  }
  return out;
}

/** Carrega as vendas direto da tabela leads_plano_manutencao (Supabase externo). */
export async function fetchSheet(): Promise<SaleRow[]> {
  const PAGE = 1000;
  const out: SaleRow[] = [];

  for (let from = 0; ; from += PAGE) {
    const { data, error } = await externalSupabase
      .from("leads_plano_manutencao")
      .select("valor, dt_venda, plano, resp_venda, empresa, cidade, pagamento")
      .range(from, from + PAGE - 1);

    if (error) throw new Error(`Falha ao carregar dados (${error.message})`);
    const rows = (data ?? []) as Record<string, unknown>[];

    for (const r of rows) {
      const valor = parseValor(r["valor"]);
      const date = parseData(r["dt_venda"]);
      if (valor === 0 && !date) continue;
      out.push({
        valor,
        date,
        plano: String(r["plano"] ?? "").trim() || "Sem plano",
        responsavel: String(r["resp_venda"] ?? "").trim(),
        empresa: String(r["empresa"] ?? "").trim(),
        cidade: String(r["cidade"] ?? "").trim(),
        pagamento: String(r["pagamento"] ?? "").trim(),
      });
    }

    if (rows.length < PAGE) break;
  }

  return out;
}

export async function triggerMakeRefresh(): Promise<void> {
  try {
    await fetch(MAKE_WEBHOOK_URL, {
      method: "POST",
      mode: "no-cors",
      cache: "no-store",
    });
  } catch {
    // no-cors: ignoramos o resultado, o Make é acionado em segundo plano.
  }
}
