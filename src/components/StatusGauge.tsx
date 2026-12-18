interface StatusGaugeProps {
  label: '栄養状態' | '健康状態'
  value: number
  max: number
}

export function StatusGauge({ label, value, max }: StatusGaugeProps) {
  return (
    <div className="flex items-center gap-3 sm:gap-5">
      <span className="flex items-center gap-2 text-sm font-medium sm:text-base">
        <svg
          className="size-5 text-forest"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {label === '栄養状態' ? (
            <path d="M6 18C0 4 16 7 21 3c0 10-4 18-15 15Zm-3 3 12-11" />
          ) : (
            <path d="M12 21 3 12a5.5 5.5 0 0 1 8-8l1 1 1-1a5.5 5.5 0 0 1 8 8Z" />
          )}
        </svg>
        {label}
      </span>
      <div
        className="h-2 flex-1 overflow-hidden rounded-xs bg-sage/40"
        role="meter"
        aria-label={label}
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div className="h-full bg-forest" style={{ width: `${(value / max) * 100}%` }} />
      </div>
      <span className="w-[5.25rem] text-right font-semibold tabular-nums">
        {value} <span className="note">/ {max}</span>
      </span>
    </div>
  )
}
