import type { TabConfig } from "@/lib/tabs";

// Parameter URL untuk tautan skenario dan hasil yang dibagikan.
// Semua nilai divalidasi dan dibatasi; nilai yang tidak valid diabaikan.

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const readNumber = (p: URLSearchParams, key: string, lo: number, hi: number): number | undefined => {
  const raw = p.get(key);
  if (raw === null || raw.trim() === "") return undefined;
  const n = Number(raw.replace(",", "."));
  return Number.isFinite(n) ? clamp(n, lo, hi) : undefined;
};

const readInt = (p: URLSearchParams, key: string, lo: number, hi: number): number | undefined => {
  const n = readNumber(p, key, lo, hi);
  return n === undefined ? undefined : Math.round(n);
};

const readEnum = <T extends string>(p: URLSearchParams, key: string, allowed: readonly T[]): T | undefined => {
  const raw = p.get(key);
  return allowed.find((a) => a === raw);
};

const nearestOption = (options: { value: number }[], value: number): number =>
  options.reduce((best, o) => (Math.abs(o.value - value) < Math.abs(best - value) ? o.value : best), options[0].value);

export const buildShareUrl = (origin: string, path: string, query: URLSearchParams): string => {
  const q = new URLSearchParams(query);
  q.set("utm_source", "whatsapp");
  q.set("utm_medium", "share");
  q.set("utm_campaign", "hasil");
  return `${origin}${path}?${q.toString()}`;
};

/* ───────── Kalkulator kendaraan, multiguna, KPR ───────── */

export type Method = "flat" | "anuitas";

export interface CalcParams {
  price?: number;
  downPayment?: number;
  interestRate?: number;
  tenorMonths?: number;
  adminFee?: number;
  insuranceFee?: number;
  method?: Method;
  fixedYears?: number;
  floatingRate?: number;
}

export const parseCalcParams = (search: string, config: TabConfig): CalcParams => {
  const p = new URLSearchParams(search);
  const out: CalcParams = {};

  const price = readInt(p, "harga", 0, 1e13);
  if (price !== undefined && price > 0) out.price = price;
  if (config.hasDownPayment) {
    const dp = readNumber(p, "dp", 0, 100);
    if (dp !== undefined) out.downPayment = dp;
  }
  const rate = readNumber(p, "bunga", 0, 100);
  if (rate !== undefined) out.interestRate = rate;
  const tenor = readInt(p, "tenor", 1, 1200);
  if (tenor !== undefined && config.tenorOptions.length > 0) out.tenorMonths = config.maxTenorMonths && tenor <= config.maxTenorMonths ? tenor : nearestOption(config.tenorOptions, tenor);
  const admin = readInt(p, "admin", 0, 1e12);
  if (admin !== undefined) out.adminFee = admin;
  const insurance = readInt(p, "asuransi", 0, 1e12);
  if (insurance !== undefined) out.insuranceFee = insurance;
  const method = readEnum<Method>(p, "metode", ["flat", "anuitas"]);
  if (method && (method === "anuitas" || config.allowFlat)) out.method = method;
  if (config.hasFloating) {
    const fixed = readNumber(p, "fixed", 1, 100);
    if (fixed !== undefined) out.fixedYears = fixed;
    const floating = readNumber(p, "floating", 0, 100);
    if (floating !== undefined) out.floatingRate = floating;
  }
  return out;
};

export interface CalcShareState {
  config: TabConfig;
  price: number;
  downPayment: number;
  interestRate: number;
  tenorMonths: number;
  adminFee: number;
  insuranceFee: number;
  method: Method;
  fixedYears: number;
  floatingInput: string; // kosong = otomatis
}

