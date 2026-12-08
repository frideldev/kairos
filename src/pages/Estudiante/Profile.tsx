import { useEffect, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import KairosGuardian from '../../components/KairosGuardian';
import GuardianSelector from '../../components/KairosGuardian/GuardianSelector';
import { GUARDIAN_META } from '../../components/KairosGuardian/utils';
import { GuardianService } from '../../services/guardian.service';
import type { GuardianType } from '../../types/user.types';
import { 
  User as UserIcon, 
  Mail, 
  Calendar, 
  Award, 
  Trophy, 
  Target,
  Star,
  TrendingUp,
  Edit,
  Save,
  X,
  Shield,
  Zap
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { userService } from '../../services/user.service';
import { progressService } from '../../services/progress.service';
import { missionService } from '../../services/mission.service';
import { fetchWithQueryCache, QUERY_STALE_TIME } from '../../hooks/queries/useQueryData';

import type { User } from '../../types/user.types';
import type { Mission } from '../../types/mission.types';

interface ProfileStats {
  totalXP: number;
  level: number;
  completedMissions: number;
  totalMissions: number;
  currentRank: number;
  totalStudents: number;
  badges: number;
}

interface MissionHistory {
  mission: Mission;
  completedAt: Date;
  xpEarned: number;
}

export default function EstudianteProfile() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser } = authContext;
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [userData, setUserData] = useState<User | null>(null);
  const [stats, setStats] = useState<ProfileStats>({
    totalXP: 0,
    level: 1,
    completedMissions: 0,
    totalMissions: 0,
    currentRank: 0,
    totalStudents: 0,
    badges: 0
  });
  const [missionHistory, setMissionHistory] = useState<MissionHistory[]>([]);
  const [showGuardianSelector, setShowGuardianSelector] = useState(false);
  const [guardianNickname, setGuardianNickname] = useState('');
  const [editingNickname, setEditingNickname] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: ''
  });

  useEffect(() => {
    if (currentUser) {
      loadProfile();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  const loadProfile = async () => {
    if (!currentUser) return;

    try {
      setLoading(true);

      // Load user data
      const user = await userService.getById(currentUser.uid);
      if (!user) return;
      
      setUserData(user);
      setGuardianNickname(user.guardian_nickname || '');
      setFormData({
        name: user.name || '',
        email: user.email
      });

      const totalXP = user.xp_total || 0;
      const level = Math.floor(totalXP / 1000) + 1;

      // Load all progress - ✅ SEGURO: Filtrar solo propio progreso
      const studentProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid)
      ]);
      
      // Get completed missions - solo tareas aprobadas
      const completedProgress = studentProgress.filter(p => 
        p.completed_at && 
        (p.approval_status === 'approved' || p.approval_status === null)
      );
      const uniqueMissionIds = new Set(completedProgress.map(p => p.mission_id));
      
      // ✅ Sprint 2+3: Paralelo + caché 5 min por misión
      const missionIds = Array.from(uniqueMissionIds);
      const missionResults = await Promise.all(
        missionIds.map(mId => fetchWithQueryCache(['missions', mId], QUERY_STALE_TIME.CONTENT, () => missionService.getById(mId)))
      );

      const history: MissionHistory[] = [];
      missionResults.forEach((mission, i) => {
        const missionId = missionIds[i];
        if (mission) {
          const missionProgress = completedProgress
            .filter(p => p.mission_id === missionId)
            .sort((a, b) => (b.completed_at?.seconds || 0) - (a.completed_at?.seconds || 0));

          if (missionProgress[0]) {
            const approvedProgress = missionProgress.filter(p =>
              p.approval_status === 'approved' || p.approval_status === null
            );
            history.push({
              mission,
              completedAt: new Date(missionProgress[0].completed_at!.seconds * 1000),
              xpEarned: approvedProgress.reduce((sum, p) => sum + (p.xp_earned || 0), 0)
            });
          }
        }
      });

      // Sort by completion date
      history.sort((a, b) => b.completedAt.getTime() - a.completedAt.getTime());
      setMissionHistory(history.slice(0, 10)); // Show last 10

      // ✅ SPRINT 1+3: Ranking por xp_total directo + caché 90 s
      const profileWorldId = user.world_id || '';
      const allStudents = await fetchWithQueryCache(['users', 'role', 'estudiante', profileWorldId], QUERY_STALE_TIME.RANKING, () => userService.getByRole(profileWorldId, 'estudiante'));
      const sortedStudents = [...allStudents].sort((a, b) => (b.xp_total || 0) - (a.xp_total || 0));
      const currentRank = sortedStudents.findIndex(s => s.id === currentUser.uid) + 1;

      // TODO: Implement badges system
      const badges = 0;

      setStats({
        totalXP,
        level,
        completedMissions: uniqueMissionIds.size,
        totalMissions: studentProgress.length,
        currentRank,
        totalStudents: allStudents.length,
        badges
      });

    } catch (error) {
      console.error('Error loading profile:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!currentUser || !userData) return;

    try {
      await userService.update(currentUser.uid, {
        name: formData.name
      });
      
      setUserData({ ...userData, name: formData.name });
      setEditing(false);
    } catch (error) {
      console.error('Error updating profile:', error);
      alert('Error al actualizar el perfil');
    }
  };

  const handleGuardianSelect = async (type: GuardianType) => {
    if (!currentUser || !userData) return;
    if (userData.guardian_type) {
      await GuardianService.changeGuardianType(currentUser.uid, type, userData.guardian_type_changed_at ?? null);
    } else {
      await GuardianService.selectGuardian(currentUser.uid, type);
    }
    // Refresh profile
    const updated = await userService.getById(currentUser.uid);
    if (updated) setUserData(updated);
  };

  const handleNicknameSave = async () => {
    if (!currentUser) return;
    await GuardianService.updateNickname(currentUser.uid, guardianNickname);
    const updated = await userService.getById(currentUser.uid);
    if (updated) setUserData(updated);
    setEditingNickname(false);
  };

  const handleCancel = () => {
    setFormData({
      name: userData?.name || '',
      email: userData?.email || ''
    });
    setEditing(false);
  };

  const formatDate = (date: Date): string => {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }).format(date);
  };

  const getXPForNextLevel = (): number => {
    return (stats.level * 1000) - stats.totalXP;
  };

  const getLevelProgress = (): number => {
    const currentLevelXP = stats.totalXP % 1000;
    return (currentLevelXP / 1000) * 100;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="spinner-dark w-12 h-12" />
      </div>
    );
  }

  if (!userData) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-400 dark:text-gray-500">No se pudo cargar el perfil</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-6 max-w-6xl mx-auto">

      {/* ── Page header ─────────────────────────────────── */}
      <div className="flex flex-wrap justify-between items-start gap-4">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Mi Perfil</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Gestiona tu información y estadísticas</p>
        </div>
        <button
          onClick={() => navigate('/estudiante/dashboard')}
          className="flex items-center gap-2 px-4 py-2 rounded-xl border border-gray-200 dark:border-gray-700
            text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-white/5 transition-colors text-sm font-medium"
        >
          ← Volver al Dashboard
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Left column ─────────────────────────────── */}
        <div className="space-y-5">

          {/* Avatar + basic info */}
          <div className="card p-6! text-center">
            <div className="w-24 h-24 rounded-full bg-linear-to-br from-primary-400 to-secondary-500 flex items-center justify-center mx-auto mb-4 shadow-lg">
              <span className="text-3xl font-bold text-white">
                {userData.name?.charAt(0).toUpperCase() || 'E'}
              </span>
            </div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white mb-1">{userData.name || 'Estudiante'}</h2>
            <div className="flex items-center justify-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-300 rounded-full text-sm font-semibold">
                <Shield className="w-3.5 h-3.5" />
                Nivel {stats.level}
              </span>
            </div>

            {/* Level progress */}
            <div className="w-full">
              <div className="flex justify-between text-xs text-gray-500 dark:text-gray-400 mb-1.5">
                <span>Nivel {stats.level}</span>
                <span>{getXPForNextLevel()} XP para Nv. {stats.level + 1}</span>
              </div>
              <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2">
                <div
                  className="bg-linear-to-r from-primary-500 to-secondary-400 h-2 rounded-full transition-all duration-500"
                  style={{ width: `${getLevelProgress()}%` }}
                />
              </div>
              <p className="text-xs text-gray-400 dark:text-gray-500 text-center mt-1.5">{stats.totalXP} XP totales</p>
            </div>
          </div>

          {/* Guardián Kairos */}
          <div className="card p-5! bg-linear-to-br from-indigo-50/80 to-purple-50/80 dark:from-indigo-950/40 dark:to-purple-950/40 border-indigo-200/60 dark:border-indigo-800/30">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-indigo-800 dark:text-indigo-300 text-base">Guardián Kairos</h3>
              {userData.guardian_type && (
                <button
                  onClick={() => setShowGuardianSelector(true)}
                  disabled={!!userData.guardian_type_changed_at}
                  title={userData.guardian_type_changed_at ? 'Solo puedes cambiar una vez' : 'Cambiar guardián'}
                  className="text-xs px-2 py-1 rounded-lg border border-indigo-300 dark:border-indigo-600 text-indigo-600 dark:text-indigo-400
                    hover:bg-indigo-100 dark:hover:bg-indigo-900/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Cambiar
                </button>
              )}
            </div>

            {userData.guardian_type ? (
              <div className="flex flex-col items-center gap-3">
                <KairosGuardian
                  guardianType={userData.guardian_type as GuardianType}
                  xp={stats.totalXP}
                  size={90}
                  showBadge
                  showXpBar
                  animated
                />
                <div className="text-center">
                  <p className="text-indigo-700 dark:text-indigo-300 font-semibold text-sm">
                    {GUARDIAN_META[userData.guardian_type as GuardianType].label}
                    <span className="ml-1 text-gray-500 dark:text-gray-400 font-normal">
                      {GUARDIAN_META[userData.guardian_type as GuardianType].emoji}
                    </span>
                  </p>
                  <p className="text-gray-500 dark:text-gray-400 text-xs">
                    {GUARDIAN_META[userData.guardian_type as GuardianType].element}
                  </p>
                </div>

                {/* Apodo */}
                <div className="w-full">
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1 font-medium">Apodo:</p>
                  {editingNickname ? (
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={guardianNickname}
                        onChange={(e) => setGuardianNickname(e.target.value)}
                        maxLength={32}
                        placeholder="Ponle un apodo..."
                        className="flex-1 text-xs px-2 py-1.5 border border-indigo-300 dark:border-indigo-600 rounded-lg
                          bg-white dark:bg-indigo-950/50 text-gray-900 dark:text-gray-100
                          focus:outline-none focus:border-indigo-500"
                      />
                      <button onClick={handleNicknameSave}
                        className="text-xs px-2 py-1 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">✓</button>
                      <button onClick={() => { setEditingNickname(false); setGuardianNickname(userData.guardian_nickname || ''); }}
                        className="text-xs px-2 py-1 bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 rounded-lg">✕</button>
                    </div>
                  ) : (
                    <button onClick={() => setEditingNickname(true)}
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline italic">
                      {userData.guardian_nickname || '+ Ponerle un apodo'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3 py-2">
                <div className="text-4xl">🌟</div>
                <p className="text-sm text-indigo-700 dark:text-indigo-300 text-center font-medium">¡Aún no tienes guardián!</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 text-center">
                  Elige un compañero que crezca contigo en tu viaje de aprendizaje.
                </p>
                <button
                  onClick={() => setShowGuardianSelector(true)}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-lg transition-colors"
                >
                  ✨ Elegir Guardián
                </button>
              </div>
            )}
          </div>

          {/* Info personal */}
          <div className="card p-6!">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-gray-900 dark:text-white">Información</h3>
              {!editing ? (
                <button onClick={() => setEditing(true)}
                  className="p-2 rounded-lg bg-primary-50 dark:bg-primary-900/20 hover:bg-primary-100 dark:hover:bg-primary-900/40 text-primary-600 dark:text-primary-400 transition-colors">
                  <Edit className="w-4 h-4" />
                </button>
              ) : (
                <div className="flex gap-1.5">
                  <button onClick={handleSave}
                    className="p-2 rounded-lg bg-primary-500 hover:bg-primary-600 text-white transition-colors">
                    <Save className="w-4 h-4" />
                  </button>
                  <button onClick={handleCancel}
                    className="p-2 rounded-lg bg-gray-200 dark:bg-gray-700 hover:bg-gray-300 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 transition-colors">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            <div className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                  <UserIcon className="w-3.5 h-3.5" />Nombre
                </label>
                {editing ? (
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="input-field py-2! text-sm!"
                  />
                ) : (
                  <p className="text-sm text-gray-800 dark:text-gray-200 font-medium">{userData.name || 'Sin nombre'}</p>
                )}
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                  <Mail className="w-3.5 h-3.5" />Email
                </label>
                <p className="text-sm text-gray-800 dark:text-gray-200">{userData.email}</p>
              </div>
              <div>
                <label className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1.5">
                  <Calendar className="w-3.5 h-3.5" />Miembro desde
                </label>
                <p className="text-sm text-gray-800 dark:text-gray-200">
                  {formatDate(new Date(userData.created_at.seconds * 1000))}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Right column ─────────────────────────────── */}
        <div className="lg:col-span-2 space-y-5">

          {/* Stats grid */}
          <div className="grid grid-cols-3 gap-4">
            {/* XP Total */}
            <div className="bg-linear-to-br from-primary-50 to-primary-100/80 dark:from-primary-900/30 dark:to-primary-800/20 border border-primary-200/60 dark:border-primary-800/30 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 bg-primary-500/10 dark:bg-primary-400/10 rounded-lg">
                  <Star className="w-5 h-5 text-primary-600 dark:text-primary-400" />
                </div>
                <span className="text-2xl font-extrabold text-primary-700 dark:text-primary-400">{stats.totalXP}</span>
              </div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">XP Total</p>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-0.5">Nivel {stats.level}</p>
            </div>
            {/* Misiones */}
            <div className="bg-linear-to-br from-green-50 to-emerald-100/80 dark:from-green-950/30 dark:to-emerald-900/20 border border-green-200/60 dark:border-green-800/30 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 bg-green-500/10 dark:bg-green-400/10 rounded-lg">
                  <Trophy className="w-5 h-5 text-green-600 dark:text-green-400" />
                </div>
                <span className="text-2xl font-extrabold text-green-700 dark:text-green-400">{stats.completedMissions}</span>
              </div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Misiones</p>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-0.5">Completadas</p>
            </div>
            {/* Ranking */}
            <div className="bg-linear-to-br from-purple-50 to-violet-100/80 dark:from-purple-950/30 dark:to-violet-900/20 border border-purple-200/60 dark:border-purple-800/30 rounded-xl p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="p-2 bg-purple-500/10 dark:bg-purple-400/10 rounded-lg">
                  <TrendingUp className="w-5 h-5 text-purple-600 dark:text-purple-400" />
                </div>
                <span className="text-2xl font-extrabold text-purple-700 dark:text-purple-400">#{stats.currentRank}</span>
              </div>
              <p className="text-xs font-semibold text-gray-500 dark:text-gray-400">Ranking</p>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300 mt-0.5">Posición global</p>
            </div>
          </div>

          {/* Insignias */}
          <div className="card p-6!">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="p-2 bg-secondary-100 dark:bg-secondary-900/30 rounded-xl">
                <Award className="w-5 h-5 text-secondary-600 dark:text-secondary-400" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Insignias</h2>
              <span className="ml-auto px-2.5 py-0.5 bg-secondary-100 dark:bg-secondary-900/30 text-secondary-700 dark:text-secondary-300 text-sm rounded-full font-medium">
                {stats.badges}
              </span>
            </div>
            <div className="text-center py-8">
              <Award className="w-14 h-14 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
              <p className="text-gray-500 dark:text-gray-400 font-medium">Sistema de insignias próximamente</p>
              <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">
                Completa misiones para desbloquear insignias especiales
              </p>
            </div>
          </div>

          {/* Historial de misiones */}
          <div className="card p-6!">
            <div className="flex items-center gap-2.5 mb-5">
              <div className="p-2 bg-primary-100 dark:bg-primary-900/30 rounded-xl">
                <Target className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              </div>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white">Historial de Misiones</h2>
            </div>

            {missionHistory.length === 0 ? (
              <div className="text-center py-10">
                <Target className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <p className="text-gray-500 dark:text-gray-400">No has completado ninguna misión todavía</p>
                <button
                  onClick={() => navigate('/estudiante/misiones')}
                  className="mt-4 btn-primary px-4! py-2! text-sm!"
                >
                  Explorar misiones
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {missionHistory.map((item, index) => (
                  <div
                    key={`${item.mission.id}-${index}`}
                    className="flex items-start justify-between gap-4 p-4 rounded-xl
                      bg-gray-50 dark:bg-white/5 border border-gray-200 dark:border-white/10
                      hover:border-primary-300 dark:hover:border-primary-700 transition-colors"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-900 dark:text-white text-sm truncate">
                        {item.mission.title}
                      </p>
                      <p className="text-gray-500 dark:text-gray-400 text-xs mt-0.5">
                        Completada el {formatDate(item.completedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <Zap className="w-4 h-4 text-amber-500" />
                      <span className="text-amber-600 dark:text-amber-400 font-bold text-sm">
                        +{item.xpEarned} XP
                      </span>
                    </div>
                  </div>
                ))}
                {missionHistory.length >= 10 && (
                  <p className="text-center text-gray-400 dark:text-gray-500 text-xs pt-2">
                    Mostrando las últimas 10 misiones completadas
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Guardian Selector Modal */}
      {showGuardianSelector && (
        <GuardianSelector
          currentGuardian={(userData.guardian_type as GuardianType) ?? null}
          alreadyChanged={!!userData.guardian_type_changed_at}
          onSelect={handleGuardianSelect}
          onClose={() => setShowGuardianSelector(false)}
        />
      )}
    </div>
  );
}
