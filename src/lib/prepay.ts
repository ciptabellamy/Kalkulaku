import { annuityPayment } from "@/lib/calc";

// Simulasi bayar ekstra dan pelunasan sebagian untuk pinjaman berbunga efektif (anuitas).

export interface PrepayInput {
  balance: number; // sisa pokok saat ini
  remainingMonths: number; // sisa tenor (bulan)
  annualRate: number; // bunga efektif per tahun (%)
  extraMonthly: number; // bayar ekstra per bulan, mulai bulan depan
  lumpSum: number; // pelunasan sebagian satu kali, sekarang
  penaltyPercent: number; // pinalti pelunasan sebagian, % dari jumlah yang dibayar sekarang
}

export interface PayoffPlan {
  months: number; // lama sampai lunas
  monthlyPayment: number;
  totalInterest: number;
  totalPaid: number; // jumlah semua cicilan (tanpa pelunasan sekarang dan pinalti)
}

export interface ShortenPlan extends PayoffPlan {
  lumpPaid: number;
  penalty: number;
  totalOutlay: number; // pelunasan sekarang + pinalti + semua cicilan
  monthsSaved: number;
  interestSaved: number;
  netSaving: number; // penghematan bersih setelah pinalti
}

export interface LowerPaymentPlan extends PayoffPlan {
  penalty: number;
  interestSaved: number;
  netSaving: number;
  monthlyDrop: number;
}

export interface SensitivityRow {
  extra: number;
  months: number;
  monthsSaved: number;
  interestSaved: number;
}

export interface PrepayResult {
  valid: boolean;
  warnings: string[];
  base: PayoffPlan;
  shorten: ShortenPlan;
  lowerPayment: LowerPaymentPlan | null; // hanya bila ada pelunasan sebagian
  sensitivity: SensitivityRow[];
}

const EMPTY_PLAN: PayoffPlan = { months: 0, monthlyPayment: 0, totalInterest: 0, totalPaid: 0 };

const invalid = (warnings: string[]): PrepayResult => ({
  valid: false,
  warnings,
  base: EMPTY_PLAN,
  shorten: { ...EMPTY_PLAN, lumpPaid: 0, penalty: 0, totalOutlay: 0, monthsSaved: 0, interestSaved: 0, netSaving: 0 },
  lowerPayment: null,
  sensitivity: [],
});

// Simulasi bulan demi bulan sampai lunas dengan cicilan tetap
export const simulatePayoff = (balance: number, monthlyRate: number, payment: number, maxMonths = 1200): PayoffPlan => {
  let b = balance;
  let months = 0;
  let interest = 0;
  let paid = 0;
  while (b > 0.005 && months < maxMonths) {
    const i = b * monthlyRate;
    const principalPart = payment - i;
    if (principalPart <= 0) break; // cicilan tidak cukup menutup bunga
    months++;
    interest += i;
    if (principalPart >= b) {
      paid += b + i;
      b = 0;
    } else {
      paid += payment;
      b -= principalPart;
    }
  }
  return { months, monthlyPayment: payment, totalInterest: interest, totalPaid: paid };
};

export const calculatePrepay = (input: PrepayInput): PrepayResult => {
  const m = Math.round(input.remainingMonths);
  const warnings: string[] = [];

  if (!(input.balance > 0)) return invalid(["Isi sisa pokok pinjaman."]);
  if (!(m >= 1)) return invalid(["Isi sisa tenor minimal 1 bulan."]);

  const r = Math.min(100, Math.max(0, input.annualRate)) / 100 / 12;
  const extra = Math.max(0, input.extraMonthly);
  const lump = Math.max(0, input.lumpSum);
  const penaltyRate = Math.min(100, Math.max(0, input.penaltyPercent)) / 100;

  // Tanpa bayar ekstra
  const monthly = annuityPayment(input.balance, r, m);
  const base: PayoffPlan = {
    months: m,
    monthlyPayment: monthly,
    totalInterest: monthly * m - input.balance,
    totalPaid: monthly * m,
  };

  // Pelunasan sebagian sekarang, lalu cicilan tetap ditambah bayar ekstra: tenor lebih pendek
  const lumpPaid = Math.min(lump, input.balance);
  const lumpPenalty = lumpPaid * penaltyRate;
  const balanceAfter = input.balance - lumpPaid;
  const payment = monthly + extra;
  const sim =
    balanceAfter > 0 ? simulatePayoff(balanceAfter, r, payment) : { ...EMPTY_PLAN, monthlyPayment: payment };
  if (lump > input.balance) warnings.push("Pelunasan sebagian melebihi sisa pokok, jadi dihitung sebagai pelunasan penuh.");

  const shorten: ShortenPlan = {
    ...sim,
    monthlyPayment: payment,
    lumpPaid,
    penalty: lumpPenalty,
    totalOutlay: lumpPaid + lumpPenalty + sim.totalPaid,
    monthsSaved: Math.max(0, m - sim.months),
    interestSaved: base.totalInterest - sim.totalInterest,
    netSaving: base.totalPaid - (lumpPaid + lumpPenalty + sim.totalPaid),
  };

  // Pilihan lain untuk pelunasan sebagian: tenor tetap, cicilan lebih kecil
  let lowerPayment: LowerPaymentPlan | null = null;
  if (lumpPaid > 0 && balanceAfter > 0) {
    const lowered = annuityPayment(balanceAfter, r, m);
    const interest = lowered * m - balanceAfter;
    lowerPayment = {
      months: m,
      monthlyPayment: lowered,
      totalInterest: interest,
      totalPaid: lowered * m,
      penalty: lumpPenalty,
      interestSaved: base.totalInterest - interest,
      netSaving: base.totalInterest - interest - lumpPenalty,
      monthlyDrop: monthly - lowered,
    };
  }

  // Perbandingan beberapa besaran bayar ekstra (tanpa pelunasan sebagian)
  const steps = [0.1, 0.25, 0.5, 1]
    .map((f) => Math.max(50000, Math.round((monthly * f) / 50000) * 50000))
    .filter((v, i, arr) => arr.indexOf(v) === i);
  const sensitivity: SensitivityRow[] = steps.map((e) => {
    const s = simulatePayoff(input.balance, r, monthly + e);
    return {
      extra: e,
      months: s.months,
      monthsSaved: Math.max(0, m - s.months),
      interestSaved: base.totalInterest - s.totalInterest,
    };
  });

  if (extra === 0 && lump === 0) warnings.push("Isi bayar ekstra per bulan atau pelunasan sebagian untuk melihat penghematan.");

  return { valid: true, warnings, base, shorten, lowerPayment, sensitivity };
};

export const formatDuration = (months: number): string => {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  if (years === 0) return `${rest} bulan`;
  return rest === 0 ? `${years} tahun` : `${years} tahun ${rest} bulan`;
};
