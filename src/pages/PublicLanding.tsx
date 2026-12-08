import { ArrowDown, ArrowRight, BookHeart, BookOpen, CheckCircle2, ClipboardCheck, GraduationCap, PawPrint, QrCode, ShieldCheck, Sparkles, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import './PublicLanding.css';

const features = [
  {
    icon: BookOpen,
    title: 'Cursos y misiones',
    description: 'Organiza cursos, actividades y tareas en un espacio pensado para acompañar el aprendizaje.',
  },
  {
    icon: ClipboardCheck,
    title: 'Seguimiento del progreso',
    description: 'Consulta entregas, avances y reconocimientos para dar seguimiento al recorrido de cada estudiante.',
  },
  {
    icon: QrCode,
    title: 'Asistencia con QR',
    description: 'Facilita el registro de asistencia en clase con herramientas de lectura de códigos QR.',
  },
  {
    icon: Sparkles,
    title: 'Aprendizaje gamificado',
    description: 'Integra XP, insignias y habilidades socioemocionales en la experiencia educativa.',
  },
  {
    icon: PawPrint,
    title: 'Mascota virtual',
    description: 'Elige un guardián que te acompaña y evoluciona mientras avanzas en tu aprendizaje.',
  },
  {
    icon: ShieldCheck,
    title: 'Escudo de racha',
    description: 'Protege tu racha de misiones y mantén el impulso de tus hábitos de aprendizaje.',
  },
  {
    icon: BookHeart,
    title: 'Bitácora de valores',
    description: 'Completa misiones diarias para reflexionar, practicar valores y reconocer tu crecimiento.',
  },
];

const roles = [
  {
    icon: ShieldCheck,
    title: 'Administración',
    description: 'Gestiona mundos, cursos y docentes desde una vista central.',
  },
  {
    icon: GraduationCap,
    title: 'Docentes',
    description: 'Organiza cursos, crea misiones y acompaña el progreso del grupo.',
  },
  {
    icon: UsersRound,
    title: 'Estudiantes',
    description: 'Encuentra tus cursos, actividades y avances en un solo lugar.',
  },
];

function PublicLanding() {
  return (
    <main className="landing">
      <a className="landing-skip-link" href="#contenido">Saltar al contenido</a>

      <header className="landing-header">
        <Link className="landing-brand" to="/" aria-label="Kairos, inicio">
          <img src="/isotipo.png" alt="" />
          <span className="landing-brand-copy">
            <strong>Kairos</strong>
            <small>by Merakisys</small>
          </span>
        </Link>

        <nav className="landing-nav" aria-label="Navegación principal">
          <a href="#funciones">Funciones</a>
          <a href="#comunidad">Para quién</a>
        </nav>

        <div className="landing-header-actions">
          <Link className="landing-login-link" to="/login">Iniciar sesión</Link>
          <Link className="landing-button landing-button-small" to="/register">
            Crear cuenta <ArrowRight aria-hidden="true" size={16} />
          </Link>
        </div>
      </header>

      <div id="contenido" tabIndex={-1}>
        <section className="landing-hero">
          <div className="landing-hero-copy">
            <span className="landing-eyebrow"><Sparkles aria-hidden="true" size={15} /> Kairos by Merakisys · Aprender también puede ser una aventura</span>
            <h1>El progreso se construye <span>misión a misión.</span></h1>
            <p className="landing-hero-description">
              Kairos reúne herramientas para organizar cursos, acompañar actividades y reconocer el crecimiento de cada estudiante.
            </p>
            <div className="landing-hero-actions">
              <Link className="landing-button" to="/register">
                Comenzar <ArrowRight aria-hidden="true" size={18} />
              </Link>
              <a className="landing-text-link" href="#funciones">
                Conocer Kairos <ArrowDown aria-hidden="true" size={16} />
              </a>
            </div>
            <p className="landing-hero-note">¿Ya tienes una cuenta? <Link to="/login">Inicia sesión</Link></p>
          </div>

          <div className="landing-hero-art" aria-label="Vista ilustrativa del seguimiento de un curso">
            <div className="landing-orbit landing-orbit-one" />
            <div className="landing-orbit landing-orbit-two" />
            <div className="landing-dashboard">
              <div className="landing-dashboard-top">
                <div>
                  <span className="landing-dashboard-kicker">MI ESPACIO</span>
                  <h2>Tu aventura de aprendizaje</h2>
                </div>
                <span className="landing-dashboard-avatar" aria-hidden="true">K</span>
              </div>
              <div className="landing-progress-card">
                <div className="landing-progress-title">
                  <span className="landing-progress-icon"><BookOpen aria-hidden="true" size={18} /></span>
                  <span><strong>Explora y aprende</strong><small>Un paso a la vez</small></span>
                  <span className="landing-progress-check"><CheckCircle2 aria-hidden="true" size={19} /></span>
                </div>
                <div className="landing-progress-track"><span /></div>
                <div className="landing-progress-caption"><span>Tu progreso</span><strong>En marcha</strong></div>
              </div>
              <div className="landing-dashboard-bottom">
                <div className="landing-mini-stat">
                  <span className="landing-mini-icon landing-mini-icon-green"><ClipboardCheck aria-hidden="true" size={17} /></span>
                  <span><strong>Misiones</strong><small>Aprendizaje activo</small></span>
                </div>
                <div className="landing-mini-stat">
                  <span className="landing-mini-icon landing-mini-icon-blue"><Sparkles aria-hidden="true" size={17} /></span>
                  <span><strong>Logros</strong><small>Reconoce tu avance</small></span>
                </div>
              </div>
            </div>
            <span className="landing-art-spark landing-art-spark-one" aria-hidden="true">✳</span>
            <span className="landing-art-spark landing-art-spark-two" aria-hidden="true">✦</span>
          </div>
        </section>

        <section className="landing-trust-strip" aria-label="Principios de Kairos">
          <span><CheckCircle2 aria-hidden="true" size={17} /> Cursos organizados</span>
          <span><CheckCircle2 aria-hidden="true" size={17} /> Progreso visible</span>
          <span><CheckCircle2 aria-hidden="true" size={17} /> Aprendizaje con propósito</span>
        </section>

        <section className="landing-section" id="funciones">
          <div className="landing-section-heading">
            <span className="landing-section-label">Una experiencia conectada</span>
            <h2>Todo el recorrido, con más sentido</h2>
            <p>Herramientas para enseñar, aprender y dar seguimiento desde un mismo lugar.</p>
          </div>
          <div className="landing-feature-grid">
            {features.map(({ icon: Icon, title, description }) => (
              <article className="landing-feature-card" key={title}>
                <span className="landing-feature-icon"><Icon aria-hidden="true" size={22} /></span>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-community" id="comunidad">
          <div className="landing-section-heading">
            <span className="landing-section-label">Cada rol, un camino</span>
            <h2>Diseñado para aprender en comunidad</h2>
          </div>
          <div className="landing-role-grid">
            {roles.map(({ icon: Icon, title, description }) => (
              <article className="landing-role-card" key={title}>
                <span className="landing-role-icon"><Icon aria-hidden="true" size={23} /></span>
                <div><h3>{title}</h3><p>{description}</p></div>
              </article>
            ))}
          </div>
        </section>

        <section className="landing-cta">
          <div>
            <span className="landing-section-label">Tu próximo paso empieza aquí</span>
            <h2>Haz que cada avance cuente.</h2>
            <p>Entra a Kairos y continúa tu recorrido de aprendizaje.</p>
          </div>
          <Link className="landing-button landing-button-light" to="/login">
            Iniciar sesión <ArrowRight aria-hidden="true" size={18} />
          </Link>
        </section>
      </div>

      <footer className="landing-footer">
        <Link className="landing-brand landing-footer-brand" to="/" aria-label="Kairos, inicio">
          <img src="/isotipo.png" alt="" />
          <span className="landing-brand-copy">
            <strong>Kairos</strong>
            <small>by Merakisys</small>
          </span>
        </Link>
        <div className="landing-footer-company">
          <p>Aprende, emprende y crece.</p>
          <a href="https://merakisys.ia.bo" target="_blank" rel="noreferrer">
            merakisys.ia.bo <ArrowRight aria-hidden="true" size={14} />
          </a>
        </div>
        <Link to="/login">Acceder a la plataforma</Link>
      </footer>
    </main>
  );
}

export default PublicLanding;
