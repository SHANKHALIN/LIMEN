import { useEffect, useState } from 'react';

interface AnimatedCounterProps {
  value: number | null;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}

export function AnimatedCounter({
  value,
  decimals = 3,
  prefix = '',
  suffix = '',
  className = '',
}: AnimatedCounterProps) {
  const [display, setDisplay] = useState<number | null>(value);

  useEffect(() => {
    if (value === null || !Number.isFinite(value)) {
      setDisplay(null);
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setDisplay(value);
      return;
    }

    const startVal = 0;
    const duration = 520;
    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(startVal + (value - startVal) * eased);
      if (t < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  if (display === null || !Number.isFinite(display)) {
    return <span className={`font-mono tabular-nums text-slate-500 ${className}`}>—</span>;
  }

  return (
    <span className={`font-mono tabular-nums ${className}`}>
      {prefix}
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
}
