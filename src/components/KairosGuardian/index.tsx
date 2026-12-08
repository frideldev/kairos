import { lazy, Suspense, useMemo } from 'react';
import type { GuardianType } from '../../types/user.types';
import { getGuardianPhase, getXpToNextPhase, GUARDIAN_META, type GuardianPhase } from './utils';

// ─── CSS de animaciones (inyectadas una sola vez) ───────────────────────────
const GUARDIAN_STYLES = `
@keyframes guardian-idle {
  0%, 100% { transform: translateY(0px); }
  50% { transform: translateY(-4px); }
}
@keyframes guardian-celebrate {
  0%   { transform: translateY(0px) rotate(0deg) scale(1); }
  20%  { transform: translateY(-10px) rotate(-8deg) scale(1.15); }
  40%  { transform: translateY(-6px) rotate(8deg) scale(1.1); }
  60%  { transform: translateY(-10px) rotate(-5deg) scale(1.12); }
  80%  { transform: translateY(-4px) rotate(4deg) scale(1.05); }
  100% { transform: translateY(0px) rotate(0deg) scale(1); }
}
@keyframes guardian-evolve {
  0%   { filter: brightness(1) saturate(1); transform: scale(1); }
  30%  { filter: brightness(2.5) saturate(2); transform: scale(1.3); }
  60%  { filter: brightness(1.8) saturate(1.5); transform: scale(1.15); }
  100% { filter: brightness(1) saturate(1); transform: scale(1); }
}
@keyframes guardian-milestone {
  0%   { transform: rotate(0deg) scale(1); }
  25%  { transform: rotate(90deg) scale(1.2); }
  50%  { transform: rotate(180deg) scale(1); }
  75%  { transform: rotate(270deg) scale(1.2); }
  100% { transform: rotate(360deg) scale(1); }
}
.guardian-idle {
  animation: guardian-idle 2s ease-in-out infinite;
}
.guardian-celebrate {
  animation: guardian-celebrate 0.8s ease-in-out;
}
.guardian-evolve {
  animation: guardian-evolve 1s ease-in-out;
}
.guardian-milestone {
  animation: guardian-milestone 1s ease-in-out;
}
`;

interface LazyGuardianSvgProps {
  phase: GuardianPhase;
  size: number;
}

const LazyIgnis = lazy(() =>
  import('./guardians/ignis').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.IgnisSVG[phase](size)}</>,
  }))
);
const LazyZara = lazy(() =>
  import('./guardians/zara').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.ZaraSVG[phase](size)}</>,
  }))
);
const LazyPetra = lazy(() =>
  import('./guardians/petra').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.PetraSVG[phase](size)}</>,
  }))
);
const LazyLuna = lazy(() =>
  import('./guardians/luna').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.LunaSVG[phase](size)}</>,
  }))
);
const LazyFlora = lazy(() =>
  import('./guardians/flora').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.FloraSVG[phase](size)}</>,
  }))
);
const LazyNox = lazy(() =>
  import('./guardians/nox').then((m) => ({
    default: ({ phase, size }: LazyGuardianSvgProps) => <>{m.NoxSVG[phase](size)}</>,
  }))
);

// ─── Mapa de SVGs lazy por tipo ─────────────────────────────────────────────
const LAZY_SVG_MAP = {
  ignis: LazyIgnis,
  zara: LazyZara,
  petra: LazyPetra,
  luna: LazyLuna,
  flora: LazyFlora,
  nox: LazyNox,
} as const;

// ─── Colores del badge por fase ─────────────────────────────────────────────
const PHASE_BADGE_COLORS: Record<number, string> = {
  0: 'bg-gray-500',
  1: 'bg-green-500',
  2: 'bg-blue-500',
  3: 'bg-purple-500',
  4: 'bg-orange-500',
  5: 'bg-pink-500',
  6: 'bg-yellow-400',
};

