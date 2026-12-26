/** A bar that fills. `value` is 0..1. */
export function Meter({ value, label, color, className = '' }: { value: number; label: string; color?: string; className?: string }) {
  const share = Math.min(1, Math.max(0, value || 0));
  return (
    <span className={`meter ${className}`} role="meter" aria-label={label} aria-valuenow={Math.round(share * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ transform: `scaleX(${share})`, background: color }} />
    </span>
  );
}
