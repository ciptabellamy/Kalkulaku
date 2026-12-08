import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Copy, Info, Share2 } from "lucide-react";
import Field from "@/components/Field";
import PresetNote from "@/components/PresetNote";
import Segmented from "@/components/Segmented";
import { trackEvent } from "@/lib/analytics";
import { annuityPayment } from "@/lib/calc";
import { formatNumber, formatRupiah, formatRupiahInput, parseRupiahInput } from "@/lib/format";
import { effectiveToFlat, flatToEffective } from "@/lib/rates";
import { pageForTab, SITE_ORIGIN } from "@/lib/routes";
import type { TabConfig } from "@/lib/tabs";
import { buildConverterQuery, buildShareUrl, parseConverterParams, type ConverterMode } from "@/lib/urlState";

const inputBase =
  "h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 text-sm font-semibold text-slate-800 outline-none transition-all placeholder:font-medium placeholder:text-slate-300 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100";

const TENOR_CHIPS = [12, 24, 36, 48, 60];

interface RateConverterProps {
  config: TabConfig;
}

export default function RateConverter({ config }: RateConverterProps) {
  const [initial] = useState(() => parseConverterParams(window.location.search));
  const [mode, setMode] = useState<ConverterMode>(initial.mode ?? "flat");
  const [rate, setRate] = useState(initial.rate ?? (initial.mode === "efektif" ? 12 : 9));
  const [tenor, setTenor] = useState(initial.tenor ?? 48);
  const [principal, setPrincipal] = useState(initial.principal ?? 100000000);
  const [copied, setCopied] = useState(false);
  const tracked = useRef(false);

  useEffect(() => {
    if (Object.keys(initial).length > 0) trackEvent("preset_loaded", { tab: "konversi" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Event dikirim sekali per kunjungan, saat pengunjung mulai memakai konverter
  const touch = () => {
    if (tracked.current) return;
    tracked.current = true;
    trackEvent("convert_rate", { mode });
  };

  const months = Math.max(1, Math.round(tenor));

  // Skenario A: angka dianggap bunga flat
  const flatEffective = flatToEffective(rate, months);
  const flatInterest = principal * (rate / 100) * (months / 12);
  const flatMonthly = (principal + flatInterest) / months;

  // Skenario B: angka dianggap bunga efektif (anuitas)
  const effMonthly = annuityPayment(principal, rate / 100 / 12, months);
  const effInterest = Math.max(0, effMonthly * months - principal);
  const effFlat = effectiveToFlat(rate, months);

  const isFlat = mode === "flat";
  const primary = isFlat ? flatEffective : effFlat;
  const monthly = isFlat ? flatMonthly : effMonthly;
  const gap = flatInterest - effInterest;

  const shareUrl = buildShareUrl(
    SITE_ORIGIN,
    pageForTab("konversi").path,
    buildConverterQuery(mode, rate, months, principal),
  );

  const shareText = isFlat
    ? `Bunga flat ${formatNumber(rate)}% selama ${months} bulan setara bunga efektif sekitar ${formatNumber(flatEffective)}% per tahun. Hitung sendiri di Kalkulaku: ${shareUrl}`
    : `Bunga efektif ${formatNumber(rate)}% selama ${months} bulan setara bunga flat sekitar ${formatNumber(effFlat)}% per tahun. Hitung sendiri di Kalkulaku: ${shareUrl}`;

  const handleShare = () => {
    trackEvent("share_whatsapp", { tab: "konversi" });
    window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, "_blank", "noopener,noreferrer");
  };

  const handleCopyLink = () => {
    trackEvent("copy_link", { tab: "konversi" });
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
              <h2 className="font-bold text-slate-900">Konversi bunga</h2>
              <p className="text-xs text-slate-400">Ubah bunga flat dan efektif agar bisa dibandingkan</p>
            </div>
          </div>

          <div className="space-y-6">
            <Field label="Arah konversi">
              <Segmented
                value={mode}
                onChange={(value) => {
                  touch();
                  setMode(value);
                }}
                activeText="text-emerald-600"
                options={[
                  { value: "flat", label: "Flat ke efektif" },
                  { value: "efektif", label: "Efektif ke flat" },
                ]}
              />
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label={isFlat ? "Bunga flat per tahun" : "Bunga efektif per tahun"} suffix="% / thn">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.1"
                  value={rate}
                  onChange={(event) => {
                    touch();
                    setRate(Math.min(100, Math.max(0, Number(event.target.value))));
                  }}
                  className={`${inputBase} pr-[4.5rem]`}
                />
              </Field>
              <Field label="Tenor" hint="Dalam bulan" suffix="bulan">
                <input
                  type="number"
                  min="1"
                  max="360"
                  value={tenor}
                  onChange={(event) => {
                    touch();
                    setTenor(Math.min(360, Math.max(1, Math.round(Number(event.target.value)))));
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
                    setTenor(m);
                  }}
                  className={[
                    "rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors",
                    months === m ? `${config.accentSoft} ${config.accentSoftText}` : "bg-slate-100 text-slate-500 hover:bg-slate-200",
                  ].join(" ")}
                >
                  {m} bulan
                </button>
              ))}
            </div>

            <Field label="Contoh pokok pinjaman" hint="Untuk melihat angka rupiah" suffix="Rp">
              <input
                inputMode="numeric"
                value={formatRupiahInput(principal)}
                onChange={(event) => {
                  touch();
                  setPrincipal(parseRupiahInput(event.target.value));
                }}
                placeholder="Contoh: 100.000.000"
                className={`${inputBase} pr-12`}
              />
            </Field>

            <div className={`flex gap-2.5 rounded-2xl border px-4 py-3.5 text-xs leading-5 ${config.accentBorder} ${config.accentSoft} ${config.accentSoftText}`}>
              <Info className="mt-0.5 h-4 w-4 shrink-0" />
              <p>
                Bunga efektif setara adalah bunga efektif yang menghasilkan cicilan sama persis dengan bunga flat pada tenor yang sama. Hasilnya bergantung pada tenor.
              </p>
            </div>
          </div>
        </section>

        {/* ── Hasil utama ── */}
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-200/60">
          <div className={`bg-gradient-to-br ${config.accentFrom} ${config.accentTo} px-5 py-6 text-white sm:px-7 sm:py-7`}>
            <p className="mb-1 text-sm font-medium text-white/75">{isFlat ? "Bunga efektif setara" : "Bunga flat setara"}</p>
            <p className="text-3xl font-bold tracking-tight sm:text-4xl">{formatNumber(primary)}% per tahun</p>
            <p className="mt-2 text-sm text-white/85">
              Dari bunga {isFlat ? "flat" : "efektif"} {formatNumber(rate)}% per tahun dengan tenor {months} bulan.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <Chip label="Cicilan per bulan" value={formatRupiah(monthly)} />
              <Chip
                label="Perbandingan"
                value={rate > 0 ? `${formatNumber(primary / rate, 2)}× angka awal` : "—"}
              />
            </div>
          </div>

          <div className="space-y-3 px-5 py-5 sm:px-7">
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
              Hasil adalah estimasi. Angka resmi bergantung pada ketentuan lembaga pembiayaan.
            </p>
          </div>
        </section>
      </div>

      {/* ── Perbandingan dan tabel tenor ── */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
        <h2 className="text-lg font-bold tracking-tight text-slate-950">
          Angka {formatNumber(rate)}% yang sama, hasil yang berbeda
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Untuk pinjaman {formatRupiah(principal)} selama {months} bulan. Perhatikan selisih total bunganya.
        </p>

        <div className="mt-5 grid gap-4 md:grid-cols-2">
          <ScenarioCard
            title={`Bila ${formatNumber(rate)}% adalah bunga flat`}
            rows={[
              ["Cicilan per bulan", formatRupiah(flatMonthly)],
              ["Total bunga", formatRupiah(flatInterest)],
              ["Total pembayaran", formatRupiah(principal + flatInterest)],
              ["Bunga efektif setara", `${formatNumber(flatEffective)}% per tahun`],
            ]}
          />
          <ScenarioCard
            title={`Bila ${formatNumber(rate)}% adalah bunga efektif`}
            rows={[
              ["Cicilan per bulan", formatRupiah(effMonthly)],
              ["Total bunga", formatRupiah(effInterest)],
              ["Total pembayaran", formatRupiah(principal + effInterest)],
              ["Bunga flat setara", `${formatNumber(effFlat)}% per tahun`],
            ]}
          />
        </div>

        {gap > 1 && (
          <p className={`mt-4 rounded-xl border px-4 py-3 text-sm leading-6 ${config.accentBorder} ${config.accentSoft} ${config.accentSoftText}`}>
            Selisih total bunga antara keduanya: <strong>{formatRupiah(gap)}</strong>. Karena itu, pastikan dulu apakah bunga yang ditawarkan flat atau efektif.
          </p>
        )}

        <h3 className="mt-8 text-base font-bold text-slate-900">
          {isFlat ? `Bunga flat ${formatNumber(rate)}% pada berbagai tenor` : `Bunga efektif ${formatNumber(rate)}% pada berbagai tenor`}
        </h3>
        <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full min-w-[420px] border-collapse text-left text-sm">
            <thead className="bg-slate-100/80 text-slate-500">
              <tr>
                <th className="px-4 py-3 font-semibold">Tenor</th>
                <th className="px-4 py-3 text-right font-semibold">{isFlat ? "Bunga efektif setara" : "Bunga flat setara"}</th>
                <th className="px-4 py-3 text-right font-semibold">Kali angka awal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {TENOR_CHIPS.map((m) => {
                const value = isFlat ? flatToEffective(rate, m) : effectiveToFlat(rate, m);
                return (
                  <tr key={m} className={m === months ? "bg-slate-50/70 font-semibold text-slate-900" : ""}>
                    <td className="px-4 py-3">{m} bulan</td>
                    <td className="px-4 py-3 text-right tabular-nums">{formatNumber(value)}%</td>
                    <td className="px-4 py-3 text-right tabular-nums">{rate > 0 ? `${formatNumber(value / rate, 2)}×` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white/15 px-4 py-3 backdrop-blur-sm">
      <p className="text-[11px] font-medium text-white/70">{label}</p>
      <p className="mt-0.5 text-sm font-bold">{value}</p>
    </div>
  );
}

function ScenarioCard({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/50 p-4">
      <p className="mb-3 text-sm font-bold text-slate-900">{title}</p>
      <dl className="space-y-2 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3">
            <dt className="text-slate-500">{label}</dt>
            <dd className="shrink-0 font-bold text-slate-800">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
