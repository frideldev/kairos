import { useState } from 'react';
import { X, Sparkles } from 'lucide-react';
import { BADGE_DEFINITIONS, type BadgeType } from '../types/badge.types';

interface BadgeCardProps {
  badgeType: BadgeType;
  earned: boolean;
  earnedAt?: Date;
  onClick?: () => void;
}

export function BadgeCard({ badgeType, earned, earnedAt, onClick }: BadgeCardProps) {
  const badge = BADGE_DEFINITIONS[badgeType];

  return (
    <div
      onClick={earned ? onClick : undefined}
      className={`
        relative p-6 rounded-xl border-2 transition-all
        ${earned 
          ? 'bg-white border-gray-200 hover:shadow-lg cursor-pointer' 
          : 'bg-gray-50 border-gray-100 opacity-50'
        }
      `}
    >
      {/* Badge Icon */}
      <div className={`
        w-20 h-20 mx-auto mb-4 rounded-full flex items-center justify-center text-4xl
        ${earned ? badge.color : 'bg-gray-200'}
      `}>
        {earned ? badge.icon : '🔒'}
      </div>

      {/* Badge Name */}
      <h3 className={`text-center font-bold mb-2 ${earned ? 'text-gray-900' : 'text-gray-400'}`}>
        {badge.name}
      </h3>

      {/* Badge Description */}
      <p className={`text-sm text-center ${earned ? 'text-gray-600' : 'text-gray-400'}`}>
        {badge.description}
      </p>

      {/* Earned Date */}
      {earned && earnedAt && (
        <div className="mt-3 text-center">
          <span className="text-xs text-gray-500">
            Obtenido el {earnedAt.toLocaleDateString()}
          </span>
        </div>
      )}

      {/* Sparkle Effect for Earned Badges */}
      {earned && (
        <div className="absolute -top-2 -right-2">
          <Sparkles className="h-6 w-6 text-yellow-400" />
        </div>
      )}
    </div>
  );
}

interface BadgeModalProps {
  badgeType: BadgeType;
  isOpen: boolean;
  onClose: () => void;
}

export function BadgeModal({ badgeType, isOpen, onClose }: BadgeModalProps) {
  const badge = BADGE_DEFINITIONS[badgeType];
  const animate = isOpen;
  
  // Generate random positions once
  const [confettiPositions] = useState(() =>
    Array.from({ length: 20 }, () => ({
      left: Math.random() * 100,
      top: Math.random() * 100,
      delay: Math.random() * 2,
      color: ['bg-yellow-400', 'bg-blue-400', 'bg-pink-400', 'bg-purple-400'][Math.floor(Math.random() * 4)]
    }))
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div
        className={`
          bg-white rounded-2xl max-w-md w-full p-8 relative
          transform transition-all duration-500
          ${animate ? 'scale-100 opacity-100' : 'scale-50 opacity-0'}
        `}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-lg hover:bg-gray-100 transition-colors"
        >
          <X className="h-5 w-5 text-gray-500" />
        </button>

        {/* Confetti Effect */}
        <div className="absolute inset-0 overflow-hidden rounded-2xl pointer-events-none">
          {confettiPositions.map((pos, i) => (
            <div
              key={i}
              className={`
                absolute w-2 h-2 rounded-full
                ${pos.color}
                animate-pulse
              `}
              style={{
                left: `${pos.left}%`,
                top: `${pos.top}%`,
                animationDelay: `${pos.delay}s`
              }}
            />
          ))}
        </div>

        {/* Content */}
        <div className="text-center relative z-10">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">
            🎉 ¡Nuevo Badge Desbloqueado!
          </h2>

          {/* Badge Icon with Animation */}
          <div
            className={`
              w-32 h-32 mx-auto mb-6 rounded-full flex items-center justify-center text-6xl
              ${badge.color}
              ${animate ? 'animate-bounce' : ''}
            `}
          >
            {badge.icon}
          </div>

          {/* Badge Info */}
          <h3 className="text-2xl font-bold text-gray-900 mb-3">{badge.name}</h3>
          <p className="text-gray-600 mb-8">{badge.description}</p>

          {/* Close Button */}
          <button
            onClick={onClose}
            className="w-full py-3 bg-linear-to-br from-blue-500 to-purple-600 text-white rounded-lg font-semibold hover:shadow-lg transition-all"
          >
            ¡Genial!
          </button>
        </div>
      </div>
    </div>
  );
}
