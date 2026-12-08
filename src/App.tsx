import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './config/query-client';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import PrivateRoute from './components/PrivateRoute';
import { useAuth } from './hooks/useAuth';
const Layout = lazy(() => import('./components/Layout/Layout'));
const PublicLanding = lazy(() => import('./pages/PublicLanding'));
const Login = lazy(() => import('./pages/Login'));
const Register = lazy(() => import('./pages/Register'));
const CompleteProfile = lazy(() => import('./pages/CompleteProfile'));
const PendingApproval = lazy(() => import('./pages/PendingApproval'));
const Dashboard = lazy(() => import('./pages/Dashboard'));

// Admin Pages
const AdminDashboard = lazy(() => import('./pages/Admin/Dashboard'));
const WorldsList = lazy(() => import('./pages/Admin/WorldsList'));
const WorldForm = lazy(() => import('./pages/Admin/WorldForm'));
const DocentesList = lazy(() => import('./pages/Admin/DocentesList'));
const DocenteForm = lazy(() => import('./pages/Admin/DocenteForm'));
const DocentesPendientes = lazy(() => import('./pages/Admin/DocentesPendientes'));
const AdminCoursesList = lazy(() => import('./pages/Admin/CoursesList'));
const AdminCourseForm = lazy(() => import('./pages/Admin/CourseForm'));
const ValueCatalog = lazy(() => import('./pages/Admin/ValueCatalog'));
const EducationalEvaluationTable = lazy(() => import('./pages/Admin/EducationalEvaluationTable'));
const EntrepreneurshipThermometerSettings = lazy(() => import('./pages/Admin/EntrepreneurshipThermometerSettings'));
const AdminStudents = lazy(() => import('./pages/Admin/Students'));
const GamingPlugins = lazy(() => import('./pages/Admin/GamingPlugins'));
const AsertivaXPImport = lazy(() => import('./pages/Admin/AsertivaXPImport'));
const Invitations = lazy(() => import('./pages/Invitations'));
const InvitationAccept = lazy(() => import('./pages/InvitationAccept'));

// Docente Pages
const DocenteDashboard = lazy(() => import('./pages/Docente/Dashboard'));
const CursosList = lazy(() => import('./pages/Docente/CursosList'));
const CursoForm = lazy(() => import('./pages/Docente/CursoForm'));
const CursoDetail = lazy(() => import('./pages/Docente/CursoDetail'));
const CourseStudents = lazy(() => import('./pages/Docente/CourseStudents'));
const AllMissions = lazy(() => import('./pages/Docente/AllMissions'));
const MissionsList = lazy(() => import('./pages/Docente/MissionsList'));
const MissionForm = lazy(() => import('./pages/Docente/MissionForm'));
const MissionDetail = lazy(() => import('./pages/Docente/MissionDetail'));
const Monitoreo = lazy(() => import('./pages/Docente/Monitoreo'));
const TvPanel = lazy(() => import('./pages/Docente/TvPanel'));
const SyndicatesManagement = lazy(() => import('./pages/Docente/SyndicatesManagement'));
const RecompensasMisiones = lazy(() => import('./pages/Docente/RecompensasMisiones'));
const SessionManagement = lazy(() =>
  import('./pages/Docente/SessionManagement').then(module => ({
    default: module.SessionManagement
  }))
);
const ManualXPGrant = lazy(() =>
  import('./pages/Docente/ManualXPGrant').then(module => ({
    default: module.ManualXPGrant
  }))
);
const GamingCourse = lazy(() => import('./pages/Docente/GamingCourse'));
const JustificacionesPanel = lazy(() => import('./pages/Docente/JustificacionesPanel'));
const BitacoraPanel = lazy(() => import('./pages/Docente/BitacoraPanel'));

