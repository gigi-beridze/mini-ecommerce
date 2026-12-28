import { useMemo, type CSSProperties } from 'react';

const FLAKE_COUNT = 70;

export function Snowfall() {
  const flakes = useMemo(
    () =>
      Array.from({ length: FLAKE_COUNT }, (_, i) => ({
        id: i,
        style: {
          '--left': `${Math.random() * 100}vw`,
          '--size': `${3 + Math.random() * 5}px`,
          '--duration': `${8 + Math.random() * 10}s`,
          '--delay': `${-Math.random() * 18}s`,
          '--drift': `${(Math.random() - 0.5) * 120}px`,
          '--opacity': `${0.5 + Math.random() * 0.5}`,
        } as CSSProperties,
      })),
    [],
  );

  return (
    <div className="snowfall" aria-hidden="true">
      {flakes.map((f) => (
        <span key={f.id} className="snowflake" style={f.style} />
      ))}
    </div>
  );
}
