import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BadgePercent,
  ChevronDown,
  Info,
  Sparkles,
  Landmark,
} from "lucide-react";

interface BiRateData {
  bi_rate: number;
  deposit_facility: number;
  lending_facility: number;
  meeting_date: string;
  source: string;
}
import Field from "@/components/Field";
import ResultCard from "@/components/ResultCard";
import TabBar from "@/components/TabBar";
import RefinanceCalculator from "@/components/RefinanceCalculator";
import FinancialHealth from "@/components/FinancialHealth";
import { calculateLoan } from "@/lib/calc";
import { formatNumber, formatRupiah, formatRupiahInput, parseRupiahInput } from "@/lib/format";
import FaqSection from "@/components/FaqSection";
import PageContent from "@/components/PageContent";
import PrepayCalculator from "@/components/PrepayCalculator";
import PresetNote from "@/components/PresetNote";
import RateConverter from "@/components/RateConverter";
import Footer from "@/components/Footer";
import { trackEvent } from "@/lib/analytics";
import { formatDateId, useMarketRates } from "@/lib/marketRates";
import { effectiveToFlat, flatToEffective } from "@/lib/rates";
import { pageForTab, SITE_ORIGIN, tabFromPath } from "@/lib/routes";
import { buildCalcQuery, buildShareUrl, parseCalcParams } from "@/lib/urlState";
import { usePageMeta } from "@/lib/usePageMeta";
import { TAB_CONFIGS, type CreditType } from "@/lib/tabs";

const getConfig = (id: CreditType) => TAB_CONFIGS.find((tab) => tab.id === id) ?? TAB_CONFIGS[0];