// Estudiante Pages
const EstudianteDashboard = lazy(() => import('./pages/Estudiante/Dashboard'));
const EstudianteProfile = lazy(() => import('./pages/Estudiante/Profile'));
const CursosDisponibles = lazy(() => import('./pages/Estudiante/CursosDisponibles'));
const EstudianteCursoDetail = lazy(() => import('./pages/Estudiante/CursoDetail'));
const StudentGamingCourse = lazy(() => import('./pages/Estudiante/GamingCourse'));
const EstudianteMisionesList = lazy(() => import('./pages/Estudiante/MisionesList'));
const EstudianteMisionDetail = lazy(() => import('./pages/Estudiante/MisionDetail'));
const EstudianteRankingGlobal = lazy(() => import('./pages/Estudiante/RankingGlobal'));
const EstudianteRankingCurso = lazy(() => import('./pages/Estudiante/RankingCurso'));
const SindicatosDisponibles = lazy(() => import('./pages/Estudiante/SindicatosDisponibles'));
const MiSindicato = lazy(() => import('./pages/Estudiante/MiSindicato'));
const Badges = lazy(() => import('./pages/Estudiante/Badges'));
const QRScanner = lazy(() =>
  import('./pages/Estudiante/QRScanner').then(module => ({
    default: module.QRScanner
  }))
);
const SoftSkillsDashboard = lazy(() =>
  import('./pages/Estudiante/SoftSkillsDashboard').then(module => ({
    default: module.SoftSkillsDashboard
  }))
);
const BitacoraPage = lazy(() => import('./pages/Estudiante/Bitacora'));
const MisJustificaciones = lazy(() => import('./pages/Estudiante/MisJustificaciones'));
const CourseModuleGate = lazy(() => import('./components/Courses/CourseModuleGate'));
import { NotificationProvider } from './contexts/NotificationContext';

