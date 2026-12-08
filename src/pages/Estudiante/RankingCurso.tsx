import { useEffect, useState, useContext } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { where } from 'firebase/firestore';
import { 
  Trophy, 
  BookOpen,
  ArrowLeft,
  Target,
  Users,
  Star,
  CheckCircle,
  TrendingUp
} from 'lucide-react';
import { AuthContext } from '../../contexts/AuthContext';
import { userService } from '../../services/user.service';
import { courseService } from '../../services/course.service';
import { enrollmentService } from '../../services/enrollment.service';
import { missionService } from '../../services/mission.service';
import { progressService } from '../../services/progress.service';
import { fetchWithQueryCache, QUERY_STALE_TIME } from '../../hooks/queries/useQueryData';
import LeaderboardTable from '../../components/LeaderboardTable';
import TeamLeaderboard from '../../components/TeamLeaderboard';
import type { User } from '../../types/user.types';
import type { Course } from '../../types/course.types';
import { isCourseModuleEnabled } from '../../constants/courseModules';
import { getCourseXPByUser } from '../../services/course-xp.service';

interface LeaderboardEntry {
  user: User;
  rank: number;
  xp: number;
  level: number;
  isCurrentUser: boolean;
  completedMissions: number;
}

interface CourseStats {
  totalStudents: number;
  totalMissions: number;
  averageXP: number;
  averageCompletion: number;
  myRank: number;
  myXP: number;
  myCompletedMissions: number;
}

