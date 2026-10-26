import { useState } from 'react';
import type { GuardianType } from '../../types/user.types';
import { GUARDIAN_META } from './utils';
import { IgnisSVG } from './guardians/ignis';
import { ZaraSVG } from './guardians/zara';
import { PetraSVG } from './guardians/petra';
import { LunaSVG } from './guardians/luna';
import { FloraSVG } from './guardians/flora';
import { NoxSVG } from './guardians/nox';

const SVG_MAP = {
  ignis: IgnisSVG,
  zara: ZaraSVG,
  petra: PetraSVG,
  luna: LunaSVG,
  flora: FloraSVG,
  nox: NoxSVG,
} as const;

const GUARDIAN_ORDER: GuardianType[] = ['ignis', 'zara', 'petra', 'luna', 'flora', 'nox'];

// Colores de acento por guardián
const GUARDIAN_ACCENT: Record<GuardianType, { border: string; bg: string; text: string; badge: string }> = {
  ignis: { border: 'border-orange-400', bg: 'bg-orange-50', text: 'text-orange-700', badge: 'bg-orange-500' },
  zara:  { border: 'border-blue-400',   bg: 'bg-blue-50',   text: 'text-blue-700',   badge: 'bg-blue-500' },
  petra: { border: 'border-emerald-400',bg: 'bg-emerald-50',text: 'text-emerald-700',badge: 'bg-emerald-500' },
  luna:  { border: 'border-purple-400', bg: 'bg-purple-50', text: 'text-purple-700', badge: 'bg-purple-500' },
  flora: { border: 'border-green-400',  bg: 'bg-green-50',  text: 'text-green-700',  badge: 'bg-green-500' },
  nox:   { border: 'border-indigo-400', bg: 'bg-indigo-50', text: 'text-indigo-700', badge: 'bg-indigo-500' },
};

interface GuardianSelectorProps {
  /** Guardián actualmente seleccionado (null si nunca eligió) */
  currentGuardian: GuardianType | null;
  /** Si ya usó el cambio único */
  alreadyChanged: boolean;
  onSelect: (type: GuardianType) => Promise<void>;
  onClose: () => void;
}