function AdminOnlyRoute() {
  const { isAdmin } = useAuth();
  return isAdmin ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

function DocenteOnlyRoute() {
  const { isDocente } = useAuth();
  return isDocente ? <Outlet /> : <Navigate to="/dashboard" replace />;
}

function RootRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-soft">
        <div className="spinner w-12 h-12 border-4 border-primary-200 border-t-primary-600" />
      </div>
    );
  }

  if (user && location.pathname === '/') return <Navigate to="/dashboard" replace />;
  if (!user && location.pathname !== '/') return <Navigate to="/login" replace />;

  return <Outlet />;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
    <ThemeProvider>
    <Router>
      <AuthProvider>
        <NotificationProvider>
          <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-gradient-soft" role="status" aria-label="Cargando página">
              <div className="spinner w-12 h-12 border-4 border-primary-200 border-t-primary-600" />
            </div>
          }>
          <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/invitacion/:token" element={<InvitationAccept />} />
          <Route path="/complete-profile" element={
            <PrivateRoute requireProfile={false}>
              <CompleteProfile />
            </PrivateRoute>
          } />
          <Route path="/pending-approval" element={
            <PrivateRoute requireProfile={false}>
              <PendingApproval />
            </PrivateRoute>
          } />
          
          {/* Public landing and protected application */}
          <Route path="/" element={<RootRoute />}>
            <Route index element={<PublicLanding />} />
            <Route element={<PrivateRoute><DocenteOnlyRoute /></PrivateRoute>}>
              <Route path="docente/cursos/:courseId/panel-tv" element={<TvPanel />} />
            </Route>
            <Route element={<PrivateRoute><Layout /></PrivateRoute>}>
            {/* Dashboard genérico */}
            <Route path="dashboard" element={<Dashboard />} />
            
            {/* Admin Routes */}
            <Route path="admin" element={<AdminOnlyRoute />}>
              <Route path="dashboard" element={<AdminDashboard />} />
              <Route path="worlds" element={<WorldsList />} />
              <Route path="worlds/new" element={<WorldForm />} />
              <Route path="worlds/:id/edit" element={<WorldForm />} />
              <Route path="docentes" element={<DocentesList />} />
              <Route path="docentes/new" element={<DocenteForm />} />
              <Route path="docentes/:id/edit" element={<DocenteForm />} />
              <Route path="docentes-pendientes" element={<DocentesPendientes />} />
              <Route path="estudiantes" element={<AdminStudents />} />
              <Route path="invitaciones" element={<Invitations />} />
              <Route path="cursos" element={<AdminCoursesList />} />
              <Route path="cursos/:id/edit" element={<AdminCourseForm />} />
              <Route path="valores" element={<ValueCatalog />} />
              <Route path="evaluacion" element={<EducationalEvaluationTable />} />
              <Route path="termometro" element={<EntrepreneurshipThermometerSettings />} />
              <Route path="gaming/plugins" element={<GamingPlugins />} />
              <Route path="xp/asertiva" element={<AsertivaXPImport />} />
            </Route>

            {/* Docente Routes */}
            <Route path="docente" element={<DocenteOnlyRoute />}>
              <Route path="invitaciones" element={<Invitations />} />
              <Route path="dashboard" element={<DocenteDashboard />} />
              <Route path="cursos" element={<CursosList />} />
              <Route path="cursos/nuevo" element={<CursoForm />} />
              <Route path="cursos/:id" element={<CursoDetail />} />
              <Route path="cursos/:courseId/sesiones" element={
                <CourseModuleGate module="qrAttendance"><SessionManagement /></CourseModuleGate>
              } />
              <Route path="cursos/:courseId/soft-skills" element={
                <CourseModuleGate module="softSkills"><ManualXPGrant /></CourseModuleGate>
              } />
              <Route path="cursos/:courseId/gaming" element={
                <CourseModuleGate module="gaming"><GamingCourse /></CourseModuleGate>
              } />
              <Route path="cursos/:id/editar" element={<CursoForm />} />
              <Route path="cursos/:courseId/estudiantes" element={<CourseStudents />} />
              <Route path="misiones" element={<AllMissions />} />
              <Route path="cursos/:courseId/misiones" element={<MissionsList />} />
              <Route path="cursos/:courseId/misiones/nueva" element={<MissionForm />} />
              <Route path="cursos/:courseId/misiones/:id/editar" element={<MissionForm />} />
              <Route path="cursos/:id/monitoreo" element={<Monitoreo />} />
              <Route path="cursos/:id/recompensas-misiones" element={<RecompensasMisiones />} />
              <Route path="cursos/:id/syndicates" element={
                <CourseModuleGate module="teams"><SyndicatesManagement /></CourseModuleGate>
              } />
              <Route path="misiones/:id" element={<MissionDetail />} />
              <Route path="cursos/:courseId/justificaciones" element={
                <CourseModuleGate module="justifications"><JustificacionesPanel /></CourseModuleGate>
              } />
              <Route path="cursos/:courseId/bitacora" element={<BitacoraPanel />} />
            </Route>

            {/* Estudiante Routes */}
            <Route path="estudiante">
              <Route path="cursos/:courseId/soft-skills" element={
                <CourseModuleGate module="softSkills"><SoftSkillsDashboard /></CourseModuleGate>
              } />
              <Route path="qr-scanner" element={
                <CourseModuleGate module="qrAttendance"><QRScanner /></CourseModuleGate>
              } />
              <Route path="dashboard" element={<EstudianteDashboard />} />
              <Route path="perfil" element={<EstudianteProfile />} />
              <Route path="cursos" element={<CursosDisponibles />} />
              <Route path="cursos/:id" element={<EstudianteCursoDetail />} />
              <Route path="cursos/:courseId/gaming" element={
                <CourseModuleGate module="gaming"><StudentGamingCourse /></CourseModuleGate>
              } />
              <Route path="misiones" element={<EstudianteMisionesList />} />
              <Route path="misiones/:id" element={<EstudianteMisionDetail />} />
              <Route path="ranking" element={
                <CourseModuleGate module="rankings"><EstudianteRankingGlobal /></CourseModuleGate>
              } />
              <Route path="ranking/curso/:id" element={
                <CourseModuleGate module="rankings"><EstudianteRankingCurso /></CourseModuleGate>
              } />
              <Route path="sindicatos" element={
                <CourseModuleGate module="teams"><SindicatosDisponibles /></CourseModuleGate>
              } />
              <Route path="sindicato" element={
                <CourseModuleGate module="teams"><MiSindicato /></CourseModuleGate>
              } />
              <Route path="badges" element={<Badges />} />
              <Route path="bitacora" element={<BitacoraPage />} />
              <Route path="bitacora/:courseId" element={<BitacoraPage />} />
              <Route path="mis-justificaciones" element={
                <CourseModuleGate module="justifications"><MisJustificaciones /></CourseModuleGate>
              } />
            </Route>
            </Route>
          </Route>
          
          {/* Default Routes */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        </Suspense>
        </NotificationProvider>
      </AuthProvider>
    </Router>
    </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