export const buildCalcQuery = (s: CalcShareState): URLSearchParams => {
  const q = new URLSearchParams();
  q.set("harga", String(Math.round(s.price)));
  if (s.config.hasDownPayment) q.set("dp", String(s.downPayment));
  q.set("bunga", String(s.interestRate));
  q.set("tenor", String(s.tenorMonths));
  if (s.adminFee > 0) q.set("admin", String(Math.round(s.adminFee)));
  if (s.insuranceFee > 0) q.set("asuransi", String(Math.round(s.insuranceFee)));
  if (s.config.allowFlat) q.set("metode", s.method);
  if (s.config.hasFloating) {
    q.set("fixed", String(s.fixedYears));
    const floating = s.floatingInput.trim().replace(",", ".");
    if (floating !== "" && Number.isFinite(Number(floating))) q.set("floating", floating);
  }
  return q;
};

/* ───────── Refinancing ───────── */

export type LoanKindParam = "kendaraan" | "multiguna" | "kpr";
export type InterestTypeParam = "flat" | "efektif";

export interface RefiParams {
  kind?: LoanKindParam;
  originalPrincipal?: number;
  originalTenor?: number;
  oldType?: InterestTypeParam;
  oldRate?: number;
  penaltyPercent?: number;
  paidInstallments?: number;
  currentBalance?: number;
  differentialInput?: string; // digit saja
  newType?: InterestTypeParam;
  newRate?: number;
  newTenorInput?: string; // digit saja
  newAdminFee?: number;
  financeCosts?: boolean;
}

export const parseRefiParams = (search: string): RefiParams => {
  const p = new URLSearchParams(search);
  const out: RefiParams = {};
  const kind = readEnum<LoanKindParam>(p, "jenis", ["kendaraan", "multiguna", "kpr"]);
  if (kind) out.kind = kind;
  const principal = readInt(p, "pokok", 0, 1e13);
  if (principal !== undefined && principal > 0) out.originalPrincipal = principal;
  const tenor = readInt(p, "tenorawal", 1, 1200);
  if (tenor !== undefined) out.originalTenor = tenor;
  const oldType = readEnum<InterestTypeParam>(p, "tipe", ["flat", "efektif"]);
  if (oldType) out.oldType = oldType;
  const oldRate = readNumber(p, "bunga", 0, 100);
  if (oldRate !== undefined) out.oldRate = oldRate;
  const penalty = readNumber(p, "pinalti", 0, 100);
  if (penalty !== undefined) out.penaltyPercent = penalty;
  const paid = readInt(p, "bayar", 0, 1200);
  if (paid !== undefined) out.paidInstallments = paid;
  const balance = readInt(p, "sisa", 0, 1e13);
  if (balance !== undefined) out.currentBalance = balance;
  const diff = readInt(p, "selisih", 0, 1e13);
  if (diff !== undefined && p.get("selisih") !== "") out.differentialInput = String(diff);
  const newType = readEnum<InterestTypeParam>(p, "tipebaru", ["flat", "efektif"]);
  if (newType) out.newType = newType;
  const newRate = readNumber(p, "baru", 0, 100);
  if (newRate !== undefined) out.newRate = newRate;
  const newTenor = readInt(p, "tenorbaru", 1, 1200);
  if (newTenor !== undefined) out.newTenorInput = String(newTenor);
  const admin = readInt(p, "adminbaru", 0, 1e12);
  if (admin !== undefined) out.newAdminFee = admin;
  const cost = readEnum<"dibiayai" | "tunai">(p, "biaya", ["dibiayai", "tunai"]);
  if (cost) out.financeCosts = cost === "dibiayai";
  return out;
};

export interface RefiShareState {
  kind: LoanKindParam;
  originalPrincipal: number;
  originalTenor: number;
  oldType: InterestTypeParam;
  oldRate: number;
  penaltyPercent: number;
  paidInstallments: number;
  currentBalance: number;
  differentialInput: string;
  newType: InterestTypeParam;
  newRate: number;
  newTenorInput: string;
  newAdminFee: number;
  financeCosts: boolean;
}

