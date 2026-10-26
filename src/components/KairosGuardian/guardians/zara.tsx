import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// ZARA — Fénix de Tormenta  ⚡
// Paleta: gris tormenta → azul eléctrico → blanco dorado legendario
// ─────────────────────────────────────────────
export const ZaraSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Nube Cargada — nube redonda gris con destellos internos
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z0cloud" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#95a5a6" />
          <stop offset="100%" stopColor="#5d6d7e" />
        </radialGradient>
        <radialGradient id="z0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#3498db" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#3498db" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Nube base */}
      <ellipse cx="50" cy="58" rx="32" ry="24" fill="url(#z0cloud)" />
      <circle cx="36" cy="52" r="16" fill="url(#z0cloud)" />
      <circle cx="58" cy="50" r="18" fill="url(#z0cloud)" />
      <circle cx="46" cy="44" r="14" fill="url(#z0cloud)" />
      {/* Destello interior */}
      <ellipse cx="50" cy="54" rx="16" ry="12" fill="url(#z0glow)" />
      {/* Rayo tenue interno */}
      <path d="M50 44 L45 54 L50 54 L44 66" stroke="#3498db" strokeWidth="1.5" fill="none" opacity="0.4" strokeLinecap="round" strokeLinejoin="round" />
      {/* Gotitas */}
      <ellipse cx="36" cy="72" rx="2" ry="4" fill="#7fb3d3" opacity="0.6" />
      <ellipse cx="48" cy="76" rx="2" ry="4" fill="#7fb3d3" opacity="0.5" />
      <ellipse cx="62" cy="73" rx="2" ry="4" fill="#7fb3d3" opacity="0.6" />
    </svg>
  ),

  // Fase 1: Zarillo — pájaro bebé azul-gris, plumaje electrizado, chispa en pico
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z1body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#5dade2" />
          <stop offset="100%" stopColor="#2e86c1" />
        </radialGradient>
      </defs>
      {/* Colita plumas electrizadas */}
      <path d="M62 68 Q72 60 70 50" stroke="#3498db" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M64 70 Q76 65 76 53" stroke="#85c1e9" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M60 72 Q68 72 68 60" stroke="#3498db" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Alas pequeñas */}
      <path d="M34 55 Q20 45 22 60 Q20 66 32 65" fill="#2e86c1" opacity="0.8" />
      <path d="M60 55 Q74 45 72 60 Q74 66 62 65" fill="#2e86c1" opacity="0.8" />
      {/* Plumón eléctrico */}
      <path d="M34 40 Q30 32 34 28" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M50 36 Q50 26 54 23" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M62 40 Q68 32 64 27" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      {/* Cuerpo */}
      <ellipse cx="48" cy="64" rx="18" ry="14" fill="url(#z1body)" />
      {/* Pecho más claro */}
      <ellipse cx="46" cy="66" rx="10" ry="9" fill="#7fb3d3" opacity="0.5" />
      {/* Cabeza */}
      <circle cx="44" cy="50" r="16" fill="url(#z1body)" />
      {/* Pico con chispa */}
      <path d="M30 50 L22 48 L30 52 Z" fill="#f39c12" />
      <path d="M22 47 L16 43 M20 49 L14 49" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      {/* Ojos */}
      <circle cx="44" cy="47" r="6" fill="white" />
      <circle cx="44" cy="47" r="4" fill="#1a5276" />
      <circle cx="43" cy="46" r="1.5" fill="white" />
      <circle cx="52" cy="48" r="5" fill="white" />
      <circle cx="52" cy="48" r="3.5" fill="#1a5276" />
      <circle cx="51" cy="47" r="1.2" fill="white" />
      {/* Patas */}
      <path d="M40 76 L36 85 M40 76 L40 86 M40 76 L44 85" stroke="#2e86c1" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M56 77 L52 86 M56 77 L56 87 M56 77 L60 86" stroke="#2e86c1" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 2: Zara Aprendiz — ave con rayitos, cola de relámpago
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z2body" cx="45%" cy="35%">
          <stop offset="0%" stopColor="#2e86c1" />
          <stop offset="100%" stopColor="#1a5276" />
        </radialGradient>
      </defs>
      {/* Cola en relámpago */}
      <path d="M62 70 L72 58 L66 58 L76 44 L70 44 L80 30" stroke="#f1c40f" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* Alas cortas con rayos */}
      <path d="M30 48 Q12 32 16 52 Q12 60 26 62 L32 54 Q20 50 22 38 Z" fill="#1a5276" opacity="0.9" />
      <path d="M14 44 L22 48" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M12 52 L20 55" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" />
      {/* Rayitos en cuerpo */}
      <path d="M52 36 L56 28 L52 30 L58 20" stroke="#f1c40f" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="65" rx="20" ry="16" fill="url(#z2body)" />
      {/* Pecho plateado */}
      <ellipse cx="44" cy="67" rx="11" ry="10" fill="#85c1e9" opacity="0.4" />
      {/* Cuello */}
      <ellipse cx="42" cy="52" rx="11" ry="11" fill="url(#z2body)" />
      {/* Cabeza */}
      <circle cx="40" cy="41" r="17" fill="url(#z2body)" />
      {/* Cresta de rayos */}
      <path d="M36 26 L32 14 L38 20 L36 10 L44 17 L42 8 L50 16 L46 8" stroke="#f1c40f" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* Pico */}
      <path d="M24 41 L16 38 L24 44 Z" fill="#e67e22" />
      {/* Ojos eléctricos */}
      <circle cx="36" cy="39" r="7" fill="#1abc9c" opacity="0.8" />
      <circle cx="36" cy="39" r="4.5" fill="#0d6e5e" />
      <circle cx="35" cy="38" r="1.8" fill="white" />
      <circle cx="48" cy="40" r="6" fill="#1abc9c" opacity="0.8" />
      <circle cx="48" cy="40" r="4" fill="#0d6e5e" />
      <circle cx="47" cy="39" r="1.5" fill="white" />
      {/* Boca */}
      <path d="M26 47 Q38 53 50 47" stroke="#1a5276" strokeWidth="1.8" fill="none" />
      {/* Patas */}
      <path d="M36 79 L30 88 M36 79 L36 89 M36 79 L42 88" stroke="#1a5276" strokeWidth="3" strokeLinecap="round" />
      <path d="M56 80 L50 89 M56 80 L56 90 M56 80 L62 89" stroke="#1a5276" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),

  // Fase 3: Zara Veloz — fénix joven, alas eléctricas, rayo en frente
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z3body" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#2980b9" />
          <stop offset="100%" stopColor="#154360" />
        </radialGradient>
        <radialGradient id="z3elec" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#f1c40f" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Aura eléctrica */}
      <circle cx="45" cy="50" r="42" fill="url(#z3elec)" />
      {/* Alas eléctricas extendidas */}
      <path d="M26 42 Q4 16 8 46 Q4 62 22 70 L28 58 Q12 54 15 36 Z" fill="#1a5276" opacity="0.9" />
      <path d="M6 38 Q16 34 22 46" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M4 50 Q14 46 20 58" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M62 42 Q84 16 80 46 Q84 62 66 70 L60 58 Q76 54 73 36 Z" fill="#1a5276" opacity="0.9" />
      <path d="M82 38 Q72 34 66 46" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      {/* Cola relámpago larga */}
      <path d="M58 78 L70 62 L63 62 L75 46 L68 46 L80 30" stroke="#2980b9" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 78 L72 62 L65 62 L77 46 L70 46 L82 30" stroke="#f1c40f" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="21" ry="18" fill="url(#z3body)" />
      {/* Plumas pecho */}
      <path d="M34 60 Q44 55 54 60" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M32 67 Q44 62 56 67" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.4" />
      {/* Cuello */}
      <ellipse cx="42" cy="52" rx="12" ry="12" fill="url(#z3body)" />
      {/* Cabeza */}
      <circle cx="40" cy="40" r="18" fill="url(#z3body)" />
      {/* Rayo en frente */}
      <path d="M38 24 L34 14 L40 19 L37 8" stroke="#f1c40f" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* Cresta de plumas */}
      <path d="M30 26 Q26 14 32 10" stroke="#5dade2" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M44 24 Q44 12 50 9" stroke="#5dade2" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M54 28 Q60 16 56 12" stroke="#5dade2" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Pico */}
      <path d="M23 40 L14 37 L23 43 Z" fill="#e67e22" />
      <path d="M14 36 L8 32 M12 39 L6 39" stroke="#f1c40f" strokeWidth="1.5" strokeLinecap="round" opacity="0.7" />
      {/* Ojos */}
      <ellipse cx="34" cy="38" rx="8" ry="8.5" fill="#1abc9c" />
      <circle cx="34" cy="38" r="5" fill="#0d6e5e" />
      <circle cx="33" cy="37" r="2" fill="white" />
      <ellipse cx="50" cy="38" rx="7" ry="7.5" fill="#1abc9c" />
      <circle cx="50" cy="38" r="4.5" fill="#0d6e5e" />
      <circle cx="49" cy="37" r="1.8" fill="white" />
      {/* Boca */}
      <path d="M26 50 Q40 58 54 50" stroke="#154360" strokeWidth="2" fill="none" />
      {/* Patas */}
      <path d="M32 82 Q26 91 20 95 M32 82 Q28 93 22 98 M32 82 Q32 93 26 98" stroke="#1a5276" strokeWidth="3" strokeLinecap="round" />
      <path d="M58 83 Q64 91 70 95 M58 83 Q62 93 68 98 M58 83 Q58 93 64 98" stroke="#1a5276" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Zara Guardiana — fénix completo azul eléctrico, aura de truenos, corona de rayos
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#3498db" stopOpacity="0.3" />
          <stop offset="60%" stopColor="#f1c40f" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#3498db" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="z4body" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#2980b9" />
          <stop offset="100%" stopColor="#0b3a5c" />
        </radialGradient>
      </defs>
      {/* Aura de truenos */}
      <circle cx="46" cy="50" r="46" fill="url(#z4aura)" />
      {/* Rayos de aura */}
      {[20, 70, 120, 200, 260, 320].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const x1 = 46 + 36 * Math.cos(rad);
        const y1 = 50 + 36 * Math.sin(rad);
        const x2 = 46 + 44 * Math.cos(rad);
        const y2 = 50 + 44 * Math.sin(rad);
        return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#f1c40f" strokeWidth="1.5" opacity="0.5" />;
      })}
      {/* Alas */}
      <path d="M24 40 Q2 10 6 44 Q2 62 20 70 L26 57 Q10 53 13 34 Z" fill="#154360" />
      <path d="M4 38 Q15 33 20 47" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M2 50 Q13 46 18 60" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M4 30 Q14 26 18 38" stroke="#85c1e9" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M64 40 Q86 10 82 44 Q86 62 68 70 L62 57 Q78 53 75 34 Z" fill="#154360" />
      <path d="M84 38 Q73 33 68 47" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      {/* Cola tormenta */}
      <path d="M60 80 L72 64 L65 64 L77 48 L70 48 L82 32" stroke="#0b3a5c" strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 80 L74 64 L67 64 L79 48 L72 48 L84 32" stroke="#3498db" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M64 80 L76 64 L69 64 L81 48 L74 48 L86 32" stroke="#f1c40f" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="22" ry="20" fill="url(#z4body)" />
      <path d="M33 58 Q44 53 55 58" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M31 65 Q44 60 57 65" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.4" />
      {/* Cuello */}
      <ellipse cx="42" cy="51" rx="13" ry="13" fill="url(#z4body)" />
      {/* Cabeza */}
      <circle cx="40" cy="38" r="19" fill="url(#z4body)" />
      {/* Corona de rayos */}
      <path d="M26 22 L22 10 L29 17 L26 6 L35 14 L33 4 L42 12 L40 2 L49 11 L47 2 L55 9 L52 20" fill="none" stroke="#f1c40f" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="26" cy="8" r="2" fill="#f1c40f" />
      <circle cx="36" cy="4" r="2.5" fill="#f1c40f" />
      <circle cx="46" cy="3" r="2" fill="#f1c40f" />
      {/* Pico */}
      <path d="M22 38 L13 35 L22 41 Z" fill="#e67e22" />
      {/* Ojos azul-eléctrico */}
      <ellipse cx="33" cy="36" rx="8.5" ry="9" fill="#3498db" />
      <ellipse cx="33" cy="36" rx="5.5" ry="6" fill="#1a5276" />
      <circle cx="33" cy="36" r="2.5" fill="#0a0000" />
      <circle cx="32" cy="35" r="1" fill="white" />
      <ellipse cx="50" cy="36" rx="8" ry="8.5" fill="#3498db" />
      <ellipse cx="50" cy="36" rx="5" ry="5.5" fill="#1a5276" />
      <circle cx="50" cy="36" r="2.5" fill="#0a0000" />
      <circle cx="49" cy="35" r="1" fill="white" />
      {/* Boca */}
      <path d="M25 50 Q40 59 55 50" stroke="#0b3a5c" strokeWidth="2.5" fill="none" />
      {/* Garras */}
      <path d="M30 84 Q24 93 18 97 M30 84 Q26 95 20 100 M30 84 Q30 95 24 100" stroke="#154360" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M60 85 Q66 93 72 97 M60 85 Q64 95 70 100 M60 85 Q60 95 66 100" stroke="#154360" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Zara Tormenta — fénix envuelto en tormenta, plumas de relámpago, ojos blancos
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#5dade2" stopOpacity="0.45" />
          <stop offset="70%" stopColor="#1abc9c" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#3498db" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="z5body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="#1abc9c" />
          <stop offset="50%" stopColor="#1a6fa9" />
          <stop offset="100%" stopColor="#0a2745" />
        </radialGradient>
      </defs>
      {/* Tormenta circundante */}
      <circle cx="46" cy="50" r="48" fill="url(#z5aura)" />
      {/* Rayos orbitales */}
      {[15, 75, 150, 220, 285, 345].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = 40;
        const x1 = 46 + r * Math.cos(rad);
        const y1 = 50 + r * Math.sin(rad);
        const boltLen = i % 2 === 0 ? 10 : 7;
        const x2 = 46 + (r + boltLen) * Math.cos(rad);
        const y2 = 50 + (r + boltLen) * Math.sin(rad);
        return <path key={i}
          d={`M${x1} ${y1} L${(x1+x2)/2 - 2} ${(y1+y2)/2} L${x2} ${y2}`}
          stroke="#f1c40f" strokeWidth="1.8" fill="none" opacity="0.55" strokeLinecap="round" />;
      })}
      {/* Alas de tormenta enormes */}
      <path d="M22 38 Q-4 4 0 44 Q-4 64 18 74 L24 59 Q6 54 9 32 Z" fill="#0a2745" />
      <path d="M-2 36 Q10 30 18 46" stroke="#f1c40f" strokeWidth="2.5" fill="none" opacity="0.8" />
      <path d="M-4 48 Q8 44 16 60" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.65" />
      <path d="M-4 58 Q6 56 12 68" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M66 38 Q92 4 88 44 Q92 64 70 74 L64 59 Q82 54 79 32 Z" fill="#0a2745" />
      <path d="M90 36 Q78 30 70 46" stroke="#f1c40f" strokeWidth="2.5" fill="none" opacity="0.8" />
      {/* Cola doble relámpago */}
      <path d="M60 82 L74 64 L66 64 L80 46 L72 46 L86 28" stroke="#0a2745" strokeWidth="8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 82 L74 64 L66 64 L80 46 L72 46 L86 28" stroke="#1abc9c" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M62 82 L76 64 L68 64 L82 46 L74 46 L88 28" stroke="#f1c40f" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="24" ry="22" fill="url(#z5body)" />
      {/* Plumas de relámpago en pecho */}
      {[0, 1, 2].map((row) =>
        [-1, 0, 1].map((col) => (
          <path key={`${row}-${col}`}
            d={`M${44 + col * 8 - (row % 2) * 4} ${57 + row * 7} l3 -5 l-2 2 l3 -4`}
            stroke="#f1c40f" strokeWidth="1.5" fill="none" opacity="0.45" strokeLinecap="round"
          />
        ))
      )}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="14" ry="14" fill="url(#z5body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="20" fill="url(#z5body)" />
      {/* Corona de rayos avanzada */}
      <path d="M22 20 L18 6 L26 13 L22 2 L33 10 L30 0 L40 9 L38 -1 L48 8 L45 -1 L54 7 L50 19" fill="none" stroke="#f1c40f" strokeWidth="3" strokeLinejoin="round" />
      {/* Plumas crestales */}
      <path d="M28 22 Q22 8 28 4" stroke="#5dade2" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M40 20 Q40 6 46 3" stroke="#5dade2" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M52 22 Q58 8 54 4" stroke="#5dade2" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      {/* Pico poderoso */}
      <path d="M22 36 L12 32 L22 40 Z" fill="#e67e22" />
      <path d="M12 31 L4 26" stroke="#f1c40f" strokeWidth="2" strokeLinecap="round" opacity="0.8" />
      {/* Ojos blancos de tormenta */}
      <ellipse cx="32" cy="33" rx="9" ry="9.5" fill="white" />
      <ellipse cx="32" cy="33" rx="6" ry="6.5" fill="#d6eaf8" />
      <circle cx="32" cy="33" r="3" fill="#1a5276" />
      <circle cx="31" cy="32" r="1.2" fill="white" />
      <ellipse cx="50" cy="33" rx="8.5" ry="9" fill="white" />
      <ellipse cx="50" cy="33" rx="5.5" ry="6" fill="#d6eaf8" />
      <circle cx="50" cy="33" r="3" fill="#1a5276" />
      <circle cx="49" cy="32" r="1.2" fill="white" />
      {/* Fauces */}
      <path d="M24 48 Q40 59 56 48" stroke="#0a2745" strokeWidth="2.5" fill="none" />
      <path d="M30 52 L30 58" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M40 56 L40 62" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M50 52 L50 58" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Zara Legendaria — fénix supremo blanco-dorado, tormenta orbital, luz cegadora
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="z6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="white" stopOpacity="0.6" />
          <stop offset="40%" stopColor="#f1c40f" stopOpacity="0.3" />
          <stop offset="80%" stopColor="#3498db" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#3498db" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="z6body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="white" />
          <stop offset="40%" stopColor="#85c1e9" />
          <stop offset="100%" stopColor="#0a2745" />
        </radialGradient>
        <radialGradient id="z6gold" cx="50%" cy="50%">
          <stop offset="0%" stopColor="white" />
          <stop offset="100%" stopColor="#f1c40f" />
        </radialGradient>
      </defs>
      {/* Aura legendaria */}
      <circle cx="48" cy="50" r="50" fill="url(#z6aura)" />
      <circle cx="48" cy="50" r="44" fill="none" stroke="white" strokeWidth="0.5" opacity="0.4" />
      <circle cx="48" cy="50" r="40" fill="none" stroke="#f1c40f" strokeWidth="0.5" opacity="0.3" />
      {/* Tormenta orbital densa */}
      {[0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = i % 3 === 0 ? 43 : 40;
        const x1 = 48 + r * Math.cos(rad);
        const y1 = 50 + r * Math.sin(rad);
        const dl = i % 2 === 0 ? 8 : 5;
        const x2 = 48 + (r + dl) * Math.cos(rad);
        const y2 = 50 + (r + dl) * Math.sin(rad);
        return <path key={i}
          d={`M${x1} ${y1} L${(x1+x2)/2 - 1.5} ${(y1+y2)/2} L${x2} ${y2}`}
          stroke={i % 3 === 0 ? 'white' : '#f1c40f'}
          strokeWidth={i % 3 === 0 ? 2 : 1.5}
          fill="none" opacity={0.45 + (i % 3) * 0.1} strokeLinecap="round" />;
      })}
      {/* Alas legendarias blanco-doradas */}
      <path d="M20 36 Q-6 2 -2 42 Q-6 62 16 74 L22 58 Q4 53 7 30 Z" fill="#0a2745" />
      <path d="M-4 34 Q10 28 18 44" stroke="white" strokeWidth="2.5" fill="none" opacity="0.8" />
      <path d="M-6 46 Q8 42 16 58" stroke="white" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M-6 58 Q6 56 12 68" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M-2 24 Q12 18 18 32" stroke="url(#z6gold)" strokeWidth="2.5" fill="none" opacity="0.7" />
      {/* Llama de punta de ala */}
      <path d="M-4 20 Q-8 4 2 0 Q-2 -8 10 -4" fill="url(#z6gold)" opacity="0.7" />
      <path d="M76 36 Q102 2 98 42 Q102 62 82 74 L76 58 Q94 53 91 30 Z" fill="#0a2745" />
      <path d="M100 34 Q86 28 78 44" stroke="white" strokeWidth="2.5" fill="none" opacity="0.8" />
      <path d="M102 46 Q88 42 80 58" stroke="white" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M100 20 Q86 14 80 28" stroke="url(#z6gold)" strokeWidth="2.5" fill="none" opacity="0.7" />
      <path d="M102 20 Q106 4 96 0 Q100 -8 88 -4" fill="url(#z6gold)" opacity="0.7" />
      {/* Cuerpo blanco-dorado */}
      <ellipse cx="44" cy="66" rx="25" ry="23" fill="url(#z6body)" />
      {/* Cola tormenta triple */}
      <path d="M60 82 L76 62 L67 62 L83 44 L74 44 L90 26" stroke="#0a2745" strokeWidth="9" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 82 L76 62 L67 62 L83 44 L74 44 L90 26" stroke="#3498db" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M61 82 L77 62 L68 62 L84 44 L75 44 L91 26" stroke="white" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.7" />
      <path d="M62 82 L78 62 L69 62 L85 44 L76 44 L92 26" stroke="#f1c40f" strokeWidth="1" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="14" ry="14" fill="url(#z6body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="21" fill="url(#z6body)" />
      {/* Corona imperial de rayos */}
      <path d="M20 18 L16 4 L24 11 L20 0 L31 8 L28 -2 L40 7 L38 -3 L50 6 L47 -3 L57 5 L54 18" fill="none" stroke="url(#z6gold)" strokeWidth="3" strokeLinejoin="round" />
      {/* Gemas en punta */}
      <circle cx="20" cy="2" r="2.5" fill="#3498db" />
      <circle cx="30" cy="-3" r="3" fill="white" />
      <circle cx="40" cy="-5" r="3.5" fill="#f1c40f" />
      <circle cx="50" cy="-4" r="3" fill="white" />
      <circle cx="58" cy="3" r="2.5" fill="#3498db" />
      {/* Plumas de cresta blancas */}
      <path d="M26 18 Q20 4 26 0" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M38 16 Q36 2 44 -2" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M52 18 Q56 4 52 0" stroke="white" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* Pico dorado */}
      <path d="M20 36 L10 32 L20 40 Z" fill="#f1c40f" />
      <path d="M10 31 L2 26" stroke="white" strokeWidth="2.5" strokeLinecap="round" opacity="0.9" />
      {/* Ojos de supernova */}
      <ellipse cx="31" cy="33" rx="9.5" ry="10" fill="white" />
      <ellipse cx="31" cy="33" rx="6.5" ry="7" fill="#f1c40f" />
      <circle cx="31" cy="33" r="3.5" fill="white" />
      <circle cx="31" cy="33" r="1.5" fill="#0a2745" />
      <circle cx="30" cy="32" r="0.8" fill="white" opacity="0.9" />
      <ellipse cx="52" cy="33" rx="9" ry="9.5" fill="white" />
      <ellipse cx="52" cy="33" rx="6" ry="6.5" fill="#f1c40f" />
      <circle cx="52" cy="33" r="3" fill="white" />
      <circle cx="52" cy="33" r="1.5" fill="#0a2745" />
      {/* Fauces legendarias */}
      <path d="M23 48 Q40 60 57 48" stroke="#0a2745" strokeWidth="3" fill="none" />
      <path d="M29 52 L29 60" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M40 56 L40 64" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M51 52 L51 60" stroke="white" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
};
