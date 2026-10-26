import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Trophy, Crown, Code, Copy, Check, LogOut, Star, TrendingUp, Award, Target, Zap } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { syndicateService } from '../../services/syndicate.service';
import { userService } from '../../services/user.service';
import { progressService } from '../../services/progress.service';
import { where } from 'firebase/firestore';
import type { Syndicate } from '../../types/syndicate.types';
import type { User } from '../../types/user.types';

interface MemberWithContribution extends User {
  contribution: number;
  percentage: number;
  missionsCompleted: number;
}

export default function MiSindicato() {
  const authContext = useContext(AuthContext);
  const user = authContext?.userProfile;
  const navigate = useNavigate();
  const [syndicate, setSyndicate] = useState<Syndicate | null>(null);
  const [members, setMembers] = useState<MemberWithContribution[]>([]);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    if (!user?.syndicate_id) {
      navigate('/estudiante/sindicatos');
    } else {
      loadSyndicateData();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, navigate]);

  const loadSyndicateData = async () => {
    if (!user?.syndicate_id) return;

    try {
      setLoading(true);
      
      // Cargar datos del sindicato
      const syndicateData = await syndicateService.getById(user.syndicate_id);
      if (!syndicateData) {
        navigate('/estudiante/sindicatos');
        return;
      }
      setSyndicate(syndicateData);

      // Cargar miembros
      const membersData = await userService.getAll([
        where('syndicate_id', '==', user.syndicate_id)
      ]);

      // Calcular contribuciones de cada miembro
      const membersWithContributions = await Promise.all(
        membersData.map(async (member) => {
          // Obtener progreso del miembro para calcular misiones completadas
          const progress = await progressService.getAll([
            where('user_id', '==', member.id),
            where('completed_at', '!=', null)
          ]);
          const completedMissions = progress.length;
          const contribution = member.xp_total || 0;

          return {
            ...member,
            contribution,
            percentage: syndicateData.total_xp > 0 
              ? (contribution / syndicateData.total_xp) * 100 
              : 0,
            missionsCompleted: completedMissions
          };
        })
      );

      // Ordenar por contribución (XP)
      membersWithContributions.sort((a, b) => (b.contribution || 0) - (a.contribution || 0));
      setMembers(membersWithContributions);
    } catch (error) {
      console.error('Error loading syndicate data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyInviteCode = () => {
    if (syndicate?.invite_code) {
      navigator.clipboard.writeText(syndicate.invite_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleLeaveSyndicate = async () => {
    if (!user?.id) return;

    try {
      setLeaving(true);
      await userService.leaveSyndicate(user.id);
      navigate('/estudiante/sindicatos');
    } catch (error) {
      console.error('Error leaving syndicate:', error);
    } finally {
      setLeaving(false);
      setShowLeaveModal(false);
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return Crown;
    if (rank === 2) return Trophy;
    if (rank === 3) return Award;
    return Star;
  };

  const getRankColor = (rank: number) => {
    if (rank === 1) return 'text-yellow-400';
    if (rank === 2) return 'text-gray-300';
    if (rank === 3) return 'text-amber-600';
    return 'text-gray-400';
  };

  const getLevel = (xp: number) => Math.floor(xp / 1000) + 1;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-16 w-16 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (!syndicate) {
    return null;
  }

  const myRank = members.findIndex(m => m.id === user?.id) + 1;
  const myData = members.find(m => m.id === user?.id);
  const averageXP = members.length > 0 ? Math.round(syndicate.total_xp / members.length) : 0;
  const totalMissions = members.reduce((acc, m) => acc + m.missionsCompleted, 0);

  return (
    <div className="p-8 space-y-8">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">{syndicate.name}</h1>
          <p className="text-gray-600">Tu sindicato y equipo de colaboración</p>
        </div>
        <button
          onClick={() => setShowLeaveModal(true)}
          className="flex items-center gap-2 px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Salir del Sindicato
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Trophy className="h-8 w-8 text-yellow-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{syndicate.total_xp.toLocaleString()}</div>
          <div className="text-gray-600 text-sm">XP Total del Sindicato</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Users className="h-8 w-8 text-primary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{members.length} / {syndicate.max_members}</div>
          <div className="text-gray-600 text-sm">Miembros Activos</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <TrendingUp className="h-8 w-8 text-secondary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{averageXP.toLocaleString()}</div>
          <div className="text-gray-600 text-sm">XP Promedio</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Target className="h-8 w-8 text-primary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{totalMissions}</div>
          <div className="text-gray-600 text-sm">Misiones Completadas</div>
        </div>
      </div>

      {/* Invite Code Card */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-2">
              <Code className="h-5 w-5 text-primary-600" />
              <h3 className="text-lg font-semibold text-gray-900">Código de Invitación</h3>
            </div>
            <p className="text-gray-600 text-sm mb-4">
              Comparte este código con otros estudiantes para que se unan a tu sindicato
            </p>
            <div className="flex items-center gap-3">
              <div className="bg-gray-50 px-6 py-3 rounded-lg border border-gray-200">
                <code className="text-2xl font-bold text-primary-600 tracking-widest">
                  {syndicate.invite_code}
                </code>
              </div>
              <button
                onClick={handleCopyInviteCode}
                className="flex items-center gap-2 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                {copied ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiado
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* My Contribution Card */}
      {myData && (
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Mi Contribución</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <p className="text-sm text-gray-600 mb-1">Mi Rango</p>
              <div className="flex items-center gap-2">
                <span className="text-2xl font-bold text-gray-900">#{myRank}</span>
                <span className="text-sm text-gray-500">de {members.length}</span>
              </div>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Mi XP</p>
              <p className="text-2xl font-bold text-gray-900">{myData.contribution.toLocaleString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">% del Total</p>
              <p className="text-2xl font-bold text-gray-900">{myData.percentage.toFixed(1)}%</p>
            </div>
            <div>
              <p className="text-sm text-gray-600 mb-1">Misiones</p>
              <p className="text-2xl font-bold text-gray-900">{myData.missionsCompleted}</p>
            </div>
          </div>
        </div>
      )}

      {/* Members List */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Miembros del Sindicato</h3>
        </div>

        <div className="divide-y divide-gray-200">
          {members.map((member, index) => {
            const RankIcon = getRankIcon(index + 1);
            const rankColor = getRankColor(index + 1);
            const level = getLevel(member.contribution);
            const isMe = member.id === user?.id;

            return (
              <div
                key={member.id}
                className={`p-6 hover:bg-gray-50 transition-colors ${
                  isMe ? 'bg-blue-50' : ''
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1">
                    {/* Rank */}
                    <div className="flex items-center gap-2 w-16">
                      <RankIcon className={`h-6 w-6 ${rankColor}`} />
                      <span className="text-lg font-bold text-gray-900">#{index + 1}</span>
                    </div>

                    {/* Avatar */}
                    <div className={`w-14 h-14 rounded-full bg-linear-to-br ${
                      isMe ? 'from-primary-50 to-primary-100' : 'from-gray-200 to-gray-300'
                    } flex items-center justify-center text-primary-700 text-xl font-bold shrink-0 border-2 border-white`}>
                      {member.name.charAt(0).toUpperCase()}
                    </div>

                    {/* Info */}
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h4 className="font-semibold text-gray-900">{member.name}</h4>
                        {isMe && (
                          <span className="px-2 py-0.5 bg-primary-100 text-primary-700 text-xs font-medium rounded">
                            Tú
                          </span>
                        )}
                        <span className="px-2 py-0.5 bg-secondary-100 text-secondary-700 text-xs font-medium rounded">
                          Nivel {level}
                        </span>
                      </div>
                      <div className="flex items-center gap-4 text-sm text-gray-600">
                        <div className="flex items-center gap-1">
                          <Zap className="h-4 w-4 text-yellow-500" />
                          <span>{member.contribution.toLocaleString()} XP</span>
                        </div>
                        <div className="flex items-center gap-1">
                          <Target className="h-4 w-4 text-green-500" />
                          <span>{member.missionsCompleted} misiones</span>
                        </div>
                        <span>•</span>
                        <span>{member.percentage.toFixed(1)}% del total</span>
                      </div>
                    </div>

                    {/* Contribution Progress */}
                    <div className="w-64 hidden lg:block">
                      <div className="flex items-center justify-between text-xs text-gray-600 mb-1">
                        <span>Contribución</span>
                        <span>{member.percentage.toFixed(1)}%</span>
                      </div>
                      <div className="w-full bg-gray-200 rounded-full h-2">
                        <div
                          className={`h-2 rounded-full ${
                            isMe ? 'bg-primary-500' : 'bg-secondary-500'
                          }`}
                          style={{ width: `${Math.min(member.percentage, 100)}%` }}
                        ></div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Leave Modal */}
      {showLeaveModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">¿Salir del Sindicato?</h2>
            <p className="text-gray-600 mb-6">
              ¿Estás seguro de que quieres salir de <strong>{syndicate.name}</strong>? 
              Podrás unirte a otro sindicato después.
            </p>

            <div className="flex gap-3">
              <button
                onClick={() => setShowLeaveModal(false)}
                disabled={leaving}
                className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleLeaveSyndicate}
                disabled={leaving}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {leaving ? 'Saliendo...' : 'Salir del Sindicato'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
