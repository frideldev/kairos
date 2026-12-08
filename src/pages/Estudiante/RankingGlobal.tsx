import { useEffect, useState, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { 
  Trophy, 
  Users, 
  Star,
  Medal,
  Award,
  Crown,
  Target,
  Zap,
  BookOpen
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { userService } from '../../services/user.service';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { progressService } from '../../services/progress.service';
import { missionService } from '../../services/mission.service';
import { fetchWithQueryCache, QUERY_STALE_TIME } from '../../hooks/queries/useQueryData';
import LeaderboardTable from '../../components/LeaderboardTable';
import TeamLeaderboard from '../../components/TeamLeaderboard';
import type { User } from '../../types/user.types';
import type { Course } from '../../types/course.types';
import { isCourseModuleEnabled } from '../../constants/courseModules';

interface LeaderboardEntry {
  user: User;
  rank: number;
  xp: number;
  level: number;
  isCurrentUser: boolean;
  completedMissions: number;
}

interface RankingStats {
  totalStudents: number;
  averageXP: number;
  topXP: number;
  myRank: number;
  myXP: number;
  myLevel: number;
  totalMissions: number;
}

export default function EstudianteRankingGlobal() {
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser, userProfile } = authContext;
  
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [enrolledCourses, setEnrolledCourses] = useState<Course[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>('');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [stats, setStats] = useState<RankingStats>({
    totalStudents: 0,
    averageXP: 0,
    topXP: 0,
    myRank: 0,
    myXP: 0,
    myLevel: 1,
    totalMissions: 0
  });

  useEffect(() => {
    if (currentUser && userProfile) {
      loadEnrolledCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, userProfile]);

  useEffect(() => {
    if (selectedCourseId) {
      loadRanking();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCourseId]);

  const loadEnrolledCourses = async () => {
    if (!currentUser || !userProfile) return;

    try {
      setLoading(true);
      const courses = await courseService.getEnrolledByUserId(currentUser.uid);
      setEnrolledCourses(courses);
      
      // Auto-select first course
      if (courses.length > 0) {
        setSelectedCourseId(courses[0].id);
      } else {
        setLoading(false);
      }
    } catch (error) {
      console.error('Error loading courses:', error);
      setLoading(false);
    }
  };

  const loadRanking = async () => {
    if (!currentUser || !userProfile || !selectedCourseId) return;

    try {
      setLoading(true);

      console.log('=== RANKING POR CURSO DEBUG ===');
      console.log('Curso seleccionado:', selectedCourseId);
      
      // Get enrolled students in this course
      const courseEnrollments = await enrollmentService.getCourseEnrollments(selectedCourseId);
      const enrolledUserIds = courseEnrollments.map(e => e.user_id);
      
      console.log('Estudiantes inscritos en curso:', enrolledUserIds.length);
      
      // Load student data — caché 90 s (ranking puede tener XP ligeramente desfasado, aceptable)
      const allStudents = await fetchWithQueryCache(['users', 'world', userProfile.world_id], QUERY_STALE_TIME.RANKING, () => userService.getByWorldId(userProfile.world_id || ''));
      const students = allStudents.filter(u => 
        u.role === 'estudiante' && enrolledUserIds.includes(u.id)
      );
      
      console.log('Estudiantes cargados:', students.length);

      // Load missions of this course
      const missions = await missionService.getByCourseId(selectedCourseId);
      console.log('Misiones del curso:', missions.length);

      // Load my progress to calculate completed missions
      const myProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid)
      ]);
      const courseMissionIds = new Set(missions.map(m => m.id));
      
      // Calculate stats per student
      const studentStats = students.map(student => {
        const isMe = student.id === currentUser.uid;
        
        // Solo podemos calcular nuestras propias misiones completadas
        const completedMissions = isMe ? new Set(
          myProgress.filter(p => 
            courseMissionIds.has(p.mission_id) &&
            p.completed_at && 
            (p.approval_status === 'approved' || p.approval_status === null)
          ).map(p => p.mission_id)
        ).size : 0;
        
        // Usar XP total del perfil (público)
        const xp = student.xp_total || 0;

        return {
          student,
          xp,
          completedMissions
        };
      });

      // Sort by XP
      const sortedStudents = studentStats.sort((a, b) => b.xp - a.xp);

      // Create leaderboard entries
      const leaderboardEntries: LeaderboardEntry[] = sortedStudents.map((item, index) => ({
        user: item.student,
        rank: index + 1,
        xp: item.xp,
        level: Math.floor(item.xp / 1000) + 1,
        isCurrentUser: item.student.id === currentUser.uid,
        completedMissions: item.completedMissions
      }));

      console.log('Final ranking entries:', leaderboardEntries.length);
      console.log('Students in global ranking:', leaderboardEntries.map(e => ({
        name: e.user.name,
        xp: e.xp
      })));
      console.log('=== END DEBUG ===');

      setEntries(leaderboardEntries);

      // Calculate stats
      const currentUserEntry = leaderboardEntries.find(e => e.isCurrentUser);
      const totalXP = leaderboardEntries.reduce((sum, e) => sum + e.xp, 0);
      
      setStats({
        totalStudents: students.length,
        averageXP: students.length > 0 ? Math.floor(totalXP / students.length) : 0,
        topXP: leaderboardEntries[0]?.xp || 0,
        myRank: currentUserEntry?.rank || 0,
        myXP: currentUserEntry?.xp || 0,
        myLevel: currentUserEntry?.level || 1,
        totalMissions: missions.length
      });

    } catch (error) {
      console.error('Error loading ranking:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTop3Students = (): LeaderboardEntry[] => {
    return entries.slice(0, 3);
  };

  const getRankDifference = (): { target: number; difference: number } | null => {
    if (stats.myRank <= 1) return null;
    
    const targetRank = stats.myRank - 1;
    const targetEntry = entries.find(e => e.rank === targetRank);
    
    if (!targetEntry) return null;
    
    return {
      target: targetRank,
      difference: targetEntry.xp - stats.myXP
    };
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex justify-between items-start">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white flex items-center gap-3">
            <Trophy className="w-8 h-8 text-yellow-600" />
            Rankings por Curso
          </h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">
            Compite con los estudiantes de cada curso
          </p>
        </div>
        <button
          onClick={() => navigate('/estudiante/dashboard')}
          className="px-4 py-2 bg-gray-600 hover:bg-gray-700 text-white rounded-lg transition-colors"
        >
          Volver al Dashboard
        </button>
      </div>

      {/* Course Selector */}
      {enrolledCourses.length > 0 && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-primary-600" />
            Selecciona un curso para ver su ranking
          </label>
          <select
            value={selectedCourseId}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="w-full md:w-96 px-4 py-3 bg-gray-50 dark:bg-white/10 border border-gray-200 dark:border-white/10 rounded-lg text-gray-900 dark:text-white text-lg font-medium focus:outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-200 transition-all"
          >
            {enrolledCourses.map(course => (
              <option key={course.id} value={course.id}>
                {course.name}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* No courses message */}
      {enrolledCourses.length === 0 && !loading && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800/30 rounded-xl p-8 text-center">
          <BookOpen className="w-16 h-16 text-yellow-600 mx-auto mb-4" />
          <h3 className="text-xl font-semibold text-gray-900 dark:text-white mb-2">
            No estás inscrito en ningún curso
          </h3>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            Inscríbete en un curso para ver su ranking
          </p>
          <button
            onClick={() => navigate('/estudiante/cursos')}
            className="px-6 py-3 bg-primary-600 hover:bg-primary-700 text-white rounded-lg transition-colors"
          >
            Ver Cursos Disponibles
          </button>
        </div>
      )}

      {/* My Stats */}
      {!loading && enrolledCourses.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <Medal className="w-6 h-6 text-secondary-600" />
              <span className="text-3xl font-bold text-secondary-600">#{stats.myRank}</span>
            </div>
            <h3 className="text-gray-900 dark:text-white font-semibold">Mi Posición</h3>
            <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">de {stats.totalStudents}</p>
          </div>

          <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
            <div className="flex items-center justify-between mb-2">
              <Star className="w-6 h-6 text-yellow-600" />
              <span className="text-3xl font-bold text-yellow-600">{stats.myXP}</span>
            </div>
            <h3 className="text-gray-900 dark:text-white font-semibold">Mi XP</h3>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">Nivel {stats.myLevel}</p>
        </div>

        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Users className="w-6 h-6 text-primary-600" />
            <span className="text-3xl font-bold text-primary-600">{stats.totalStudents}</span>
          </div>
          <h3 className="text-gray-900 dark:text-white font-semibold">Estudiantes</h3>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">En este curso</p>
        </div>

        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <Target className="w-6 h-6 text-secondary-600" />
            <span className="text-3xl font-bold text-secondary-600">{stats.totalMissions}</span>
          </div>
          <h3 className="text-gray-900 dark:text-white font-semibold">Misiones</h3>
          <p className="text-gray-600 dark:text-gray-400 text-sm mt-1">En el curso</p>
        </div>
        </div>
      )}

      {/* Podium - Top 3 */}
      {!loading && getTop3Students().length > 0 && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-8 shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <Crown className="w-6 h-6 text-yellow-600" />
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white">Top 3 Estudiantes</h2>
          </div>

          <div className="flex items-end justify-center gap-6">
            {/* Second Place */}
            {getTop3Students()[1] && (
              <div className="flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-linear-to-br from-gray-200 to-gray-300 dark:from-gray-700 dark:to-gray-600 flex items-center justify-center text-3xl font-bold text-gray-900 dark:text-white mb-3 border-4 border-gray-300 dark:border-gray-600">
                  {getTop3Students()[1].user.name.charAt(0).toUpperCase()}
                </div>
                <Medal className="w-8 h-8 text-gray-500 mb-2" />
                <span className="text-2xl font-bold text-gray-900 dark:text-white mb-1">#2</span>
                <p className="text-gray-900 dark:text-white font-medium text-center mb-2">
                  {getTop3Students()[1].user.name}
                </p>
                <div className="flex items-center gap-1 text-yellow-600">
                  <Star className="w-4 h-4" />
                  <span className="font-bold">{getTop3Students()[1].xp.toLocaleString()}</span>
                </div>
                <span className="text-secondary-600 text-sm">Nivel {getTop3Students()[1].level}</span>
                <div className="mt-3 px-4 py-2 bg-gray-100 dark:bg-white/10 rounded-lg">
                  <span className="text-gray-600 dark:text-gray-300 text-sm">2º Lugar</span>
                </div>
              </div>
            )}

            {/* First Place */}
            {getTop3Students()[0] && (
              <div className="flex flex-col items-center -mt-6">
                <Crown className="w-12 h-12 text-yellow-600 mb-2 animate-bounce" />
                <div className="w-32 h-32 rounded-full bg-linear-to-br from-yellow-400 to-yellow-500 flex items-center justify-center text-4xl font-bold text-white mb-3 border-4 border-yellow-400 shadow-lg shadow-yellow-400/50">
                  {getTop3Students()[0].user.name.charAt(0).toUpperCase()}
                </div>
                <Trophy className="w-10 h-10 text-yellow-600 mb-2" />
                <span className="text-3xl font-bold text-yellow-600 mb-1">#1</span>
                <p className="text-gray-900 dark:text-white font-bold text-lg text-center mb-2">
                  {getTop3Students()[0].user.name}
                </p>
                <div className="flex items-center gap-1 text-yellow-600">
                  <Zap className="w-5 h-5" />
                  <span className="font-bold text-lg">{getTop3Students()[0].xp.toLocaleString()}</span>
                </div>
                <span className="text-secondary-600 font-medium">Nivel {getTop3Students()[0].level}</span>
                <div className="mt-4 px-6 py-3 bg-linear-to-r from-yellow-500 to-orange-500 rounded-lg">
                  <span className="text-white font-bold">🏆 Campeón</span>
                </div>
              </div>
            )}

            {/* Third Place */}
            {getTop3Students()[2] && (
              <div className="flex flex-col items-center">
                <div className="w-24 h-24 rounded-full bg-linear-to-br from-orange-200 to-orange-300 flex items-center justify-center text-3xl font-bold text-white mb-3 border-4 border-orange-300">
                  {getTop3Students()[2].user.name.charAt(0).toUpperCase()}
                </div>
                <Award className="w-8 h-8 text-orange-500 mb-2" />
                <span className="text-2xl font-bold text-gray-900 dark:text-white mb-1">#3</span>
                <p className="text-gray-900 dark:text-white font-medium text-center mb-2">
                  {getTop3Students()[2].user.name}
                </p>
                <div className="flex items-center gap-1 text-yellow-600">
                  <Star className="w-4 h-4" />
                  <span className="font-bold">{getTop3Students()[2].xp.toLocaleString()}</span>
                </div>
                <span className="text-secondary-600 text-sm">Nivel {getTop3Students()[2].level}</span>
                <div className="mt-3 px-4 py-2 bg-gray-100 dark:bg-white/10 rounded-lg">
                  <span className="text-gray-600 dark:text-gray-300 text-sm">3º Lugar</span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Progress to Next Rank */}
      {getRankDifference() && (
        <div className="bg-white dark:bg-white/5 border border-gray-200 dark:border-white/10 rounded-xl p-6 shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <Target className="w-5 h-5 text-secondary-600" />
            <h3 className="text-lg font-semibold text-gray-900 dark:text-white">Progreso al Siguiente Rango</h3>
          </div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-gray-700 dark:text-gray-300">
              Necesitas <span className="text-secondary-600 font-bold">{getRankDifference()!.difference.toLocaleString()} XP</span> para alcanzar la posición{' '}
              <span className="text-yellow-600 font-bold">#{getRankDifference()!.target}</span>
            </p>
          </div>
          <div className="w-full bg-gray-200 dark:bg-white/10 rounded-full h-3">
            <div
              className="bg-linear-to-r from-secondary-500 to-primary-500 h-3 rounded-full transition-all"
              style={{
                width: `${Math.min(
                  100,
                  (stats.myXP / (stats.myXP + getRankDifference()!.difference)) * 100
                )}%`
              }}
            ></div>
          </div>
        </div>
      )}

      {/* Leaderboard */}
      <LeaderboardTable
        entries={entries}
        loading={loading}
        compact
        title="Ranking"
        emptyMessage="No hay estudiantes en el ranking"
      />
      {selectedCourseId && userProfile?.world_id && currentUser?.uid && (
        <TeamLeaderboard
          courseId={selectedCourseId}
          worldId={userProfile.world_id}
          currentUserId={currentUser.uid}
          enabled={isCourseModuleEnabled(
            enrolledCourses.find(course => course.id === selectedCourseId)?.modules,
            'teams'
          )}
        />
      )}
    </div>
  );
}
