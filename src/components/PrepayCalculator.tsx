import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AlertTriangle, Check, Copy, Info, Share2 } from "lucide-react";
import Field from "@/components/Field";
import PresetNote from "@/components/PresetNote";
import { trackEvent } from "@/lib/analytics";
import { formatNumber, formatRupiah, formatRupiahInput, parseRupiahInput } from "@/lib/format";
import { calculatePrepay, formatDuration } from "@/lib/prepay";
import { pageForTab, SITE_ORIGIN } from "@/lib/routes";
import type { TabConfig } from "@/lib/tabs";
import { buildPrepayQuery, buildShareUrl, parsePrepayParams } from "@/lib/urlState";

const inputBase =
  "h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 text-sm font-semibold text-slate-800 outline-none transition-all placeholder:font-medium placeholder:text-slate-300 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100";

const TENOR_CHIPS = [60, 120, 180, 240];

interface PrepayCalculatorProps {
  config: TabConfig;
}

export default function PrepayCalculator({ config }: PrepayCalculatorProps) {
  const [initial] = useState(() => parsePrepayParams(window.location.search));
  const [balance, setBalance] = useState(initial.balance ?? 500000000);
  const [remainingMonths, setRemainingMonths] = useState(initial.remainingMonths ?? 180);
  const [annualRate, setAnnualRate] = useState(initial.annualRate ?? 9);
  const [extraMonthly, setExtraMonthly] = useState(initial.extraMonthly ?? 2000000);
  const [lumpSum, setLumpSum] = useState(initial.lumpSum ?? 0);
  const [penaltyPercent, setPenaltyPercent] = useState(initial.penaltyPercent ?? 0);
  const [copied, setCopied] = useState(false);
  const tracked = useRef(false);

  useEffect(() => {
    if (Object.keys(initial).length > 0) trackEvent("preset_loaded", { tab: "pelunasan" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Event dikirim sekali per kunjungan, saat pengunjung mulai memakai kalkulator
  const touch = () => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent("calc_prepay", {});
  };

  const result = useMemo(
    () => calculatePrepay({ balance, remainingMonths, annualRate, extraMonthly, lumpSum, penaltyPercent }),
    [balance, remainingMonths, annualRate, extraMonthly, lumpSum, penaltyPercent],
  );

  const shareUrl = buildShareUrl(
    SITE_ORIGIN,
    pageForTab("pelunasan").path,
    buildPrepayQuery({ balance, remainingMonths, annualRate, extraMonthly, lumpSum, penaltyPercent }),
  );

  const { base, shorten, lowerPayment, sensitivity } = result;
  const hasPrepay = extraMonthly > 0 || lumpSum > 0;

  const handleShare = () => {
    trackEvent("share_whatsapp", { tab: "pelunasan" });
    const text = `Dengan bayar ekstra ${formatRupiah(extraMonthly)} per bulan, sisa pinjaman ${formatRupiah(balance)} lunas dalam ${formatDuration(shorten.months)} (lebih cepat ${formatDuration(shorten.monthsSaved)}) dan hemat bunga sekitar ${formatRupiah(shorten.interestSaved)}. Hitung sendiri di Kalkulaku: ${shareUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = () => {
    trackEvent("copy_link", { tab: "pelunasan" });
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="space-y-5 lg:space-y-7">
      {Object.keys(initial).length > 0 && <PresetNote />}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.9fr)] lg:gap-7">
        {/* ── Input ── */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
          <div className="mb-7 flex items-center gap-3 border-b border-slate-100 pb-5">
            <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${config.accentSoft} ${config.accentSoftText}`}>
              <config.icon className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-bold text-slate-900">Bayar ekstra atau pelunasan sebagian</h2>
              <p className="text-xs text-slate-400">Untuk pinjaman berbunga efektif (anuitas), seperti KPR</p>
            </div>
          </div>

          <div className="space-y-6">
            <Field label="Sisa pokok pinjaman saat ini" hint="Lihat di aplikasi bank" suffix="Rp">
              <input
                inputMode="numeric"
                value={formatRupiahInput(balance)}
                onChange={(event) => {
                  touch();
                  setBalance(parseRupiahInput(event.target.value));
                }}
                placeholder="Contoh: 500.000.000"
                className={`${inputBase} pr-12`}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Sisa tenor" hint="Dalam bulan" suffix="bulan">
                <input
                  type="number"
                  min="1"
                  max="600"
                  value={remainingMonths}
                  onChange={(event) => {
                    touch();
                    setRemainingMonths(Math.min(600, Math.max(0, Math.round(Number(event.target.value)))));
                  }}
                  className={`${inputBase} pr-[4.5rem]`}
                />
              </Field>
              <Field label="Bunga efektif per tahun" suffix="% / thn">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={annualRate}
                  onChange={(event) => {
                    touch();
                    setAnnualRate(Math.min(100, Math.max(0, Number(event.target.value))));
                  }}
                  className={`${inputBase} pr-[4.5rem]`}
                />
              </Field>
            </div>

            <div className="-mt-3 flex flex-wrap gap-2">
              {TENOR_CHIPS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    touch();
                    setRemainingMonths(m);
                  }}
                  className={[
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    remainingMonths === m ? `${config.accentSoft} ${config.accentSoftText}` : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                  ].join(" ")}
                >
                  {m / 12} tahun
                </button>
              ))}
            </div>

            <Field label="Bayar ekstra per bulan" hint="Mulai bulan depan" suffix="Rp">
              <input
                inputMode="numeric"
                value={formatRupiahInput(extraMonthly)}
                onChange={(event) => {
                  touch();
                  setExtraMonthly(parseRupiahInput(event.target.value));
                }}
                placeholder="Contoh: 2.000.000"
                className={`${inputBase} pr-12`}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Pelunasan sebagian sekarang" hint="Opsional, sekali bayar" suffix="Rp">
                <input
                  inputMode="numeric"
                  value={formatRupiahInput(lumpSum)}
                  onChange={(event) => {
                    touch();
                    setLumpSum(parseRupiahInput(event.target.value));
                  }}
                  placeholder="Contoh: 100.000.000"
                  className={`${inputBase} pr-12`}
                />
              </Field>
              <Field label="Pinalti pelunasan sebagian" hint="% dari jumlah" suffix="%">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={penaltyPercent}
                  onChange={(event) => {
                    touch();
                    setPenaltyPercent(Math.min(100, Math.max(0, Number(event.target.value))));
                  }}
                  className={`${inputBase} pr-12`}
                />
              </Field>
            </div>

            <div className={`flex gap-2.5 rounded-2xl border px-4 py-3.5 text-xs leading-5 ${config.accentBorder} ${config.accentSoft} ${config.accentSoftText}`}>
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Cicilan saat ini dihitung dari sisa pokok, sisa tenor, dan bunga efektif. Pada pinjaman berbunga flat, bayar ekstra umumnya tidak menurunkan bunga seperti di sini, jadi tanyakan aturannya ke lembaga pembiayaan.
              </p>
            </div>
          </div>
        </section>

        {/* ── Hasil utama ── */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
          {!result.valid ? (
            <div className="flex gap-2.5 px-5 py-6 text-sm leading-6 text-amber-800 sm:px-7">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <p>{result.warnings.join(" ")}</p>
            </div>
          ) : (
            <>
              <div className={`bg-gradient-to-br ${config.accentFrom} ${config.accentTo} px-5 py-6 text-white sm:px-7 sm:py-7`}>
                <p className="mb-1 text-sm font-medium text-white/75">{hasPrepay ? "Lunas lebih cepat" : "Lunas dalam"}</p>
                <p className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {hasPrepay ? formatDuration(shorten.monthsSaved) : formatDuration(base.months)}
                </p>
                <p className="mt-2 text-sm text-white/85">
                  {hasPrepay
                    ? `Dari ${formatDuration(base.months)} menjadi ${formatDuration(shorten.months)}.`
                    : "Isi bayar ekstra atau pelunasan sebagian untuk melihat penghematan."}
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                  <Chip label="Bunga dihemat" value={formatRupiah(shorten.interestSaved)} />
                  <Chip label="Hemat bersih" value={formatRupiah(shorten.netSaving)} />
                </div>
              </div>

              <div className="space-y-3 px-5 py-5 sm:px-7">
                {result.warnings.map((warning) => (
                  <div key={warning} className="flex gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>{warning}</p>
                  </div>
                ))}
                <button
                  onClick={handleShare}
                  className="group flex w-full items-center justify-center gap-2.5 rounded-xl bg-emerald-600 px-4 py-3.5 text-sm font-bold text-white shadow-lg shadow-emerald-200 transition-all duration-300 hover:-translate-y-0.5 hover:bg-emerald-500 active:translate-y-0"
                >
                  <Share2 className="h-4 w-4 transition-transform group-hover:scale-110" />
                  Bagikan ke WhatsApp
                </button>
                <button
                  onClick={handleCopyLink}
                  className="group flex w-full items-center justify-center gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition-all duration-300 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 active:translate-y-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-500" />
                      Tautan tersalin!
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 transition-transform group-hover:scale-110" />
                      Salin tautan hasil
                    </>
                  )}
                </button>
                <p className="text-center text-[11px] leading-relaxed text-slate-400">
                  Hasil adalah estimasi. Aturan bayar ekstra dan pinalti berbeda antar lembaga.
                </p>
              </div>
            </>
          )}
        </section>
      </div>

      {result.valid && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
          <h2 className="text-lg font-bold tracking-tight text-slate-950">Perbandingan</h2>

          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[520px] border-collapse text-left text-sm">
              <thead className="bg-slate-100/80 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Rincian</th>
                  <th className="px-4 py-3 text-right font-semibold">Tanpa bayar ekstra</th>
                  <th className="px-4 py-3 text-right font-semibold">Dengan bayar ekstra</th>
                  <th className="px-4 py-3 text-right font-semibold">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <Row label="Cicilan per bulan" a={formatRupiah(base.monthlyPayment)} b={formatRupiah(shorten.monthlyPayment)} diff={<span className="text-slate-500">{shorten.monthlyPayment > base.monthlyPayment ? `+${formatRupiah(shorten.monthlyPayment - base.monthlyPayment)}` : "—"}</span>} />
                <Row label="Lama sampai lunas" a={formatDuration(base.months)} b={formatDuration(shorten.months)} diff={saving(shorten.monthsSaved > 0, formatDuration(shorten.monthsSaved), "lebih cepat")} />
                <Row label="Total bunga" a={formatRupiah(base.totalInterest)} b={formatRupiah(shorten.totalInterest)} diff={saving(shorten.interestSaved > 1, formatRupiah(shorten.interestSaved), "hemat")} />
                {shorten.lumpPaid > 0 && (
                  <>
                    <Row label="Pelunasan sebagian sekarang" a="—" b={formatRupiah(shorten.lumpPaid)} />
                    <Row label={`Pinalti (${formatNumber(penaltyPercent)}%)`} a="—" b={formatRupiah(shorten.penalty)} />
                  </>
                )}
                <Row label="Total uang yang dikeluarkan" a={formatRupiah(base.totalPaid)} b={formatRupiah(shorten.totalOutlay)} diff={saving(shorten.netSaving > 1, formatRupiah(shorten.netSaving), "hemat")} strong />
              </tbody>
            </table>
          </div>

          {lowerPayment && (
            <>
              <h3 className="mt-8 text-base font-bold text-slate-900">Pilihan lain: tenor tetap, cicilan lebih kecil</h3>
              <p className="mt-1 text-sm text-slate-500">
                Bila pelunasan sebagian dipakai untuk menurunkan cicilan, bukan memperpendek tenor.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Stat label="Cicilan baru" value={formatRupiah(lowerPayment.monthlyPayment)} />
                <Stat label="Cicilan turun" value={formatRupiah(lowerPayment.monthlyDrop)} />
                <Stat label="Hemat bersih" value={formatRupiah(lowerPayment.netSaving)} />
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                Perbedaannya: memperpendek tenor menghemat bunga lebih besar, sedangkan menurunkan cicilan memberi ruang arus kas yang lebih longgar.
              </p>
            </>
          )}

          <h3 className="mt-8 text-base font-bold text-slate-900">Bila bayar ekstra per bulan berbeda</h3>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[460px] border-collapse text-left text-sm">
              <thead className="bg-slate-100/80 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Bayar ekstra / bulan</th>
                  <th className="px-4 py-3 text-right font-semibold">Lunas dalam</th>
                  <th className="px-4 py-3 text-right font-semibold">Lebih cepat</th>
                  <th className="px-4 py-3 text-right font-semibold">Bunga dihemat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {sensitivity.map((row) => (
                  <tr key={row.extra}>
                    <td className="px-4 py-3 font-semibold">{formatRupiah(row.extra)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatDuration(row.months)}</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatDuration(row.monthsSaved)}</td>
                    <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-600">{formatRupiah(row.interestSaved)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

const saving = (positive: boolean, value: string, word: string): ReactNode =>
  positive ? <span className="font-bold text-emerald-600">{value} {word}</span> : <span className="text-slate-400">—</span>;

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/15 px-4 py-3 backdrop-blur-sm">
      <p className="text-[11px] font-medium text-white/70">{label}</p>
      <p className="mt-0.5 text-sm font-bold">{value}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-800">{value}</p>
    </div>
  );
}

function Row({ label, a, b, diff, strong }: { label: string; a: string; b: string; diff?: ReactNode; strong?: boolean }) {
  return (
    <tr className={strong ? "bg-slate-50/70" : ""}>
      <td className={`px-4 py-3 ${strong ? "font-semibold text-slate-900" : ""}`}>{label}</td>
      <td className="px-4 py-3 text-right tabular-nums">{a}</td>
      <td className="px-4 py-3 text-right tabular-nums">{b}</td>
      <td className="px-4 py-3 text-right tabular-nums">{diff ?? <span className="text-slate-300">—</span>}</td>
    </tr>
  );
}
