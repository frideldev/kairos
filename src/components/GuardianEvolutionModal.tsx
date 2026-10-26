import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import KairosGuardian from './KairosGuardian';
import { GUARDIAN_META } from './KairosGuardian/utils';
import type { GuardianType } from '../types/user.types';

export interface EvolutionEvent {
  guardianType: GuardianType;
  newPhase: number;
  phaseName: string;
}

interface Props {
  event: EvolutionEvent;
  onClose: () => void;
}

// Fake XP values that land exactly at the target phase
const PHASE_XP = [0, 50, 200, 500, 1000, 2000, 5000] as const;

const PHASE_COLORS = [
  'from-gray-500 to-gray-600',
  'from-green-500 to-emerald-600',
  'from-blue-500 to-cyan-600',
  'from-purple-500 to-violet-600',
  'from-orange-500 to-amber-600',
  'from-pink-500 to-rose-600',
  'from-yellow-400 to-amber-500',
];

export default function GuardianEvolutionModal({ event, onClose }: Props) {
  const { guardianType, newPhase, phaseName } = event;
  const meta = GUARDIAN_META[guardianType];
  const phaseXp = PHASE_XP[newPhase] ?? 0;

  // Auto-dismiss countdown
  const [secondsLeft, setSecondsLeft] = useState(8);
  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(s => {
        if (s <= 1) { clearInterval(interval); onClose(); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [onClose]);

  // Stars burst animation class
  const [burst, setBurst] = useState(false);
  useEffect(() => {
    setTimeout(() => setBurst(true), 200);
  }, []);

  const colorClass = PHASE_COLORS[newPhase] ?? PHASE_COLORS[0];

  return (
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Card */}
      <div className="relative bg-white rounded-3xl overflow-hidden shadow-2xl w-full max-w-sm">
        {/* Gradient header */}
        <div className={`bg-linear-to-br ${colorClass} px-6 pt-8 pb-6 text-center`}>
          {/* Close */}
          <button
            onClick={onClose}
            className="absolute top-3 right-3 p-1.5 bg-white/20 hover:bg-white/40 rounded-full text-white transition-colors"
          >
            <X size={16} />
          </button>

          {/* Stars burst */}
          <div className={`text-3xl mb-2 transition-all duration-500 ${burst ? 'scale-125 opacity-100' : 'scale-75 opacity-0'}`}>
            ✨ 🌟 ✨
          </div>

          <p className="text-white/90 text-sm font-semibold uppercase tracking-widest mb-1">
            ¡Guardián Evolucionó!
          </p>
          <h2 className="text-white text-2xl font-extrabold drop-shadow">{phaseName}</h2>
          <p className="text-white/80 text-sm mt-1">{meta.emoji} {meta.label} · Fase {newPhase}</p>
        </div>

        {/* Guardian SVG */}
        <div className="flex justify-center -mt-8 mb-2">
          <div className="bg-white rounded-full p-3 shadow-xl border-4 border-white ring-4 ring-white ring-offset-2">
            <KairosGuardian
              guardianType={guardianType}
              xp={phaseXp}
              size={100}
              evolving
              animated={false}
            />
          </div>
        </div>

        {/* Body */}
        <div className="px-6 pb-6 text-center">
          <p className="text-gray-500 text-sm mb-1">{meta.tagline}</p>
          <p className="text-gray-400 text-xs mb-5">
            Sigue así para llegar a la próxima evolución
          </p>

          {/* Phase pills row */}
          <div className="flex justify-center gap-1 mb-5">
            {meta.phaseNames.map((name, i) => (
              <div
                key={i}
                title={name}
                className={`h-2 rounded-full transition-all ${
                  i < newPhase
                    ? 'w-4 bg-gray-300'
                    : i === newPhase
                    ? 'w-6 bg-linear-to-r ' + colorClass
                    : 'w-4 bg-gray-100 border border-gray-200'
                }`}
              />
            ))}
          </div>

          {/* CTA + countdown */}
          <button
            onClick={onClose}
            className={`w-full py-3 rounded-2xl font-bold text-white bg-linear-to-r ${colorClass} hover:opacity-90 transition-opacity text-sm`}
          >
            ¡Increíble! <Sparkles className="inline ml-1" size={14} />
          </button>
          <p className="text-xs text-gray-400 mt-2">
            Cerrando en {secondsLeft}s...
          </p>
        </div>
      </div>
    </div>
  );
}