export default function GuardianSelector({
  currentGuardian,
  alreadyChanged,
  onSelect,
  onClose,
}: GuardianSelectorProps) {
  const [selected, setSelected] = useState<GuardianType | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isFirstSelection = currentGuardian === null;
  const isChange = !isFirstSelection;

  async function handleConfirm() {
    if (!selected) return;
    setLoading(true);
    setError(null);
    try {
      await onSelect(selected);
      onClose();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Error al seleccionar guardián');
    } finally {
      setLoading(false);
    }
  }

  return (
    /* Backdrop */
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(0,0,0,0.6)' }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col" style={{ maxHeight: '90vh' }}>
        {/* Header */}
        <div className="bg-linear-to-br from-indigo-600 to-purple-700 px-6 py-5 text-white">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="text-xl font-bold">
                {isFirstSelection ? '✨ Elige tu Guardián Kairos' : '🔄 Cambiar Guardián'}
              </h2>
              <p className="text-indigo-200 text-sm mt-1">
                {isFirstSelection
                  ? 'Tu guardián te acompañará en todo tu viaje de aprendizaje y crecerá contigo.'
                  : alreadyChanged
                  ? 'Ya usaste tu cambio de guardián.'
                  : 'Solo puedes cambiar de guardián una vez. ¡Elige con cuidado!'}
              </p>
            </div>
            <button onClick={onClose} className="text-indigo-200 hover:text-white text-2xl leading-none ml-4">×</button>
          </div>

          {/* Banner de advertencia cambio */}
          {isChange && !alreadyChanged && (
            <div className="mt-3 bg-yellow-400/20 border border-yellow-400/40 rounded-lg px-3 py-2 text-yellow-200 text-xs">
              ⚠️ Este cambio es permanente y solo se puede hacer <strong>una vez</strong>.
            </div>
          )}
          {isChange && alreadyChanged && (
            <div className="mt-3 bg-red-400/20 border border-red-400/40 rounded-lg px-3 py-2 text-red-200 text-xs">
              🔒 Ya realizaste tu cambio de guardián. No puedes cambiarlo nuevamente.
            </div>
          )}
        </div>

        {/* Grid de guardianes */}
        <div className="overflow-y-auto flex-1 p-4">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {GUARDIAN_ORDER.map((type) => {
              const meta = GUARDIAN_META[type];
              const accent = GUARDIAN_ACCENT[type];
              const svg = SVG_MAP[type][0](64);
              const isCurrent = type === currentGuardian;
              const isSelected = type === selected;
              const isDisabled = alreadyChanged && isChange && !isCurrent;

              return (
                <button
                  key={type}
                  onClick={() => !isDisabled && setSelected(type)}
                  disabled={isDisabled}
                  className={[
                    'relative rounded-xl border-2 p-3 flex flex-col items-center gap-2 transition-all duration-200 text-left',
                    isDisabled
                      ? 'border-gray-200 bg-gray-50 opacity-40 cursor-not-allowed'
                      : isSelected
                      ? `${accent.border} ${accent.bg} shadow-md scale-105`
                      : isCurrent
                      ? `${accent.border} bg-white shadow-sm`
                      : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm hover:scale-102',
                  ].join(' ')}
                >
                  {/* Badges */}
                  {isCurrent && (
                    <span className={`absolute top-2 right-2 ${accent.badge} text-white text-xs px-1.5 py-0.5 rounded-full font-medium`}>
                      Actual
                    </span>
                  )}
                  {isSelected && !isCurrent && (
                    <span className="absolute top-2 right-2 bg-green-500 text-white text-xs px-1.5 py-0.5 rounded-full font-medium">
                      ✓
                    </span>
                  )}

                  {/* SVG fase 0 */}
                  <div className="flex items-center justify-center" style={{ width: 64, height: 64 }}>
                    {svg}
                  </div>

                  {/* Info */}
                  <div className="text-center w-full">
                    <div className="flex items-center justify-center gap-1">
                      <span className="text-base">{meta.emoji}</span>
                      <span className={`font-bold text-sm ${isSelected ? accent.text : 'text-gray-800'}`}>
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5">{meta.element}</p>
                    <p className="text-xs text-gray-600 mt-1 line-clamp-2 leading-snug">
                      {meta.tagline}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Descripción del seleccionado */}
          {selected && (
            <div className={`mt-4 rounded-xl border-2 ${GUARDIAN_ACCENT[selected].border} ${GUARDIAN_ACCENT[selected].bg} p-4`}>
              <div className="flex items-start gap-3">
                <div style={{ width: 56, height: 56, flexShrink: 0 }}>
                  {SVG_MAP[selected][0](56)}
                </div>
                <div>
                  <h3 className={`font-bold text-base ${GUARDIAN_ACCENT[selected].text}`}>
                    {GUARDIAN_META[selected].emoji} {GUARDIAN_META[selected].label}
                    <span className="ml-2 text-gray-500 font-normal text-sm">— {GUARDIAN_META[selected].element}</span>
                  </h3>
                  <p className="text-sm text-gray-700 mt-1">{GUARDIAN_META[selected].description}</p>
                  <p className={`text-xs mt-2 font-medium italic ${GUARDIAN_ACCENT[selected].text}`}>
                    "{GUARDIAN_META[selected].tagline}"
                  </p>
                  <div className="mt-2">
                    <p className="text-xs text-gray-500 font-medium mb-1">Evolución:</p>
                    <div className="flex flex-wrap gap-1">
                      {GUARDIAN_META[selected].phaseNames.map((name, i) => (
                        <span key={i} className={`text-xs px-1.5 py-0.5 rounded-full ${i === 0 ? 'bg-gray-200 text-gray-600' : `${GUARDIAN_ACCENT[selected].badge} text-white opacity-${i < 3 ? '60' : i < 5 ? '80' : '100'}`}`}>
                          {name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="border-t border-gray-100 px-6 py-4 flex items-center justify-between gap-3 bg-gray-50">
          {error && <p className="text-red-600 text-sm flex-1">{error}</p>}
          {!error && <div className="flex-1" />}

          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-100 transition-colors"
            >
              Cancelar
            </button>
            <button
              onClick={handleConfirm}
              disabled={!selected || loading || (alreadyChanged && isChange)}
              className="px-5 py-2 rounded-lg bg-indigo-600 text-white text-sm font-bold hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? 'Guardando...' : isFirstSelection ? '¡Elegir Guardián!' : 'Confirmar Cambio'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