// ─── Props ──────────────────────────────────────────────────────────────────
interface KairosGuardianProps {
  guardianType: GuardianType;
  xp: number;
  size?: number;
  animated?: boolean;
  showBadge?: boolean;
  showXpBar?: boolean;
  celebrating?: boolean;
  evolving?: boolean;
  milestone?: boolean;
  className?: string;
}

// ─── Singleton para inyectar estilos ────────────────────────────────────────
let stylesInjected = false;
function injectStyles() {
  if (stylesInjected || typeof document === 'undefined') return;
  const el = document.createElement('style');
  el.textContent = GUARDIAN_STYLES;
  document.head.appendChild(el);
  stylesInjected = true;
}

// ─── Componente ─────────────────────────────────────────────────────────────
export default function KairosGuardian({
  guardianType,
  xp,
  size = 48,
  animated = true,
  showBadge = false,
  showXpBar = false,
  celebrating = false,
  evolving = false,
  milestone = false,
  className = '',
}: KairosGuardianProps) {
  injectStyles();

  const phase = useMemo(() => getGuardianPhase(xp), [xp]);
  const xpInfo = useMemo(() => getXpToNextPhase(xp), [xp]);
  const meta = GUARDIAN_META[guardianType];
  const GuardianSvgComponent = LAZY_SVG_MAP[guardianType];

  const animClass = celebrating
    ? 'guardian-celebrate'
    : evolving
    ? 'guardian-evolve'
    : milestone
    ? 'guardian-milestone'
    : animated
    ? 'guardian-idle'
    : '';

  return (
    <div className={`relative inline-flex flex-col items-center gap-1 ${className}`}>
      {/* Guardian SVG */}
      <div className={`relative ${animClass}`} style={{ width: size, height: size }}>
        <Suspense
          fallback={
            <div
              className="rounded-full bg-gray-200/70 animate-pulse"
              style={{ width: size, height: size }}
            />
          }
        >
          <GuardianSvgComponent phase={phase} size={size} />
        </Suspense>

        {/* Badge de fase */}
        {showBadge && (
          <span
            className={`absolute -bottom-1 -right-1 ${PHASE_BADGE_COLORS[phase]} text-white text-xs font-bold rounded-full flex items-center justify-center`}
            style={{ width: Math.max(16, size * 0.3), height: Math.max(16, size * 0.3), fontSize: Math.max(8, size * 0.13) }}
          >
            {phase}
          </span>
        )}
      </div>

      {/* Barra de XP */}
      {showXpBar && (
        <div className="w-full flex flex-col items-center gap-0.5" style={{ maxWidth: size * 1.4 }}>
          <div className="w-full bg-gray-200 rounded-full overflow-hidden" style={{ height: 4 }}>
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${xpInfo.percent}%`,
                background: phase < 6
                  ? 'linear-gradient(to right, #f59e0b, #f97316)'
                  : 'linear-gradient(to right, #f1c40f, #e040fb)',
              }}
            />
          </div>
          {phase < 6 && (
            <p className="text-gray-400" style={{ fontSize: Math.max(8, size * 0.12) }}>
              {xpInfo.current}/{xpInfo.total} XP → Fase {(phase + 1) as number}
            </p>
          )}
          {phase === 6 && (
            <p className="text-yellow-500 font-bold" style={{ fontSize: Math.max(8, size * 0.12) }}>
              ✨ LEGENDARIO
            </p>
          )}
        </div>
      )}

      {/* Nombre de fase debajo (solo si showBadge) */}
      {showBadge && (
        <p
          className="text-center font-semibold text-gray-700 leading-tight"
          style={{ fontSize: Math.max(9, size * 0.14), maxWidth: size * 1.5 }}
        >
          {meta.phaseNames[phase]}
        </p>
      )}
    </div>
  );
}

// ─── Exportaciones adicionales ──────────────────────────────────────────────
// Los metadatos y helpers se exportan aquí por compatibilidad con consumidores existentes.
// eslint-disable-next-line react-refresh/only-export-components
export { getGuardianPhase, getXpToNextPhase, GUARDIAN_META };
export type { GuardianType };
