import React, { useState } from 'react';
import { Shield, ShieldCheck } from 'lucide-react';
import { StreakService } from '../../services/streak.service';
import { localDateStr } from '../../utils/dateLocal';
import type { StreakData } from '../../types/user.types';

interface Props {
  userId: string;
  courseId: string;
  streak: StreakData;
  userXP: number;
  onUpdated: () => void;
}

const ShieldPanel: React.FC<Props> = ({ userId, courseId, streak, userXP, onUpdated }) => {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  const shields = streak.streak_shield_count ?? 0;
  const today = localDateStr();
  const shieldActive = !!(streak.shield_active_until && streak.shield_active_until >= today);

  const handle = async (action: 'buy' | 'activate') => {
    setLoading(true);
    setMessage('');
    const res =
      action === 'buy'
        ? await StreakService.buyShield(userId, courseId)
        : await StreakService.activateShield(userId, courseId);
    setMessage(res.message);
    if (res.success) onUpdated();
    setLoading(false);
  };

  return (
    <div className="bg-white border border-gray-200 rounded-xl p-5">
      <div className="flex items-center gap-2 mb-4">
        <Shield className="w-5 h-5 text-blue-500" />
        <h3 className="font-semibold text-gray-900">Escudos de Racha</h3>
        <span className="ml-auto text-xs text-gray-500">Max 3</span>
      </div>

      {/* Inventory */}
      <div className="flex items-center gap-2 mb-4">
        {[0, 1, 2].map(i => (
          <div
            key={i}
            className={[
              'w-10 h-10 rounded-lg flex items-center justify-center border-2 transition-colors',
              i < shields
                ? 'bg-blue-50 border-blue-300'
                : 'bg-gray-50 border-gray-200'
            ].join(' ')}
          >
            <Shield
              className={`w-5 h-5 ${i < shields ? 'text-blue-500' : 'text-gray-300'}`}
            />
          </div>
        ))}
        <span className="ml-1 text-sm text-gray-500">{shields}/3 disponibles</span>
      </div>

      {/* Active shield banner */}
      {shieldActive && (
        <div className="flex items-center gap-2 text-sm text-blue-700 bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 mb-4">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          <span>Escudo activo hasta <strong>{streak.shield_active_until}</strong></span>
        </div>
      )}

      {/* Feedback */}
      {message && (
        <p className="text-sm text-gray-700 bg-gray-50 rounded-lg px-3 py-2 mb-4">
          {message}
        </p>
      )}

      {/* Actions */}
      <div className="flex gap-2">
        <button
          onClick={() => handle('buy')}
          disabled={loading || shields >= 3 || userXP < 100}
          title={userXP < 100 ? `Necesitas 100 XP (tienes ${userXP})` : ''}
          className="flex-1 px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white rounded-lg transition-colors text-sm font-medium"
        >
          Comprar (100 XP)
        </button>
        {shields > 0 && !shieldActive && (
          <button
            onClick={() => handle('activate')}
            disabled={loading}
            className="flex-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-lg transition-colors text-sm font-medium"
          >
            Activar (48h)
          </button>
        )}
      </div>
    </div>
  );
};

export default ShieldPanel;
