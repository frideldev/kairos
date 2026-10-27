import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import PrivateRoute from './components/PrivateRoute';
import Layout from './components/Layout/Layout';
import PublicLanding from './pages/PublicLanding';
import { useAuth } from './hooks/useAuth';
import Login from './pages/Login';
import Register from './pages/Register';
import CompleteProfile from './pages/CompleteProfile';
import PendingApproval from './pages/PendingApproval';
import Dashboard from './pages/Dashboard';

// Admin Pages
import AdminDashboard from './pages/Admin/Dashboard';
import WorldsList from './pages/Admin/WorldsList';
import WorldForm from './pages/Admin/WorldForm';
import DocentesList from './pages/Admin/DocentesList';
import DocenteForm from './pages/Admin/DocenteForm';
import DocentesPendientes from './pages/Admin/DocentesPendientes';
import AdminCoursesList from './pages/Admin/CoursesList';
import AdminCourseForm from './pages/Admin/CourseForm';
import AdminStudents from './pages/Admin/Students';
import Invitations from './pages/Invitations';
import InvitationAccept from './pages/InvitationAccept';

// Docente Pages
import DocenteDashboard from './pages/Docente/Dashboard';
import CursosList from './pages/Docente/CursosList';
import CursoForm from './pages/Docente/CursoForm';
import CursoDetail from './pages/Docente/CursoDetail';
import CourseStudents from './pages/Docente/CourseStudents';
import AllMissions from './pages/Docente/AllMissions';
import MissionsList from './pages/Docente/MissionsList';
import MissionForm from './pages/Docente/MissionForm';
import MissionDetail from './pages/Docente/MissionDetail';
import Monitoreo from './pages/Docente/Monitoreo';
import SyndicatesManagement from './pages/Docente/SyndicatesManagement';
import RecompensasMisiones from './pages/Docente/RecompensasMisiones';
import { SessionManagement } from './pages/Docente/SessionManagement';
import { ManualXPGrant } from './pages/Docente/ManualXPGrant';

// Estudiante Pages
import EstudianteDashboard from './pages/Estudiante/Dashboard';
import EstudianteProfile from './pages/Estudiante/Profile';
import CursosDisponibles from './pages/Estudiante/CursosDisponibles';
import EstudianteCursoDetail from './pages/Estudiante/CursoDetail';
import EstudianteMisionesList from './pages/Estudiante/MisionesList';
import EstudianteMisionDetail from './pages/Estudiante/MisionDetail';
import EstudianteRankingGlobal from './pages/Estudiante/RankingGlobal';
import EstudianteRankingCurso from './pages/Estudiante/RankingCurso';
import SindicatosDisponibles from './pages/Estudiante/SindicatosDisponibles';
import MiSindicato from './pages/Estudiante/MiSindicato';
import Badges from './pages/Estudiante/Badges';
import { QRScanner } from './pages/Estudiante/QRScanner';
import { SoftSkillsDashboard } from './pages/Estudiante/SoftSkillsDashboard';
import BitacoraPage from './pages/Estudiante/Bitacora';
import MisJustificaciones from './pages/Estudiante/MisJustificaciones';
import JustificacionesPanel from './pages/Docente/JustificacionesPanel';
import BitacoraPanel from './pages/Docente/BitacoraPanel';
import CourseModuleGate from './components/Courses/CourseModuleGate';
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
    <ThemeProvider>
    <Router>
      <AuthProvider>
        <NotificationProvider>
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
        </NotificationProvider>
      </AuthProvider>
    </Router>
    </ThemeProvider>
  );
}

export default App;
