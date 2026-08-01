import clsx from "clsx";

interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  onCommit?: () => void;
  step?: number;
  min?: number;
  max?: number;
  suffix?: string;
  className?: string;
}

/**
 * Numeric input styled like a drafting-instrument readout: monospace
 * value, small uppercase label, no native spinner arrows (see globals.css).
 * Used for x / y / width / height / rotation / font-size everywhere in the
 * properties panel so the whole inspector reads as one consistent system.
 */
export function NumberField({
  label,
  value,
  onChange,
  onCommit,
  step = 1,
  min,
  max,
  suffix,
  className,
}: NumberFieldProps) {
  const clamp = (v: number) => {
    let out = v;
    if (min !== undefined) out = Math.max(min, out);
    if (max !== undefined) out = Math.min(max, out);
    return out;
  };

  return (
    <label className={clsx("flex flex-col gap-1", className)}>
      <span className="text-[10px] font-mono uppercase tracking-wider text-graphite-400">
        {label}
      </span>
      <div className="flex items-center border border-void-900/15 rounded-md bg-paper-50 focus-within:border-rule-500 focus-within:ring-1 focus-within:ring-rule-500 overflow-hidden">
        <input
          type="number"
          className="w-full min-w-0 px-2 py-1.5 text-sm font-mono bg-transparent outline-none"
          value={Number.isFinite(value) ? value : 0}
          step={step}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            onChange(clamp(Number.isNaN(v) ? 0 : v));
          }}
          onBlur={() => onCommit?.()}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              (e.target as HTMLInputElement).blur();
            }
          }}
        />
        {suffix && (
          <span className="pr-2 text-[11px] font-mono text-graphite-400 select-none">
            {suffix}
          </span>
        )}
      </div>
    </label>
  );
}