export default function EstudianteRankingCurso() {
  const { id } = useParams<{ id: string }>();
  const authContext = useContext(AuthContext);
  if (!authContext) throw new Error('AuthContext required');
  const { user: currentUser, userProfile } = authContext;
  
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<Course | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [stats, setStats] = useState<CourseStats>({
    totalStudents: 0,
    totalMissions: 0,
    averageXP: 0,
    averageCompletion: 0,
    myRank: 0,
    myXP: 0,
    myCompletedMissions: 0
  });

  useEffect(() => {
    if (currentUser && userProfile) {
      loadCourses();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, userProfile]);

  useEffect(() => {
    if (id && courses.length > 0) {
      loadCourseRanking(id);
    } else if (!id && courses.length > 0) {
      // Load first course by default
      loadCourseRanking(courses[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, courses]);

  const loadCourses = async () => {
    if (!userProfile || !currentUser) return;

    try {
      const enrolledCourses = await courseService.getEnrolledByUserId(currentUser.uid);
      setCourses(enrolledCourses);
    } catch (error) {
      console.error('Error loading courses:', error);
    }
  };

  const loadCourseRanking = async (courseId: string) => {
    if (!currentUser || !userProfile) return;

    try {
      setLoading(true);

      // Load course — caché 5 min
      const courseData = await fetchWithQueryCache(['courses', courseId], QUERY_STALE_TIME.CONTENT, () => courseService.getById(courseId));
      if (!courseData) {
        navigate('/estudiante/ranking');
        return;
      }
      setCourse(courseData);

      // Load course missions (excluir secretas)
      const allMissions = await missionService.getByCourseId(courseId);
      const missions = allMissions.filter(m => !m.is_secret);
      console.log('🔒 RankingCurso: Misiones secretas filtradas. Total visible:', missions.length, 'de', allMissions.length);
      
      // Load only enrolled students for this course
      const enrollments = await enrollmentService.getCourseEnrollments(courseId);
      const enrolledUserIds = enrollments.map(e => e.user_id);
      
      console.log('=== RANKING CURSO DEBUG ===');
      console.log('Course ID:', courseId);
      console.log('Total enrollments:', enrollments.length);
      console.log('Enrolled user IDs:', enrolledUserIds);
      
      // ✅ SPRINT 1+3: getByRole + caché 90 s
      const rankWorldId = userProfile.world_id || '';
      const allStudentsInWorld = await fetchWithQueryCache(['users', 'role', 'estudiante', rankWorldId], QUERY_STALE_TIME.RANKING, () => userService.getByRole(rankWorldId, 'estudiante'));
      const students = allStudentsInWorld.filter(u => enrolledUserIds.includes(u.id));
      
      console.log('Total students in world:', allStudentsInWorld.length);
      console.log('Enrolled students only:', students.length);
      console.log('Enrolled student names:', students.map(s => s.name));

      // Load all progress for this course's missions
      // ⚠️ LIMITACIÓN: Solo podemos leer nuestro propio progreso por seguridad
      // El ranking no puede mostrar misiones completadas de otros estudiantes
      const myProgress = await progressService.getAll([
        where('user_id', '==', currentUser.uid)
      ]);
      const courseMissionIds = new Set(missions.map(m => m.id));
      
      // Filter progress to only include this course's missions
      const courseProgress = myProgress.filter(p => 
        courseMissionIds.has(p.mission_id)
      );
      
      console.log('Course mission IDs:', Array.from(courseMissionIds));
      console.log('My course progress:', courseProgress.length);

      const courseXPByUser = await getCourseXPByUser(
        courseId,
        missions.map(mission => mission.id)
      );

      // Calculate XP and completed missions per student
      // ⚠️ LIMITACIÓN: Solo podemos ver nuestro propio progreso por seguridad
      // Para otros estudiantes, usamos su xp_total global
      const studentStats = students.map(student => {
        const isMe = student.id === currentUser.uid;
        
        // Solo podemos calcular nuestras propias misiones completadas
        const completedMissions = isMe ? new Set(
          courseProgress.filter(p => 
            p.completed_at && 
            (p.approval_status === 'approved' || p.approval_status === null)
          ).map(p => p.mission_id)
        ).size : 0; // No podemos saber las de otros estudiantes
        
        const xp = courseXPByUser.get(student.id) ?? 0;

        return {
          student,
          xp,
          completedMissions
        };
      });

      // Sort by XP
      const sortedStats = studentStats.sort((a, b) => b.xp - a.xp);

      // Create leaderboard entries
      const leaderboardEntries: LeaderboardEntry[] = sortedStats.map((stat, index) => ({
        user: stat.student,
        rank: index + 1,
        xp: stat.xp,
        level: Math.floor(stat.xp / 1000) + 1,
        isCurrentUser: stat.student.id === currentUser.uid,
        completedMissions: stat.completedMissions
      }));
      
      console.log('Final leaderboard entries:', leaderboardEntries.length);
      console.log('Students in ranking:', leaderboardEntries.map(e => ({ 
        name: e.user.name, 
        xp: e.xp, 
        completed: e.completedMissions 
      })));
      console.log('=== END DEBUG ===');

      setEntries(leaderboardEntries);

      // Calculate stats
      const currentUserEntry = leaderboardEntries.find(e => e.isCurrentUser);
      const totalXP = leaderboardEntries.reduce((sum, e) => sum + e.xp, 0);
      const totalCompletedMissions = leaderboardEntries.reduce((sum, e) => sum + e.completedMissions, 0);
      
      setStats({
        totalStudents: students.length,
        totalMissions: missions.length,
        averageXP: students.length > 0 ? Math.floor(totalXP / students.length) : 0,
        averageCompletion: students.length > 0 && missions.length > 0
          ? Math.floor((totalCompletedMissions / (students.length * missions.length)) * 100)
          : 0,
        myRank: currentUserEntry?.rank || 0,
        myXP: currentUserEntry?.xp || 0,
        myCompletedMissions: currentUserEntry?.completedMissions || 0
      });

    } catch (error) {
      console.error('Error loading course ranking:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCourseChange = (courseId: string) => {
    navigate(`/estudiante/ranking/curso/${courseId}`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={() => navigate('/estudiante/ranking')}
          className="p-2 bg-gray-700 hover:bg-gray-600 text-white rounded-lg transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Trophy className="w-8 h-8 text-yellow-600" />
            Ranking por Curso
          </h1>
          <p className="text-gray-600 mt-1">
            Compite con estudiantes del mismo curso
          </p>
        </div>
      </div>

      {/* Course Selector */}
      <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
        <div className="flex items-center gap-3 mb-4">
          <BookOpen className="w-5 h-5 text-primary-600" />
          <h2 className="text-xl font-semibold text-gray-900">Seleccionar Curso</h2>
        </div>
        
        {courses.length === 0 ? (
          <p className="text-gray-600">No hay cursos disponibles</p>
        ) : (
          <select
            value={course?.id || ''}
            onChange={(e) => handleCourseChange(e.target.value)}
            className="w-full px-4 py-3 bg-white border border-gray-300 rounded-lg text-gray-900 focus:outline-none focus:border-primary-500"
          >
            {courses.map(c => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        )}
      </div>

      {course && (
        <>
          {/* Course Stats */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <Trophy className="w-6 h-6 text-secondary-600" />
                <span className="text-3xl font-bold text-secondary-600">#{stats.myRank}</span>
              </div>
              <h3 className="text-gray-900 font-semibold">Mi Posición</h3>
              <p className="text-gray-600 text-sm mt-1">en este curso</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <Star className="w-6 h-6 text-yellow-600" />
                <span className="text-3xl font-bold text-yellow-600">{stats.myXP}</span>
              </div>
              <h3 className="text-gray-900 font-semibold">XP del Curso</h3>
              <p className="text-gray-600 text-sm mt-1">Total ganado</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <CheckCircle className="w-6 h-6 text-primary-600" />
                <span className="text-3xl font-bold text-primary-600">
                  {stats.myCompletedMissions}/{stats.totalMissions}
                </span>
              </div>
              <h3 className="text-gray-900 font-semibold">Misiones</h3>
              <p className="text-gray-600 text-sm mt-1">Completadas</p>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <Users className="w-6 h-6 text-secondary-600" />
                <span className="text-3xl font-bold text-secondary-600">{stats.totalStudents}</span>
              </div>
              <h3 className="text-gray-900 font-semibold">Estudiantes</h3>
              <p className="text-gray-600 text-sm mt-1">En el curso</p>
            </div>
          </div>

          {/* Course Info Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Target className="w-5 h-5 text-primary-600" />
                  <h3 className="text-gray-900 font-semibold">Misiones Totales</h3>
                </div>
                <p className="text-3xl font-bold text-primary-600">{stats.totalMissions}</p>
              </div>
              
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <TrendingUp className="w-5 h-5 text-secondary-600" />
                  <h3 className="text-gray-900 font-semibold">XP Promedio</h3>
                </div>
                <p className="text-3xl font-bold text-secondary-600">{stats.averageXP}</p>
              </div>
              
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle className="w-5 h-5 text-primary-600" />
                  <h3 className="text-gray-900 font-semibold">Completitud Promedio</h3>
                </div>
                <p className="text-3xl font-bold text-primary-600">{stats.averageCompletion}%</p>
              </div>
            </div>
          </div>

          {/* Leaderboard */}
          <LeaderboardTable
            entries={entries}
            loading={loading}
            compact
            title={`Ranking de ${course.name}`}
            emptyMessage="No hay estudiantes en este curso"
          />
          {userProfile?.world_id && currentUser?.uid && (
            <TeamLeaderboard
              courseId={course.id}
              worldId={userProfile.world_id}
              currentUserId={currentUser.uid}
              enabled={isCourseModuleEnabled(course.modules, 'teams')}
            />
          )}
        </>
      )}
    </div>
  );
}
