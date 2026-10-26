import { useState, useEffect, useContext } from 'react';
import { Trophy, Lock, Sparkles, Award, Star } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { badgeService } from '../../services/badge.service';
import { BadgeCard, BadgeModal } from '../../components/BadgeComponents';
import { BADGE_DEFINITIONS, type BadgeType, type Badge } from '../../types/badge.types';

export default function Badges() {
  const authContext = useContext(AuthContext);
  const user = authContext?.userProfile;
  
  const [earnedBadges, setEarnedBadges] = useState<Badge[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<BadgeType | null>(null);

  useEffect(() => {
    if (user?.id && user?.world_id) {
      loadBadges();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const loadBadges = async () => {
    if (!user?.id || !user?.world_id) return;

    try {
      setLoading(true);
      const badges = await badgeService.getByUserId(user.id);
      setEarnedBadges(badges);
    } catch (error) {
      console.error('Error loading badges:', error);
    } finally {
      setLoading(false);
    }
  };

  const allBadgeTypes = Object.keys(BADGE_DEFINITIONS) as BadgeType[];
  const earnedBadgeTypes = new Set(earnedBadges.map(b => b.badge_type));
  const earnedCount = earnedBadges.length;
  const totalCount = allBadgeTypes.length;
  const completionPercentage = (earnedCount / totalCount) * 100;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Colección de Badges</h1>
        <p className="text-gray-600">Desbloquea badges completando desafíos y alcanzando logros</p>
      </div>

      {/* Progress Card */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">Progreso de Colección</h3>
            <p className="text-sm text-gray-600">
              Has desbloqueado <strong>{earnedCount}</strong> de <strong>{totalCount}</strong> badges
            </p>
          </div>
          <div className="relative w-20 h-20">
            <svg className="transform -rotate-90 w-20 h-20">
              <circle
                cx="40"
                cy="40"
                r="30"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                className="text-gray-200"
              />
              <circle
                cx="40"
                cy="40"
                r="30"
                stroke="currentColor"
                strokeWidth="8"
                fill="transparent"
                strokeDasharray={`${2 * Math.PI * 30}`}
                strokeDashoffset={`${2 * Math.PI * 30 * (1 - completionPercentage / 100)}`}
                className="text-primary-600"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center">
              <span className="text-lg font-bold text-gray-900">
                {Math.round(completionPercentage)}%
              </span>
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-gray-200 rounded-full h-3">
          <div
            className="bg-linear-to-r from-primary-500 to-secondary-500 h-3 rounded-full transition-all duration-500"
            style={{ width: `${completionPercentage}%` }}
          ></div>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Trophy className="h-8 w-8 text-yellow-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{earnedCount}</div>
          <div className="text-gray-600 text-sm">Badges Obtenidos</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Lock className="h-8 w-8 text-gray-500" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{totalCount - earnedCount}</div>
          <div className="text-gray-600 text-sm">Badges Bloqueados</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Sparkles className="h-8 w-8 text-primary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">
            {Math.round(completionPercentage)}%
          </div>
          <div className="text-gray-600 text-sm">Completado</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Award className="h-8 w-8 text-secondary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">
            {earnedBadges.length > 0
              ? earnedBadges.filter(b => {
                  const daysSinceEarned = (Date.now() - b.earned_at.toDate().getTime()) / (1000 * 60 * 60 * 24);
                  return daysSinceEarned <= 7;
                }).length
              : 0
            }
          </div>
          <div className="text-gray-600 text-sm">Últimos 7 Días</div>
        </div>
      </div>

      {/* Earned Badges Section */}
      {earnedCount > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-6">
            <Star className="h-6 w-6 text-yellow-500" />
            <h2 className="text-2xl font-bold text-gray-900">Badges Desbloqueados</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {allBadgeTypes
              .filter(type => earnedBadgeTypes.has(type))
              .map(badgeType => {
                const badge = earnedBadges.find(b => b.badge_type === badgeType);
                return (
                  <BadgeCard
                    key={badgeType}
                    badgeType={badgeType}
                    earned={true}
                    earnedAt={badge?.earned_at.toDate()}
                    onClick={() => setSelectedBadge(badgeType)}
                  />
                );
              })}
          </div>
        </div>
      )}

      {/* Locked Badges Section */}
      {totalCount - earnedCount > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-6">
            <Lock className="h-6 w-6 text-gray-400" />
            <h2 className="text-2xl font-bold text-gray-900">Badges por Desbloquear</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {allBadgeTypes
              .filter(type => !earnedBadgeTypes.has(type))
              .map(badgeType => (
                <BadgeCard
                  key={badgeType}
                  badgeType={badgeType}
                  earned={false}
                />
              ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {earnedCount === 0 && (
        <div className="text-center py-12">
          <Trophy className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">
            ¡Comienza tu Colección!
          </h3>
          <p className="text-gray-600">
            Completa misiones y alcanza logros para desbloquear badges
          </p>
        </div>
      )}

      {/* Badge Detail Modal */}
      {selectedBadge && (
        <BadgeModal
          badgeType={selectedBadge}
          isOpen={!!selectedBadge}
          onClose={() => setSelectedBadge(null)}
        />
      )}
    </div>
  );
}
