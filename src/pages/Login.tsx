import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import {
  AlertCircle,
  ArrowRight,
  BookHeart,
  BookOpen,
  Chrome,
  Eye,
  EyeOff,
  Flame,
  Lock,
  Mail,
  Sparkles,
  Trophy,
} from 'lucide-react';
import './Login.css';

const highlights = [
  { icon: BookOpen, label: 'Cursos y misiones' },
  { icon: Trophy, label: 'XP e insignias' },
  { icon: Flame, label: 'Rachas de aprendizaje' },
  { icon: BookHeart, label: 'Bitácora de valores' },
];

const Login = () => {
  const navigate = useNavigate();
  const { login, loginWithGoogle } = useAuth();
  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await login(formData.email, formData.password);
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);

    try {
      await loginWithGoogle();
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al iniciar sesión con Google');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <main className="login">
      <aside className="login-hero" aria-hidden="true">
        <div className="login-aurora">
          <span />
          <span />
          <span />
        </div>

        <div className="login-hero-inner">
          <div className="login-brand">
            <img src="/isotipo.png" alt="" />
            <span>
              <strong>Kairos</strong>
              <small>by Merakisys</small>
            </span>
          </div>

          <div className="login-hero-copy">
            <span className="login-eyebrow">
              <Sparkles size={15} /> Aprender también puede ser una aventura
            </span>
            <p className="login-hero-title">
              Aprende, avanza <span>y crece.</span>
            </p>
            <p className="login-hero-text">
              Tus cursos, misiones y logros en un solo lugar, para que cada paso del recorrido cuente.
            </p>
          </div>

          <ul className="login-chips">
            {highlights.map(({ icon: Icon, label }) => (
              <li className="login-chip" key={label}>
                <Icon size={18} />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="login-panel">
        <div className="login-card">
          <Link className="login-brand login-card-brand" to="/" aria-label="Kairos, ir al inicio">
            <img src="/isotipo.png" alt="" />
            <span>
              <strong>Kairos</strong>
              <small>by Merakisys</small>
            </span>
          </Link>

          <h1 className="login-title">Te damos la bienvenida</h1>
          <p className="login-subtitle">Ingresa a tu cuenta para continuar tu recorrido de aprendizaje.</p>

          <form onSubmit={handleSubmit} className="login-form">
            {error && (
              <div role="alert" aria-live="assertive" aria-atomic="true" className="login-alert">
                <AlertCircle size={18} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="login-field">
              <label htmlFor="email">Correo Electrónico</label>
              <div className="login-control">
                <Mail size={18} aria-hidden="true" />
                <input
                  type="email"
                  id="email"
                  name="email"
                  className="login-input"
                  placeholder="tu@email.com"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="password">Contraseña</label>
              <div className="login-control">
                <Lock size={18} aria-hidden="true" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  id="password"
                  name="password"
                  className="login-input login-input-password"
                  placeholder="••••••••"
                  autoComplete="current-password"
                  value={formData.password}
                  onChange={handleChange}
                  required
                  disabled={loading}
                />
                <button
                  type="button"
                  className="login-toggle"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  aria-pressed={showPassword}
                  disabled={loading}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </div>

            <button type="submit" className="login-button login-button-primary" disabled={loading}>
              {loading ? (
                <>
                  <span className="login-spinner" aria-hidden="true" />
                  Iniciando sesión...
                </>
              ) : (
                <>
                  Iniciar Sesión
                  <ArrowRight size={18} aria-hidden="true" />
                </>
              )}
            </button>

            <div className="login-divider" role="separator">
              <span>o continúa con</span>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              className="login-button login-button-google"
              disabled={loading}
            >
              <Chrome size={18} aria-hidden="true" />
              Google
            </button>
          </form>

          <p className="login-footer">
            ¿Aún no tienes cuenta?{' '}
            <Link className="login-link" to="/register">
              Regístrate aquí
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
};

export default Login;
