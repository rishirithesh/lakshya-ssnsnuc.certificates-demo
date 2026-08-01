import clsx from "clsx";

export function Select({
  label,
  value,
  onChange,
  options,
  className,
}: {
  label?: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  className?: string;
}) {
  return (
    <label className={clsx("flex flex-col gap-1", className)}>
      {label && (
        <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
          {label}
        </span>
      )}
      <select
        className="w-full px-2 py-1.5 text-sm bg-paper-50 border border-void-900/15 rounded-md outline-none focus:border-rule-500 focus:ring-1 focus:ring-rule-500 appearance-none cursor-pointer"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function ColorField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
        {label}
      </span>
      <div className="flex items-center gap-2 border border-void-900/15 rounded-md bg-paper-50 px-2 py-1.5 focus-within:border-rule-500 focus-within:ring-1 focus-within:ring-rule-500">
        <span
          className="relative w-5 h-5 rounded-full border border-void-900/15 shrink-0 overflow-hidden"
          style={{ background: value }}
        >
          <input
            type="color"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="absolute -inset-1 cursor-pointer opacity-0"
            aria-label={label}
          />
        </span>
        <input
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-w-0 text-sm font-mono bg-transparent outline-none uppercase"
        />
      </div>
    </label>
  );
}

/** The recurring "registration mark" corner motif — see globals.css .reg-corner */
export function RegCorners({ className }: { className?: string }) {
  return (
    <div className={clsx("pointer-events-none absolute inset-0", className)}>
      <div className="reg-corner text-void-900/25 -top-1.5 -left-1.5" />
      <div className="reg-corner text-void-900/25 -top-1.5 -right-1.5" />
      <div className="reg-corner text-void-900/25 -bottom-1.5 -left-1.5" />
      <div className="reg-corner text-void-900/25 -bottom-1.5 -right-1.5" />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={clsx("h-px bg-void-900/10", className)} />;
}
