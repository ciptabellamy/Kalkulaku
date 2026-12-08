import { annuityPayment } from "@/lib/calc";

// Bunga bulanan setara efektif (IRR) dari pinjaman dengan cicilan tetap
export const solveMonthlyRate = (principal: number, payment: number, months: number): number => {
  if (months <= 0 || principal <= 0 || payment * months <= principal) return 0;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    const pv = (payment * (1 - Math.pow(1 + mid, -months))) / mid;
    if (pv > principal) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
};

// Bunga flat (% per tahun) menjadi bunga efektif setara (% per tahun, nominal) untuk tenor tertentu.
export const flatToEffective = (flatPercent: number, months: number): number => {
  if (!(months > 0) || !(flatPercent > 0)) return 0;
  const payment = (1 + (flatPercent / 100) * (months / 12)) / months;
  return solveMonthlyRate(1, payment, months) * 12 * 100;
};

// Bunga efektif (% per tahun) menjadi bunga flat setara (% per tahun) yang menghasilkan cicilan sama.
export const effectiveToFlat = (effectivePercent: number, months: number): number => {
  if (!(months > 0) || !(effectivePercent > 0)) return 0;
  const payment = annuityPayment(1, effectivePercent / 100 / 12, months);
  return ((12 * (payment * months - 1)) / months) * 100;
};