function App() {
  const [activeType, setActiveType] = useState<CreditType>(() => tabFromPath(window.location.pathname));
  const config = getConfig(activeType);
  const page = pageForTab(activeType);
  usePageMeta(page);
  const ConfigIcon = config.icon;
  // tautan skenario (?harga=...&bunga=...) mengisi kalkulator saat halaman dibuka
  const [initialParams] = useState(() => parseCalcParams(window.location.search, getConfig(tabFromPath(window.location.pathname))));
  const [price, setPrice] = useState(initialParams.price ?? config.defaultPrice);
  const [downPayment, setDownPayment] = useState(initialParams.downPayment ?? config.defaultDP);
  const [interestRate, setInterestRate] = useState(initialParams.interestRate ?? config.defaultRate);
  const [tenorMonths, setTenorMonths] = useState(initialParams.tenorMonths ?? config.defaultTenorMonths);
  const maxCustomTenor = config.maxTenorMonths ?? 0;
  const [customTenorMode, setCustomTenorMode] = useState(
    () => maxCustomTenor > 0 && !config.tenorOptions.some((o) => o.value === (initialParams.tenorMonths ?? config.defaultTenorMonths)),
  );
  const [customTenorText, setCustomTenorText] = useState(String(initialParams.tenorMonths ?? config.defaultTenorMonths));
  const customTenorNumber = Number(customTenorText);
  const customTenorValid = customTenorNumber >= 1 && customTenorNumber <= maxCustomTenor;
  const [adminFee, setAdminFee] = useState(initialParams.adminFee ?? config.defaultAdminFee);
  const [insuranceFee, setInsuranceFee] = useState(initialParams.insuranceFee ?? config.defaultInsuranceFee);
  const [method, setMethod] = useState<"flat" | "anuitas">(initialParams.method ?? "anuitas");
  const [showFees, setShowFees] = useState(initialParams.adminFee !== undefined || initialParams.insuranceFee !== undefined);
  const [rateEdited, setRateEdited] = useState(initialParams.interestRate !== undefined);
  const [showPresetNote, setShowPresetNote] = useState(Object.keys(initialParams).length > 0);
  const market = useMarketRates();
  const marketRateFor = (type: CreditType) =>
    type === "kendaraan" || type === "multiguna" || type === "kpr" ? market.rates[type] : null;
  const [fixedYears, setFixedYears] = useState(initialParams.fixedYears ?? config.defaultFixedYears);
  const [floatingInput, setFloatingInput] = useState(initialParams.floatingRate !== undefined ? String(initialParams.floatingRate) : "");

  useEffect(() => {
    const current = marketRateFor(activeType);
    if (rateEdited || !current) return;
    setInterestRate(current.average);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market]);

  const marketRate = marketRateFor(activeType);

  const effectiveDP = config.hasDownPayment ? downPayment : 0;

  // KPR: bunga fixed beberapa tahun, lalu bunga floating.
  // Bila bunga floating tidak diisi: BI-Rate terbaru + spread.
  const autoFloatingRate = market.biRate.value + market.floatingSpread;
  const floatingParsed = floatingInput.trim() === "" ? NaN : Number(floatingInput.replace(",", "."));
  const useAutoFloating = !Number.isFinite(floatingParsed);
  const floatingRate = useAutoFloating ? autoFloatingRate : Math.min(100, Math.max(0, floatingParsed));
  const fixedMonths = Math.round(Math.min(Math.max(fixedYears, 1), tenorMonths / 12) * 12);
  const floatingSource = useAutoFloating
    ? `BI-Rate ${formatNumber(market.biRate.value)}% + spread ${formatNumber(market.floatingSpread)}%`
    : "Input pengguna";

  const result = useMemo(
    () =>
      calculateLoan({
        price,
        downPaymentPercent: effectiveDP,
        interestRate,
        tenorMonths,
        adminFee,
        insuranceFee,
        fixedPeriodMonths: config.hasFloating ? fixedMonths : undefined,
        floatingRate: config.hasFloating ? floatingRate : undefined,
      }),
    [price, effectiveDP, interestRate, tenorMonths, adminFee, insuranceFee, config.hasFloating, fixedMonths, floatingRate],
  );

  const switchType = (type: CreditType, pushHistory = true) => {
    const next = getConfig(type);
    const nextPath = pageForTab(type).path;
    if (pushHistory && window.location.pathname !== nextPath) window.history.pushState({}, "", nextPath);
    trackEvent("select_tab", { tab: type });
    setShowPresetNote(false);
    setActiveType(type);
    setPrice(next.defaultPrice);
    setDownPayment(next.defaultDP);
    setInterestRate(marketRateFor(type)?.average ?? next.defaultRate);
    setRateEdited(false);
    setTenorMonths(next.defaultTenorMonths); setCustomTenorMode(false);
    setAdminFee(next.defaultAdminFee);
    setInsuranceFee(next.defaultInsuranceFee);
    setFixedYears(next.defaultFixedYears);
    setFloatingInput("");
    if (!next.allowFlat) setMethod("anuitas");
  };

  // tombol Kembali/Maju browser mengikuti alamat halaman
  useEffect(() => {
    const onPopState = () => switchType(tabFromPath(window.location.pathname), false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [market]);

  // tautan hasil untuk dibagikan lewat WhatsApp
  const shareUrl = useMemo(
    () =>
      buildShareUrl(
        SITE_ORIGIN,
        page.path,
        buildCalcQuery({ config, price, downPayment: effectiveDP, interestRate, tenorMonths, adminFee, insuranceFee, method, fixedYears, floatingInput }),
      ),
    [config, page.path, price, effectiveDP, interestRate, tenorMonths, adminFee, insuranceFee, method, fixedYears, floatingInput],
  );

  useEffect(() => {
    if (marketRateFor(activeType) && Object.keys(initialParams).length > 0) trackEvent("preset_loaded", { tab: activeType });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleMethod = () => setMethod((prev) => (prev === "flat" ? "anuitas" : "flat"));

  const primaryMonthly = method === "anuitas" ? result.monthlyAnnuity : result.monthlyFlat;
  return (
    <div className="min-h-screen overflow-hidden bg-[#f6f8fb] text-slate-900">
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div className="absolute -left-24 -top-32 h-80 w-80 rounded-full bg-sky-200/30 blur-3xl" />
        <div className="absolute -right-20 top-56 h-96 w-96 rounded-full bg-emerald-100/35 blur-3xl" />
      </div>

      <header className="relative border-b border-slate-200/80 bg-white/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 sm:px-8 sm:py-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 text-white shadow-lg shadow-slate-300 sm:h-11 sm:w-11">
              <span className="text-lg font-black tracking-tight">K</span>
            </div>
            <div>
              <p className="text-base font-bold tracking-tight text-slate-950 sm:text-lg">Kalku<span className="text-sky-600">laku</span></p>
              <p className="hidden text-[11px] font-medium tracking-wide text-slate-400 sm:block">Kalkulator Simulasi Kredit Kendaraan, Multiguna, KPR & Refinancing</p>
            </div>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500 shadow-sm sm:flex">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Simulasi mudah & transparan
          </div>
        </div>
      </header>

      <main className="relative mx-auto max-w-6xl px-5 pb-14 pt-9 sm:px-8 sm:pt-12">
        {/* Hero */}
        <div className="mb-8 max-w-2xl sm:mb-10">
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-sky-600">Simulasi kredit online</p>
          <h1 className="text-3xl font-bold leading-tight tracking-tight text-slate-950 sm:text-5xl">{page.h1}</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-slate-500 sm:text-base">{page.intro}</p>
        </div>

        <TabBar active={activeType} onChange={switchType} />

        {activeType === "refinancing" ? (
          <div className="mt-5">
            <RefinanceCalculator config={config} />
          </div>
        ) : activeType === "konversi" ? (
          <div className="mt-5">
            <RateConverter config={config} />
          </div>
        ) : activeType === "pelunasan" ? (
          <div className="mt-5">
            <PrepayCalculator config={config} />
          </div>
        ) : (
        <>
        {showPresetNote && <PresetNote />}
        <div className="mt-5 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(380px,0.9fr)] lg:gap-7">
          {/* 2. Form Input */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xl shadow-slate-200/50 sm:p-7">
            <div className="mb-7 flex items-center gap-3 border-b border-slate-100 pb-5">
              <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${config.accentSoft} ${config.accentSoftText}`}>
                <ConfigIcon className="h-5 w-5" />
              </div>
              <div>
                <h2 className="font-bold text-slate-900">Detail pembiayaan</h2>
                <p className="text-xs text-slate-400">Isi data berikut untuk melihat estimasi</p>
              </div>
            </div>

            <div className="space-y-6">
              <Field label={config.priceLabel} hint="Wajib diisi" suffix="Rp">
                <input
                  inputMode="numeric"
                  value={formatRupiahInput(price)}
                  onChange={(event) => setPrice(parseRupiahInput(event.target.value))}
                  placeholder={config.pricePlaceholder}
                  className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-12 text-sm font-semibold text-slate-800 outline-none transition-all placeholder:text-slate-300 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                />
              </Field>

              <div className={config.hasDownPayment ? "grid gap-5 sm:grid-cols-2" : "grid gap-5"}>
                {config.hasDownPayment && (
                <Field label="Uang muka / DP" hint="Min. 10%" suffix="%">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={downPayment}
                    onChange={(event) => setDownPayment(Math.min(100, Math.max(0, Number(event.target.value))))}
                    className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-12 text-sm font-semibold text-slate-800 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                  <div className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${config.accentText}`}>
                    <BadgePercent className="h-3.5 w-3.5" />
                    {formatRupiah(result.downPaymentAmount)}
                  </div>
                </Field>
                )}

                <Field label={config.rateLabel} hint="Estimasi" suffix="% / thn">
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.1"
                    value={interestRate}
                    onChange={(event) => {
                      setRateEdited(true);
                      setInterestRate(Math.min(100, Math.max(0, Number(event.target.value))));
                    }}
                    className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-[4.5rem] text-sm font-semibold text-slate-800 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  />
                  {marketRate && (
                    <>
                      <button
                        onClick={() => {
                          trackEvent("use_market_rate", { tab: activeType });
                          setRateEdited(false);
                          setInterestRate(marketRate.average);
                        }}
                        className="mt-2 flex items-center gap-1.5 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-600 transition-colors hover:bg-sky-100"
                      >
                        <Landmark className="h-3 w-3" />
                        Gunakan rata-rata pasar ({formatNumber(marketRate.average, 1)}%)
                      </button>
                      <p className="mt-1.5 text-[11px] leading-4 text-slate-400">
                        Kisaran {formatNumber(marketRate.low, 1)}–{formatNumber(marketRate.high, 1)}% · {marketRate.basis} · estimasi per {formatDateId(market.updatedAt)}
                      </p>
                    </>
                  )}
                  {config.allowFlat && interestRate > 0 && (
                    <p className="mt-1 text-[11px] leading-4 text-slate-400">
                      {method === "anuitas"
                        ? `Bunga efektif ${formatNumber(interestRate, 1)}% setara flat ±${formatNumber(effectiveToFlat(interestRate, tenorMonths), 1)}% untuk tenor ${tenorMonths} bulan`
                        : `Bunga flat ${formatNumber(interestRate, 1)}% setara efektif ±${formatNumber(flatToEffective(interestRate, tenorMonths), 1)}% untuk tenor ${tenorMonths} bulan`}
                    </p>
                  )}
                </Field>
              </div>

              {config.hasFloating && (
                <div className="space-y-4">
                  <div className={`flex gap-2.5 rounded-2xl border px-4 py-3.5 text-xs leading-5 ${config.accentBorder} ${config.accentSoft} ${config.accentSoftText}`}>
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />
                    <p>Bunga KPR umumnya fixed di tahun-tahun awal, lalu mengikuti suku bunga pasar (floating). Cicilan setelah masa fixed bisa berubah.</p>
                  </div>

                  <div className="grid gap-5 sm:grid-cols-2">
                    <Field label="Lama masa bunga fixed" hint="Dalam tahun" suffix="tahun">
                      <input
                        type="number"
                        min="1"
                        max={tenorMonths / 12}
                        step="1"
                        value={fixedYears}
                        onChange={(event) => setFixedYears(Math.max(0, Number(event.target.value)))}
                        className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-[4.5rem] text-sm font-semibold text-slate-800 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                      />
                    </Field>

                    <Field label="Bunga floating setelah masa fixed" hint="Opsional" suffix="% / thn">
                      <input
                        inputMode="decimal"
                        value={floatingInput}
                        onChange={(event) => setFloatingInput(event.target.value.replace(/[^0-9.,]/g, ""))}
                        placeholder={`Otomatis ${formatNumber(autoFloatingRate)}`}
                        className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-[4.5rem] text-sm font-semibold text-slate-800 outline-none transition-all placeholder:font-medium placeholder:text-slate-300 focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                      />
                      {!useAutoFloating && (
                        <button
                          onClick={() => setFloatingInput("")}
                          className="mt-2 rounded-lg bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-sky-600 transition-colors hover:bg-sky-100"
                        >
                          Pakai estimasi otomatis ({formatNumber(autoFloatingRate)}%)
                        </button>
                      )}
                    </Field>
                  </div>

                  {fixedYears * 12 >= tenorMonths && (
                    <p className="text-xs leading-5 text-slate-500">
                      Masa fixed sama dengan atau melebihi tenor, jadi seluruh cicilan memakai bunga fixed.
                    </p>
                  )}

                  <p className="text-xs leading-5 text-slate-500">
                    Jika bunga floating dikosongkan, simulasi memakai estimasi BI-Rate terbaru ({formatNumber(market.biRate.value)}%, per {formatDateId(market.biRate.asOf)}) ditambah spread {formatNumber(market.floatingSpread)}%, yaitu {formatNumber(autoFloatingRate)}% per tahun. Ini hanya asumsi untuk simulasi. Bunga floating sebenarnya ditetapkan bank dan bisa berbeda.
                  </p>
                </div>
              )}

              <Field label="Tenor / durasi pinjaman" hint={maxCustomTenor > 0 ? "Pilih durasi atau isi sendiri" : "Pilih durasi"}>
                <div className="relative">
                  <select
                    value={customTenorMode ? "custom" : tenorMonths}
                    onChange={(event) => {
                      if (event.target.value === "custom") {
                        setCustomTenorMode(true);
                        setCustomTenorText(String(tenorMonths));
                      } else {
                        setCustomTenorMode(false);
                        setTenorMonths(Number(event.target.value));
                      }
                    }}
                    className="h-[52px] w-full appearance-none rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-10 text-sm font-semibold text-slate-800 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                  >
                    {config.tenorOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                    {maxCustomTenor > 0 && <option value="custom">Custom (isi sendiri)</option>}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                </div>
                {customTenorMode && maxCustomTenor > 0 && (
                  <div className="mt-2">
                    <div className="relative">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={customTenorText}
                        onChange={(event) => {
                          const text = event.target.value.replace(/\D/g, "").slice(0, 3);
                          setCustomTenorText(text);
                          const n = Number(text);
                          if (text !== "" && n >= 1 && n <= maxCustomTenor) setTenorMonths(n);
                        }}
                        placeholder={`1 - ${maxCustomTenor}`}
                        aria-label="Tenor custom dalam bulan"
                        className="h-[52px] w-full rounded-xl border border-slate-200 bg-slate-50 pl-4 pr-20 text-sm font-semibold text-slate-800 outline-none transition-all focus:border-sky-400 focus:bg-white focus:ring-4 focus:ring-sky-100"
                      />
                      <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">bulan</span>
                    </div>
                    <p className="mt-1.5 text-xs leading-5 text-slate-500">
                      {customTenorValid
                        ? `Setara ${Math.floor(customTenorNumber / 12)} tahun${customTenorNumber % 12 ? " " + (customTenorNumber % 12) + " bulan" : ""}.`
                        : `Isi angka 1 sampai ${maxCustomTenor} bulan (maksimum ${maxCustomTenor / 12} tahun).`}
                    </p>
                  </div>
                )}
              </Field>

              {/* Optional Additional Fees */}
              <div className="rounded-2xl border border-slate-100 bg-slate-50/50 p-4">
                <button
                  onClick={() => setShowFees(!showFees)}
                  className="flex w-full items-center justify-between text-sm font-semibold text-slate-700"
                >
                  <span className="flex items-center gap-2">
                    <Info className="h-4 w-4 text-slate-400" />
                    Biaya Tambahan (Opsional)
                  </span>
                  <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform duration-300 ${showFees ? "rotate-180" : ""}`} />
                </button>
                {showFees && (
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label={config.adminFeeLabel} suffix="Rp">
                      <input
                        inputMode="numeric"
                        value={formatRupiahInput(adminFee)}
                        onChange={(event) => setAdminFee(parseRupiahInput(event.target.value))}
                        placeholder="Contoh: 500.000"
                        className="h-[52px] w-full rounded-xl border border-slate-200 bg-white pl-4 pr-12 text-sm font-semibold text-slate-800 outline-none transition-all placeholder:text-slate-300 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                      />
                    </Field>
                    <Field label="Biaya Asuransi" suffix="Rp">
                      <input
                        inputMode="numeric"
                        value={formatRupiahInput(insuranceFee)}
                        onChange={(event) => setInsuranceFee(parseRupiahInput(event.target.value))}
                        placeholder="Contoh: 1.000.000"
                        className="h-[52px] w-full rounded-xl border border-slate-200 bg-white pl-4 pr-12 text-sm font-semibold text-slate-800 outline-none transition-all placeholder:text-slate-300 focus:border-sky-400 focus:ring-4 focus:ring-sky-100"
                      />
                    </Field>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-7 flex gap-2.5 rounded-2xl bg-slate-50 px-4 py-3.5 text-xs leading-5 text-slate-500">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
              Hasil simulasi merupakan estimasi dan dapat berbeda dengan penawaran resmi dari lembaga pembiayaan.
            </div>
          </section>

          {/* 3. Result Card */}
          <ResultCard result={result} config={config} method={method} onToggleMethod={toggleMethod} price={price} downPaymentPercent={effectiveDP} interestRate={interestRate} tenorMonths={tenorMonths} adminFee={adminFee} insuranceFee={insuranceFee} floatingSource={floatingSource} shareUrl={shareUrl} />
        </div>

        {/* 4. Financial Health Education Section */}
        <div className="mt-7">
          <FinancialHealth minIncome={result.minIncome} monthlyPayment={primaryMonthly} />
        </div>
        </>
        )}

        <PageContent page={page} onSelect={switchType} />
        <FaqSection />
      </main>
      <Footer />
    </div>
  );
}

export default App;