export const buildRefiQuery = (s: RefiShareState): URLSearchParams => {
  const q = new URLSearchParams();
  q.set("jenis", s.kind);
  q.set("pokok", String(Math.round(s.originalPrincipal)));
  q.set("tenorawal", String(s.originalTenor));
  q.set("tipe", s.oldType);
  q.set("bunga", String(s.oldRate));
  q.set("pinalti", String(s.penaltyPercent));
  if (s.currentBalance > 0) q.set("sisa", String(Math.round(s.currentBalance)));
  else q.set("bayar", String(s.paidInstallments));
  if (s.oldType === "flat" && s.differentialInput !== "") q.set("selisih", s.differentialInput);
  q.set("tipebaru", s.newType);
  q.set("baru", String(s.newRate));
  if (s.newTenorInput !== "") q.set("tenorbaru", s.newTenorInput);
  q.set("adminbaru", String(Math.round(s.newAdminFee)));
  q.set("biaya", s.financeCosts ? "dibiayai" : "tunai");
  return q;
};

/* ───────── Konversi bunga flat dan efektif ───────── */

export type ConverterMode = "flat" | "efektif";

export interface ConverterParams {
  mode?: ConverterMode;
  rate?: number;
  tenor?: number;
  principal?: number;
}

export const parseConverterParams = (search: string): ConverterParams => {
  const p = new URLSearchParams(search);
  const out: ConverterParams = {};
  let mode = readEnum<ConverterMode>(p, "mode", ["flat", "efektif"]);
  if (!mode) mode = p.has("flat") ? "flat" : p.has("efektif") ? "efektif" : undefined;
  if (mode) {
    out.mode = mode;
    const rate = readNumber(p, mode, 0, 100);
    if (rate !== undefined) out.rate = rate;
  }
  const tenor = readInt(p, "tenor", 1, 360);
  if (tenor !== undefined) out.tenor = tenor;
  const principal = readInt(p, "pokok", 0, 1e13);
  if (principal !== undefined && principal > 0) out.principal = principal;
  return out;
};

export const buildConverterQuery = (mode: ConverterMode, rate: number, tenor: number, principal: number): URLSearchParams => {
  const q = new URLSearchParams();
  q.set("mode", mode);
  q.set(mode, String(rate));
  q.set("tenor", String(tenor));
  q.set("pokok", String(Math.round(principal)));
  return q;
};

/* ───────── Pelunasan dipercepat (bayar ekstra) ───────── */

export interface PrepayParams {
  balance?: number;
  remainingMonths?: number;
  annualRate?: number;
  extraMonthly?: number;
  lumpSum?: number;
  penaltyPercent?: number;
}

export const parsePrepayParams = (search: string): PrepayParams => {
  const p = new URLSearchParams(search);
  const out: PrepayParams = {};
  const balance = readInt(p, "sisa", 0, 1e13);
  if (balance !== undefined && balance > 0) out.balance = balance;
  const months = readInt(p, "tenor", 1, 600);
  if (months !== undefined) out.remainingMonths = months;
  const rate = readNumber(p, "bunga", 0, 100);
  if (rate !== undefined) out.annualRate = rate;
  const extra = readInt(p, "ekstra", 0, 1e12);
  if (extra !== undefined) out.extraMonthly = extra;
  const lump = readInt(p, "sekaligus", 0, 1e13);
  if (lump !== undefined) out.lumpSum = lump;
  const penalty = readNumber(p, "pinalti", 0, 100);
  if (penalty !== undefined) out.penaltyPercent = penalty;
  return out;
};

export const buildPrepayQuery = (s: Required<PrepayParams>): URLSearchParams => {
  const q = new URLSearchParams();
  q.set("sisa", String(Math.round(s.balance)));
  q.set("tenor", String(s.remainingMonths));
  q.set("bunga", String(s.annualRate));
  if (s.extraMonthly > 0) q.set("ekstra", String(Math.round(s.extraMonthly)));
  if (s.lumpSum > 0) q.set("sekaligus", String(Math.round(s.lumpSum)));
  if (s.penaltyPercent > 0) q.set("pinalti", String(s.penaltyPercent));
  return q;
};
