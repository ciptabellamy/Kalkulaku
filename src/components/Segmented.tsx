interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  activeText: string;
}

export default function Segmented<T extends string>({ value, options, onChange, activeText }: SegmentedProps<T>) {
  return (
    <div className="flex gap-1.5 rounded-xl bg-slate-100 p-1">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={[
              "flex-1 rounded-lg px-3 py-2.5 text-sm font-semibold transition-all",
              active ? `bg-white shadow-sm ${activeText}` : "text-slate-500 hover:text-slate-700",
            ].join(" ")}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
