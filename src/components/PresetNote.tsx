import { Info } from "lucide-react";

// Ditampilkan saat halaman dibuka dari tautan skenario (iklan atau hasil yang dibagikan).
export default function PresetNote() {
  return (
    <div className="mt-5 flex gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-xs leading-5 text-sky-800">
      <Info className="mt-0.5 h-4 w-4 shrink-0" />
      <p>Angka di bawah adalah contoh skenario dari tautan ini. Ubah sesuai kondisi Anda untuk melihat hasil yang berlaku bagi Anda.</p>
    </div>
  );
}
