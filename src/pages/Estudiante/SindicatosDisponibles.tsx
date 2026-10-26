import { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, Shield, Trophy, Search, Code, UserPlus, Star, TrendingUp, AlertCircle } from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { syndicateService } from '../../services/syndicate.service';
import { userService } from '../../services/user.service';
import { where } from 'firebase/firestore';
import type { SyndicateWithMembers } from '../../types/syndicate.types';

export default function SindicatosDisponibles() {
  const authContext = useContext(AuthContext);
  const user = authContext?.userProfile;
  const navigate = useNavigate();
  const [syndicates, setSyndicates] = useState<SyndicateWithMembers[]>([]);
  const [filteredSyndicates, setFilteredSyndicates] = useState<SyndicateWithMembers[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [joining, setJoining] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (user?.syndicate_id) {
      navigate('/estudiante/sindicato');
    } else {
      loadSyndicates();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, navigate]);

  const loadSyndicates = async () => {
    if (!user?.world_id) return;

    try {
      setLoading(true);
      // Obtener sindicatos del world
      const syndicatesData = await syndicateService.getByWorldId(user.world_id);
      
      // Obtener miembros para cada sindicato
      const syndicatesWithMembers = await Promise.all(
        syndicatesData.map(async (syndicate) => {
          const members = await userService.getAll([
            where('syndicate_id', '==', syndicate.id)
          ]);
          
          return {
            ...syndicate,
            members: members.map(m => ({ id: m.id, name: m.name, xp_total: m.xp_total || 0 })),
            member_count: members.length
          };
        })
      );

      // Ordenar por XP total
      syndicatesWithMembers.sort((a, b) => b.total_xp - a.total_xp);
      
      // Agregar ranking
      const withRanking = syndicatesWithMembers.map((s, index) => ({
        ...s,
        rank: index + 1
      }));

      setSyndicates(withRanking);
      setFilteredSyndicates(withRanking);
    } catch (error) {
      console.error('Error loading syndicates:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (value: string) => {
    setSearchTerm(value);
    if (!value.trim()) {
      setFilteredSyndicates(syndicates);
    } else {
      const filtered = syndicates.filter(s => 
        s.name.toLowerCase().includes(value.toLowerCase())
      );
      setFilteredSyndicates(filtered);
    }
  };

  const handleJoinWithCode = async () => {
    if (!inviteCode.trim() || !user?.id) return;

    try {
      setJoining(true);
      setError('');

      // Buscar sindicato por código
      const syndicate = await syndicateService.getByInviteCode(inviteCode.toUpperCase());
      
      if (!syndicate) {
        setError('Código de invitación inválido');
        return;
      }

      // Verificar si está activo
      if (!syndicate.is_active) {
        setError('Este sindicato no está activo');
        return;
      }

      // Verificar cupo disponible
      const members = await userService.getAll([
        where('syndicate_id', '==', syndicate.id)
      ]);

      if (members.length >= syndicate.max_members) {
        setError('Este sindicato está lleno');
        return;
      }

      // Unirse al sindicato
      await userService.joinSyndicate(user.id, syndicate.id);
      
      // Redirigir a la página del sindicato
      navigate('/estudiante/sindicato');
    } catch (error) {
      console.error('Error joining syndicate:', error);
      setError('Error al unirse al sindicato');
    } finally {
      setJoining(false);
    }
  };

  const handleJoinSyndicate = async (syndicateId: string, maxMembers: number, currentMembers: number) => {
    if (!user?.id) return;

    // Verificar cupo
    if (currentMembers >= maxMembers) {
      setError('Este sindicato está lleno');
      return;
    }

    try {
      setJoining(true);
      await userService.joinSyndicate(user.id, syndicateId);
      navigate('/estudiante/sindicato');
    } catch (error) {
      console.error('Error joining syndicate:', error);
      setError('Error al unirse al sindicato');
    } finally {
      setJoining(false);
    }
  };

  const getRankIcon = (rank: number) => {
    if (rank === 1) return Trophy;
    if (rank === 2) return Shield;
    if (rank === 3) return Star;
    return Users;
  };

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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Sindicatos Disponibles</h1>
        <p className="text-gray-600">Únete a un sindicato para colaborar con otros estudiantes</p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Users className="h-8 w-8 text-primary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">{syndicates.length}</div>
          <div className="text-gray-600 text-sm">Sindicatos Activos</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <UserPlus className="h-8 w-8 text-secondary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">
            {syndicates.reduce((acc, s) => acc + s.member_count, 0)}
          </div>
          <div className="text-gray-600 text-sm">Miembros Totales</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Trophy className="h-8 w-8 text-yellow-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">
            {syndicates.reduce((acc, s) => acc + s.total_xp, 0).toLocaleString()}
          </div>
          <div className="text-gray-600 text-sm">XP Total Combinado</div>
        </div>

        <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <TrendingUp className="h-8 w-8 text-primary-600" />
          </div>
          <div className="text-3xl font-bold mb-1 text-gray-900">
            {syndicates.length > 0 
              ? Math.round(syndicates.reduce((acc, s) => acc + s.total_xp, 0) / syndicates.length).toLocaleString()
              : 0
            }
          </div>
          <div className="text-gray-600 text-sm">XP Promedio</div>
        </div>
      </div>

      {/* Search and Join with Code */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input
            type="text"
            placeholder="Buscar sindicato por nombre..."
            value={searchTerm}
            onChange={(e) => handleSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>

        {/* Join with Code Button */}
        <button
          onClick={() => setShowJoinModal(true)}
          className="flex items-center justify-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
        >
          <Code className="h-5 w-5" />
          Unirse con Código
        </button>
      </div>

      {/* Error Message */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-center gap-3">
          <AlertCircle className="h-5 w-5 text-red-600 shrink-0" />
          <p className="text-red-800">{error}</p>
        </div>
      )}

      {/* Syndicates Grid */}
      {filteredSyndicates.length === 0 ? (
        <div className="text-center py-12">
          <Users className="h-16 w-16 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 mb-2">No hay sindicatos disponibles</h3>
          <p className="text-gray-600">
            {searchTerm ? 'No se encontraron sindicatos con ese nombre' : 'Aún no se han creado sindicatos en este mundo'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredSyndicates.map((syndicate) => {
            const RankIcon = getRankIcon(syndicate.rank || 0);
            const isFull = syndicate.member_count >= syndicate.max_members;

            return (
              <div
                key={syndicate.id}
                className="bg-white rounded-xl border border-gray-200 hover:shadow-lg transition-all overflow-hidden"
              >
                {/* Rank Badge */}
                <div className={`px-4 py-2 bg-linear-to-br ${
                  syndicate.rank === 1 ? 'from-yellow-400 to-yellow-500' :
                  syndicate.rank === 2 ? 'from-gray-300 to-gray-400' :
                  syndicate.rank === 3 ? 'from-amber-600 to-amber-700' :
                  'from-gray-100 to-gray-200'
                }`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <RankIcon className={`h-5 w-5 ${
                        syndicate.rank && syndicate.rank <= 3 ? 'text-white' : 'text-gray-600'
                      }`} />
                      <span className={`text-sm font-semibold ${
                        syndicate.rank && syndicate.rank <= 3 ? 'text-white' : 'text-gray-600'
                      }`}>
                        Ranking #{syndicate.rank}
                      </span>
                    </div>
                    <span className={`text-xs font-medium ${
                      syndicate.rank && syndicate.rank <= 3 ? 'text-white/90' : 'text-gray-500'
                    }`}>
                      {syndicate.total_xp.toLocaleString()} XP
                    </span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-6">
                  <h3 className="text-xl font-bold text-gray-900 mb-4">{syndicate.name}</h3>

                  {/* Stats */}
                  <div className="space-y-3 mb-6">
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">Miembros</span>
                      <span className="font-semibold text-gray-900">
                        {syndicate.member_count} / {syndicate.max_members}
                      </span>
                    </div>
                    
                    {/* Progress Bar */}
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className={`h-2 rounded-full transition-all ${
                          isFull ? 'bg-red-500' : 'bg-primary-500'
                        }`}
                        style={{ width: `${(syndicate.member_count / syndicate.max_members) * 100}%` }}
                      ></div>
                    </div>

                    <div className="flex items-center justify-between text-sm">
                      <span className="text-gray-600">XP Promedio</span>
                      <span className="font-semibold text-gray-900">
                        {syndicate.member_count > 0
                          ? Math.round(syndicate.total_xp / syndicate.member_count).toLocaleString()
                          : 0} XP
                      </span>
                    </div>
                  </div>

                  {/* Top Members Preview */}
                  {syndicate.members.length > 0 && (
                    <div className="mb-6">
                      <p className="text-xs text-gray-500 mb-2">Top Miembros</p>
                      <div className="flex -space-x-2">
                        {syndicate.members.slice(0, 5).map((member) => (
                          <div
                            key={member.id}
                            className="w-8 h-8 rounded-full bg-linear-to-br from-primary-50 to-primary-100 flex items-center justify-center text-primary-700 text-xs font-semibold border-2 border-white"
                            title={member.name}
                          >
                            {member.name.charAt(0).toUpperCase()}
                          </div>
                        ))}
                        {syndicate.members.length > 5 && (
                          <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center text-gray-600 text-xs font-semibold border-2 border-white">
                            +{syndicate.members.length - 5}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Join Button */}
                  <button
                    onClick={() => handleJoinSyndicate(syndicate.id, syndicate.max_members, syndicate.member_count)}
                    disabled={isFull || joining}
                    className={`w-full py-3 rounded-lg font-semibold transition-colors ${
                      isFull
                        ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                        : 'bg-primary-600 text-white hover:bg-primary-700'
                    }`}
                  >
                    {isFull ? 'Sindicato Lleno' : joining ? 'Uniéndose...' : 'Unirse al Sindicato'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Join with Code Modal */}
      {showJoinModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Unirse con Código</h2>
            <p className="text-gray-600 mb-6">
              Ingresa el código de invitación que te proporcionó tu sindicato
            </p>

            <input
              type="text"
              placeholder="Ej: ABC123"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
              className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary-500 focus:border-transparent mb-6 text-center text-2xl font-mono tracking-widest"
              maxLength={6}
            />

            {error && (
              <div className="bg-red-50 border border-red-200 rounded-lg p-3 mb-4 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-red-600 shrink-0" />
                <p className="text-sm text-red-800">{error}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => {
                  setShowJoinModal(false);
                  setInviteCode('');
                  setError('');
                }}
                className="flex-1 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleJoinWithCode}
                disabled={!inviteCode.trim() || joining}
                className="flex-1 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                {joining ? 'Uniéndose...' : 'Unirse'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
