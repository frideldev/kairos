import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// LUNA — Espíritu Lunar  🌙
// Paleta: azul medianoche → lavanda → blanco perla luminoso
// ─────────────────────────────────────────────
export const LunaSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Semilla Lunar — semilla ovalada azul oscuro, media luna grabada, destellos tenues
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l0seed" cx="45%" cy="38%">
          <stop offset="0%" stopColor="#2e4677" />
          <stop offset="100%" stopColor="#0d1b3e" />
        </radialGradient>
        <radialGradient id="l0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#c39bd3" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#c39bd3" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Semilla */}
      <ellipse cx="50" cy="56" rx="28" ry="34" fill="url(#l0seed)" />
      {/* Brillo interior */}
      <ellipse cx="50" cy="52" rx="14" ry="18" fill="url(#l0glow)" />
      {/* Media luna grabada */}
      <path d="M44 45 Q38 52 44 59 Q50 55 50 52 Q50 48 44 45 Z" fill="#9b59b6" opacity="0.5" />
      {/* Destellos */}
      <circle cx="62" cy="36" r="1.5" fill="#c39bd3" opacity="0.5" />
      <circle cx="36" cy="40" r="1" fill="#c39bd3" opacity="0.4" />
      <circle cx="66" cy="54" r="1.2" fill="#c39bd3" opacity="0.35" />
      <circle cx="38" cy="68" r="1" fill="#c39bd3" opacity="0.3" />
      {/* Lustre */}
      <ellipse cx="40" cy="34" rx="5" ry="6" fill="white" opacity="0.06" transform="rotate(-15 40 34)" />
    </svg>
  ),

  // Fase 1: Lunita — hada bebé azul-violeta, alas de media luna, estrellas flotando
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l1body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#7d6dc0" />
          <stop offset="100%" stopColor="#4a3a8a" />
        </radialGradient>
      </defs>
      {/* Estrellas flotantes */}
      {[[22, 28], [72, 32], [18, 58], [76, 54], [28, 72], [68, 70]].map(([x, y], i) => (
        <path key={i}
          d={`M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y - 1.2} L${x + 2} ${y + 0.8} L${x + 2.5} ${y + 3.5} L${x} ${y + 2} L${x - 2.5} ${y + 3.5} L${x - 2} ${y + 0.8} L${x - 4} ${y - 1.2} L${x - 1.2} ${y - 1.2} Z`}
          fill="#f1c40f" opacity={0.3 + i * 0.05}
        />
      ))}
      {/* Alas de media luna */}
      <path d="M30 52 Q16 40 18 58 Q16 66 28 66 L30 58 Q22 56 24 46 Z" fill="#9b59b6" opacity="0.7" />
      <path d="M28 46 Q22 42 24 50" stroke="#c39bd3" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M62 52 Q76 40 74 58 Q76 66 64 66 L62 58 Q70 56 68 46 Z" fill="#9b59b6" opacity="0.7" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="66" rx="16" ry="13" fill="url(#l1body)" />
      {/* Vestidito con estrellitas */}
      <ellipse cx="44" cy="70" rx="13" ry="10" fill="#6c5caa" opacity="0.7" />
      {/* Cabeza */}
      <circle cx="44" cy="50" r="15" fill="url(#l1body)" />
      {/* Cabello/aureola lunar */}
      <path d="M34 42 Q28 30 34 26 Q36 36 40 38" fill="#c39bd3" opacity="0.6" />
      <path d="M54 42 Q60 30 54 26 Q52 36 48 38" fill="#c39bd3" opacity="0.6" />
      {/* Cuernitos de luna */}
      <path d="M40 36 Q36 26 40 22 Q44 28 42 35" fill="#9b59b6" opacity="0.5" />
      {/* Ojos grandes */}
      <circle cx="38" cy="48" r="6.5" fill="white" opacity="0.9" />
      <circle cx="38" cy="48" r="4.5" fill="#3d1c6e" />
      <circle cx="37" cy="47" r="2" fill="white" opacity="0.8" />
      <circle cx="50" cy="48" r="6" fill="white" opacity="0.9" />
      <circle cx="50" cy="48" r="4" fill="#3d1c6e" />
      <circle cx="49" cy="47" r="1.8" fill="white" opacity="0.8" />
      {/* Boca */}
      <path d="M36 56 Q44 60 52 56" stroke="#c39bd3" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      {/* Piernas */}
      <ellipse cx="36" cy="78" rx="5" ry="8" fill="#4a3a8a" />
      <ellipse cx="52" cy="78" rx="5" ry="8" fill="#4a3a8a" />
    </svg>
  ),

  // Fase 2: Luna Aprendiz — hada con vestido de luna creciente, varita con estrella
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l2body" cx="45%" cy="35%">
          <stop offset="0%" stopColor="#8e44ad" />
          <stop offset="100%" stopColor="#3d1c6e" />
        </radialGradient>
        <radialGradient id="l2dress" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#5d6cbf" />
          <stop offset="100%" stopColor="#1a2a6e" />
        </radialGradient>
      </defs>
      {/* Varita con estrella */}
      <line x1="68" y1="72" x2="82" y2="36" stroke="#c39bd3" strokeWidth="2" strokeLinecap="round" />
      <path d="M82 32 L83.5 37 L88 36 L84.5 39.5 L86 44 L82 41 L78 44 L79.5 39.5 L76 36 L80.5 37 Z" fill="#f1c40f" />
      <circle cx="82" cy="36" r="3" fill="#f1c40f" opacity="0.4" />
      {/* Estrellas alrededor */}
      {[[24, 30], [70, 26], [16, 60], [20, 78]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.2 + i * 0.2} fill="#c39bd3" opacity={0.35 + i * 0.05} />
      ))}
      {/* Alas de luna creciente */}
      <path d="M26 46 Q8 28 10 50 Q8 62 22 68 L26 57 Q14 53 16 38 Z" fill="#3d1c6e" opacity="0.9" />
      <path d="M10 44 Q20 38 22 52" stroke="#c39bd3" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M56 46 Q68 30 64 52 Q66 62 60 66 L58 57 Q66 52 62 40 Z" fill="#3d1c6e" opacity="0.9" />
      {/* Vestido de luna */}
      <path d="M28 66 Q44 80 60 66 L62 88 Q44 96 26 88 Z" fill="url(#l2dress)" />
      {/* Luna creciente en vestido */}
      <path d="M38 72 Q36 80 42 82 Q46 76 44 72 Q42 70 38 72 Z" fill="#c39bd3" opacity="0.4" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="62" rx="18" ry="16" fill="url(#l2body)" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="11" ry="11" fill="url(#l2body)" />
      {/* Cabeza */}
      <circle cx="40" cy="40" r="18" fill="url(#l2body)" />
      {/* Cabello ondulado */}
      <path d="M24 38 Q20 22 28 16 Q30 28 36 32" fill="#c39bd3" opacity="0.55" />
      <path d="M56 38 Q62 22 54 16 Q52 28 46 32" fill="#c39bd3" opacity="0.55" />
      <path d="M26 46 Q20 38 22 30" fill="#c39bd3" opacity="0.4" />
      {/* Media luna en frente */}
      <path d="M36 28 Q32 35 36 40 Q42 36 40 30 Q38 26 36 28 Z" fill="#9b59b6" opacity="0.4" />
      {/* Ojos */}
      <ellipse cx="33" cy="38" rx="7.5" ry="8" fill="white" opacity="0.9" />
      <ellipse cx="33" cy="38" rx="5" ry="5.5" fill="#3d1c6e" />
      <circle cx="33" cy="38" r="2.5" fill="#1a0030" />
      <circle cx="32" cy="37" r="1" fill="white" />
      <ellipse cx="47" cy="38" rx="7" ry="7.5" fill="white" opacity="0.9" />
      <ellipse cx="47" cy="38" rx="4.5" ry="5" fill="#3d1c6e" />
      <circle cx="47" cy="38" r="2" fill="#1a0030" />
      <circle cx="46" cy="37" r="1" fill="white" />
      {/* Boca */}
      <path d="M30 48 Q40 54 50 48" stroke="#c39bd3" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 3: Luna Novata — espíritu lunar, alas de luna completa, corona de estrellas
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l3body" cx="40%" cy="32%">
          <stop offset="0%" stopColor="#9b59b6" />
          <stop offset="100%" stopColor="#2c1654" />
        </radialGradient>
        <radialGradient id="l3aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#c39bd3" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#c39bd3" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Aura lunar */}
      <circle cx="44" cy="50" r="44" fill="url(#l3aura)" />
      {/* Alas de luna completa */}
      <circle cx="16" cy="50" r="22" fill="#3d1c6e" opacity="0.7" />
      <circle cx="16" cy="50" r="16" fill="#2c1654" opacity="0.9" />
      <path d="M16 34 Q6 42 6 50 Q6 58 16 66 Q20 58 20 50 Q20 42 16 34 Z" fill="#c39bd3" opacity="0.3" />
      <circle cx="72" cy="50" r="22" fill="#3d1c6e" opacity="0.7" />
      <circle cx="72" cy="50" r="16" fill="#2c1654" opacity="0.9" />
      <path d="M72 34 Q82 42 82 50 Q82 58 72 66 Q68 58 68 50 Q68 42 72 34 Z" fill="#c39bd3" opacity="0.3" />
      {/* Varita de luna */}
      <line x1="64" y1="72" x2="78" y2="34" stroke="#c39bd3" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="78" cy="32" r="5" fill="#f1c40f" opacity="0.8" />
      <path d="M78 28 L79 31 L82 31 L79.5 33 L80.5 36 L78 34.5 L75.5 36 L76.5 33 L74 31 L77 31 Z" fill="#f1c40f" />
      {/* Corona de estrellas */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 42 + 16 * Math.cos(rad);
        const cy = 24 + 6 * Math.sin(rad);
        return <circle key={i} cx={cx} cy={cy} r={i % 2 === 0 ? 2.5 : 1.8} fill={i % 2 === 0 ? '#f1c40f' : '#c39bd3'} />;
      })}
      {/* Capa de galaxia */}
      <path d="M26 70 Q44 86 62 70 L64 92 Q44 100 24 92 Z" fill="#2c1654" opacity="0.8" />
      {/* Estrellas en capa */}
      {[[32, 78], [44, 82], [56, 78], [36, 86], [52, 86]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1 + (i % 2) * 0.5} fill="#c39bd3" opacity="0.5" />
      ))}
      {/* Cuerpo */}
      <ellipse cx="44" cy="62" rx="20" ry="18" fill="url(#l3body)" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="12" ry="12" fill="url(#l3body)" />
      {/* Cabeza */}
      <circle cx="40" cy="38" r="19" fill="url(#l3body)" />
      {/* Cabello luminoso */}
      <path d="M22 36 Q18 18 26 14 Q28 26 34 30" fill="#c39bd3" opacity="0.5" />
      <path d="M58 36 Q64 18 56 14 Q54 26 48 30" fill="#c39bd3" opacity="0.5" />
      {/* Luna creciente en frente */}
      <path d="M34 26 Q28 34 34 42 Q40 38 38 30 Q36 22 34 26 Z" fill="#f1c40f" opacity="0.35" />
      {/* Ojos con estrellas */}
      <ellipse cx="32" cy="36" rx="8" ry="8.5" fill="white" opacity="0.95" />
      <ellipse cx="32" cy="36" rx="5.5" ry="6" fill="#3d1c6e" />
      <circle cx="32" cy="36" r="2.5" fill="#1a0030" />
      <circle cx="31" cy="35" r="1" fill="white" />
      <circle cx="34" cy="34" r="0.7" fill="white" opacity="0.8" />
      <ellipse cx="50" cy="36" rx="7.5" ry="8" fill="white" opacity="0.95" />
      <ellipse cx="50" cy="36" rx="5" ry="5.5" fill="#3d1c6e" />
      <circle cx="50" cy="36" r="2" fill="#1a0030" />
      <circle cx="49" cy="35" r="1" fill="white" />
      {/* Boca */}
      <path d="M28 48 Q40 56 52 48" stroke="#c39bd3" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M34 50 Q40 54 46 50" stroke="white" strokeWidth="1" fill="none" opacity="0.4" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Luna Guardiana — sacerdotisa de la luna, aura plateada, bastón celestial
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#d2b4de" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#d2b4de" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="l4body" cx="35%" cy="28%">
          <stop offset="0%" stopColor="#a569bd" />
          <stop offset="100%" stopColor="#1f0a40" />
        </radialGradient>
        <radialGradient id="l4robe" cx="50%" cy="30%">
          <stop offset="0%" stopColor="#3a4db5" />
          <stop offset="100%" stopColor="#0a1450" />
        </radialGradient>
      </defs>
      {/* Aura plateada */}
      <circle cx="46" cy="50" r="46" fill="url(#l4aura)" />
      {/* Luna llena de fondo */}
      <circle cx="46" cy="20" r="16" fill="#f5f5dc" opacity="0.15" />
      <circle cx="46" cy="20" r="12" fill="#fffacd" opacity="0.12" />
      {/* Bastón celestial */}
      <line x1="74" y1="82" x2="68" y2="28" stroke="#c39bd3" strokeWidth="3" strokeLinecap="round" />
      {/* Luna en bastón */}
      <path d="M65 24 Q60 28 60 33 Q60 38 65 42 Q70 38 70 33 Q70 28 65 24 Z" fill="#f1c40f" opacity="0.8" />
      <circle cx="67" cy="33" r="5" fill="#fffacd" opacity="0.6" />
      {/* Estrellas alrededor del bastón */}
      {[[74, 38], [78, 50], [76, 62]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.5} fill="#f1c40f" opacity={0.4 - i * 0.05} />
      ))}
      {/* Alas de luna llena */}
      <circle cx="14" cy="48" r="24" fill="#1f0a40" opacity="0.75" />
      <circle cx="14" cy="48" r="18" fill="#0d0522" opacity="0.9" />
      <path d="M14 30 Q4 38 4 48 Q4 58 14 66 Q18 58 18 48 Q18 38 14 30 Z" fill="#d2b4de" opacity="0.35" />
      {[[8, 36], [8, 48], [10, 58], [16, 42], [16, 56]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1} fill="#f1c40f" opacity={0.3 + i * 0.04} />
      ))}
      <circle cx="72" cy="48" r="24" fill="#1f0a40" opacity="0.75" />
      <circle cx="72" cy="48" r="18" fill="#0d0522" opacity="0.9" />
      <path d="M72 30 Q82 38 82 48 Q82 58 72 66 Q68 58 68 48 Q68 38 72 30 Z" fill="#d2b4de" opacity="0.35" />
      {/* Túnica/manto */}
      <path d="M22 68 Q44 85 66 68 L70 96 Q44 102 18 96 Z" fill="url(#l4robe)" />
      {/* Patrón de lunas en túnica */}
      {[[30, 76], [44, 82], [58, 76], [36, 88], [52, 88]].map(([x, y], i) => (
        <path key={i} d={`M${x} ${y - 2} Q${x - 3} ${y + 1} ${x} ${y + 4} Q${x + 2} ${y + 2} ${x + 2} ${y} Z`}
          fill="#c39bd3" opacity="0.3" />
      ))}
      {/* Cuerpo */}
      <ellipse cx="44" cy="63" rx="20" ry="18" fill="url(#l4body)" />
      {/* Orbe en manos */}
      <circle cx="44" cy="66" r="7" fill="#3d1c6e" opacity="0.6" />
      <circle cx="44" cy="66" r="5" fill="#9b59b6" opacity="0.4" />
      <circle cx="44" cy="64" r="3" fill="#f1c40f" opacity="0.35" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="13" ry="13" fill="url(#l4body)" />
      {/* Cabeza */}
      <circle cx="40" cy="37" r="20" fill="url(#l4body)" />
      {/* Cabello estelar */}
      <path d="M22 34 Q16 14 24 10 Q26 24 34 28" fill="#c39bd3" opacity="0.6" />
      <path d="M58 34 Q66 14 58 10 Q56 24 48 28" fill="#c39bd3" opacity="0.6" />
      <path d="M22 42 Q14 32 16 20" fill="#c39bd3" opacity="0.4" />
      <path d="M58 42 Q66 32 64 20" fill="#c39bd3" opacity="0.4" />
      {/* Corona estelar */}
      {[-4, -2, 0, 2, 4].map((offset, i) => (
        <path key={i}
          d={`M${40 + offset * 6} ${18 + (i % 2) * 4} L${42 + offset * 6} ${12 - (i % 2) * 2} L${44 + offset * 6} ${18 + (i % 2) * 4}`}
          stroke="#f1c40f" strokeWidth="2" fill="none" strokeLinecap="round"
          opacity={0.5 + (i % 2) * 0.2}
        />
      ))}
      {/* Ojos luminosos */}
      <ellipse cx="30" cy="34" rx="8.5" ry="9" fill="white" opacity="0.95" />
      <ellipse cx="30" cy="34" rx="6" ry="6.5" fill="#5d3faa" />
      <circle cx="30" cy="34" r="3" fill="#1a0030" />
      <circle cx="29" cy="33" r="1.2" fill="white" />
      <ellipse cx="50" cy="34" rx="8" ry="8.5" fill="white" opacity="0.95" />
      <ellipse cx="50" cy="34" rx="5.5" ry="6" fill="#5d3faa" />
      <circle cx="50" cy="34" r="2.5" fill="#1a0030" />
      <circle cx="49" cy="33" r="1.2" fill="white" />
      {/* Boca */}
      <path d="M27 46 Q40 55 53 46" stroke="#c39bd3" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Luna Maestra — diosa lunar, luna orbital, manto de galaxia, ojos estelares
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#d2b4de" stopOpacity="0.45" />
          <stop offset="60%" stopColor="#5b6bbf" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#c39bd3" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="l5body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="#c39bd3" />
          <stop offset="50%" stopColor="#7d3c98" />
          <stop offset="100%" stopColor="#1a0440" />
        </radialGradient>
      </defs>
      {/* Aura de galaxia */}
      <circle cx="46" cy="50" r="48" fill="url(#l5aura)" />
      {/* Luna orbital */}
      <circle cx="82" cy="24" r="10" fill="#f5f5dc" opacity="0.7" />
      <circle cx="82" cy="24" r="8" fill="#fffacd" opacity="0.5" />
      <path d="M78 20 Q76 24 78 28 Q80 26 80 23 Q80 20 78 20 Z" fill="#e8e8c0" opacity="0.4" />
      {/* Órbita punteada */}
      {[0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340].map((a, i) => {
        const r = (a * Math.PI) / 180;
        return <circle key={i} cx={46 + 38 * Math.cos(r)} cy={50 + 38 * Math.sin(r)} r={0.8} fill="#c39bd3" opacity={0.25} />;
      })}
      {/* Estrellas orbitales */}
      {[30, 90, 150, 210, 270, 330].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 46 + 42 * Math.cos(rad);
        const cy = 50 + 42 * Math.sin(rad);
        return <circle key={i} cx={cx} cy={cy} r={i % 2 === 0 ? 2 : 1.5} fill={i % 2 === 0 ? '#f1c40f' : '#c39bd3'} opacity={0.5} />;
      })}
      {/* Manto de galaxia enorme */}
      <path d="M18 66 Q44 84 70 66 L76 100 Q44 108 12 100 Z" fill="#0d1440" opacity="0.9" />
      {/* Estrellas y nebulosa en manto */}
      {[[24, 74], [36, 80], [50, 84], [62, 78], [30, 88], [54, 90]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1 + (i % 3) * 0.5} fill={i % 2 === 0 ? '#c39bd3' : '#f1c40f'} opacity={0.4 + (i % 3) * 0.05} />
      ))}
      <path d="M28 82 Q40 78 48 84 Q56 78 66 82" stroke="#c39bd3" strokeWidth="6" fill="none" opacity="0.08" strokeLinecap="round" />
      {/* Alas de luna llena enormes */}
      <circle cx="10" cy="46" r="26" fill="#1a0440" opacity="0.8" />
      <circle cx="10" cy="46" r="20" fill="#0d0228" opacity="0.95" />
      <path d="M10 28 Q-2 36 -2 46 Q-2 56 10 64 Q15 56 15 46 Q15 36 10 28 Z" fill="#d2b4de" opacity="0.4" />
      {[[-4, 38], [-2, 48], [0, 58], [6, 42], [6, 56]].map(([x, y], i) => (
        <circle key={i} cx={x + 10} cy={y} r={1.2} fill="#f1c40f" opacity={0.35 + i * 0.05} />
      ))}
      <circle cx="78" cy="46" r="26" fill="#1a0440" opacity="0.8" />
      <circle cx="78" cy="46" r="20" fill="#0d0228" opacity="0.95" />
      <path d="M78 28 Q90 36 90 46 Q90 56 78 64 Q73 56 73 46 Q73 36 78 28 Z" fill="#d2b4de" opacity="0.4" />
      {/* Bastón de luna de alta magia */}
      <line x1="76" y1="84" x2="70" y2="24" stroke="#d2b4de" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="70" cy="20" r="8" fill="#f1c40f" opacity="0.7" />
      <path d="M66 16 Q62 20 62 25 Q62 30 66 34 Q72 30 72 25 Q72 20 66 16 Z" fill="white" opacity="0.6" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="62" rx="22" ry="20" fill="url(#l5body)" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="13" ry="13" fill="url(#l5body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="21" fill="url(#l5body)" />
      {/* Cabello estelar extenso */}
      <path d="M20 32 Q12 10 22 6 Q24 20 32 26" fill="#c39bd3" opacity="0.65" />
      <path d="M60 32 Q70 10 60 6 Q58 20 50 26" fill="#c39bd3" opacity="0.65" />
      <path d="M20 42 Q10 28 12 12" fill="#c39bd3" opacity="0.45" />
      <path d="M60 42 Q72 28 70 12" fill="#c39bd3" opacity="0.45" />
      {/* Corona de luna llena */}
      <circle cx="40" cy="18" r="10" fill="#f5f5dc" opacity="0.25" />
      <path d="M35 14 Q32 18 32 22 Q32 26 35 30 Q38 26 38 22 Q38 18 35 14 Z" fill="#f1c40f" opacity="0.5" />
      {/* Gemas en corona */}
      {[26, 33, 40, 47, 54].map((cx, i) => (
        <circle key={i} cx={cx} cy={15 - (i % 2) * 3} r={i === 2 ? 2.5 : 1.8} fill={i === 2 ? 'white' : '#c39bd3'} opacity={0.7} />
      ))}
      {/* Ojos de galaxia */}
      <ellipse cx="30" cy="33" rx="9" ry="9.5" fill="white" opacity="0.95" />
      <ellipse cx="30" cy="33" rx="6.5" ry="7" fill="#3d1c6e" />
      {/* Galaxia en ojo */}
      <circle cx="30" cy="33" r="4" fill="#7d3c98" opacity="0.8" />
      <circle cx="30" cy="33" r="2" fill="#1a0030" />
      <circle cx="29" cy="32" r="0.8" fill="white" />
      <circle cx="32" cy="31" r="0.5" fill="white" opacity="0.7" />
      <ellipse cx="50" cy="33" rx="8.5" ry="9" fill="white" opacity="0.95" />
      <ellipse cx="50" cy="33" rx="6" ry="6.5" fill="#3d1c6e" />
      <circle cx="50" cy="33" r="3.5" fill="#7d3c98" opacity="0.8" />
      <circle cx="50" cy="33" r="2" fill="#1a0030" />
      <circle cx="49" cy="32" r="0.8" fill="white" />
      {/* Boca */}
      <path d="M25 46 Q40 56 55 46" stroke="#d2b4de" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Luna Legendaria — leyenda celestial, corona solar-lunar, galaxia envolvente
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="l6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="white" stopOpacity="0.55" />
          <stop offset="30%" stopColor="#d2b4de" stopOpacity="0.3" />
          <stop offset="70%" stopColor="#5b6bbf" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#c39bd3" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="l6body" cx="28%" cy="22%">
          <stop offset="0%" stopColor="white" />
          <stop offset="30%" stopColor="#d7bde2" />
          <stop offset="70%" stopColor="#6c3483" />
          <stop offset="100%" stopColor="#0a0220" />
        </radialGradient>
      </defs>
      {/* Aura legendaria */}
      <circle cx="48" cy="50" r="50" fill="url(#l6aura)" />
      <circle cx="48" cy="50" r="44" fill="none" stroke="white" strokeWidth="0.5" opacity="0.4" />
      <circle cx="48" cy="50" r="40" fill="none" stroke="#c39bd3" strokeWidth="0.5" opacity="0.3" />
      {/* Galaxia envolvente */}
      {[0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 150, 160, 170, 180, 190, 200, 210, 220, 230, 240, 250, 260, 270, 280, 290, 300, 310, 320, 330, 340, 350].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = 40 + (i % 5) * 1.5;
        const cx = 48 + r * Math.cos(rad);
        const cy = 50 + r * Math.sin(rad);
        const colors = ['#f1c40f', '#c39bd3', 'white', '#9b59b6', '#3498db', '#c39bd3'];
        return <circle key={i} cx={cx} cy={cy} r={i % 6 === 0 ? 2 : 1} fill={colors[i % 6]} opacity={0.3 + (i % 5) * 0.05} />;
      })}
      {/* Luna y Sol duales */}
      <circle cx="14" cy="22" r="12" fill="#f1c40f" opacity="0.6" />
      <circle cx="14" cy="22" r="9" fill="#fffacd" opacity="0.4" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        return <line key={i} x1={14 + 10 * Math.cos(rad)} y1={22 + 10 * Math.sin(rad)} x2={14 + 14 * Math.cos(rad)} y2={22 + 14 * Math.sin(rad)} stroke="#f1c40f" strokeWidth={1.5} opacity={0.5} />;
      })}
      <circle cx="82" cy="22" r="11" fill="#e8e8f0" opacity="0.6" />
      <path d="M78 18 Q74 22 74 27 Q74 32 78 36 Q84 32 84 27 Q84 22 78 18 Z" fill="#f1c40f" opacity="0.4" />
      {/* Alas legendarias */}
      <circle cx="8" cy="46" r="28" fill="#0a0220" opacity="0.85" />
      <path d="M8 26 Q-4 34 -4 46 Q-4 58 8 66 Q14 58 14 46 Q14 34 8 26 Z" fill="white" opacity="0.3" />
      {[[-6, 36], [-4, 46], [-2, 58], [4, 40], [4, 54]].map(([x, y], i) => (
        <circle key={i} cx={x + 10} cy={y} r={1.5} fill={i % 2 === 0 ? '#f1c40f' : '#c39bd3'} opacity={0.45} />
      ))}
      <circle cx="88" cy="46" r="28" fill="#0a0220" opacity="0.85" />
      <path d="M88 26 Q100 34 100 46 Q100 58 88 66 Q82 58 82 46 Q82 34 88 26 Z" fill="white" opacity="0.3" />
      {/* Manto galaxia */}
      <path d="M16 68 Q44 88 72 68 L80 104 Q44 112 8 104 Z" fill="#04011a" opacity="0.95" />
      {[[20, 76], [32, 82], [44, 86], [56, 82], [66, 76], [28, 90], [50, 92]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.2 + (i % 3) * 0.4} fill={i % 2 === 0 ? 'white' : '#c39bd3'} opacity={0.45} />
      ))}
      {/* Bastón del universo */}
      <line x1="76" y1="86" x2="70" y2="22" stroke="white" strokeWidth="4" strokeLinecap="round" opacity="0.8" />
      <circle cx="70" cy="18" r="9" fill="#f1c40f" opacity="0.8" />
      <path d="M65 14 Q60 18 60 24 Q60 30 65 34 Q72 30 72 24 Q72 18 65 14 Z" fill="white" opacity="0.7" />
      <circle cx="70" cy="18" r="4" fill="white" opacity="0.6" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="62" rx="24" ry="22" fill="url(#l6body)" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="15" ry="15" fill="url(#l6body)" />
      {/* Cabeza */}
      <circle cx="40" cy="34" r="22" fill="url(#l6body)" />
      {/* Cabello de nebulosa */}
      <path d="M18 30 Q10 6 20 2 Q22 16 32 22" fill="#c39bd3" opacity="0.7" />
      <path d="M62 30 Q72 6 62 2 Q60 16 50 22" fill="#c39bd3" opacity="0.7" />
      <path d="M18 40 Q6 24 8 6" fill="#c39bd3" opacity="0.5" />
      <path d="M62 40 Q76 24 74 6" fill="#c39bd3" opacity="0.5" />
      {/* Corona solar-lunar */}
      <path d="M22 20 Q26 4 34 12 Q32 2 44 8 Q42 -2 52 6 Q50 -2 60 4 Q56 14 62 20" fill="none" stroke="white" strokeWidth="3" strokeLinejoin="round" opacity="0.8" />
      {/* Gemas imperiales */}
      {[{cx: 30, cy: 6, f: '#f1c40f', r: 4}, {cx: 40, cy: 2, f: 'white', r: 4.5}, {cx: 48, cy: 0, f: '#c39bd3', r: 5}, {cx: 58, cy: 3, f: 'white', r: 4.5}, {cx: 64, cy: 8, f: '#f1c40f', r: 4}].map((g, i) => (
        <g key={i}>
          <circle cx={g.cx} cy={g.cy} r={g.r} fill={g.f} />
          <circle cx={g.cx - 1} cy={g.cy - 1} r={g.r * 0.4} fill="white" opacity={0.8} />
        </g>
      ))}
      {/* Ojos de universo */}
      <ellipse cx="28" cy="31" rx="10" ry="10.5" fill="white" opacity="0.95" />
      <ellipse cx="28" cy="31" rx="7" ry="7.5" fill="#1a0440" />
      {/* Galaxia en ojo */}
      <circle cx="28" cy="31" r="4" fill="#6c3483" opacity="0.9" />
      <circle cx="28" cy="31" r="2" fill="#c39bd3" opacity="0.7" />
      <circle cx="28" cy="31" r="1" fill="white" />
      <circle cx="30" cy="29" r="0.6" fill="white" opacity="0.8" />
      <circle cx="26" cy="33" r="0.5" fill="white" opacity="0.6" />
      <ellipse cx="52" cy="31" rx="9.5" ry="10" fill="white" opacity="0.95" />
      <ellipse cx="52" cy="31" rx="6.5" ry="7" fill="#1a0440" />
      <circle cx="52" cy="31" r="3.5" fill="#6c3483" opacity="0.9" />
      <circle cx="52" cy="31" r="2" fill="#c39bd3" opacity="0.7" />
      <circle cx="52" cy="31" r="1" fill="white" />
      {/* Boca */}
      <path d="M24 46 Q40 58 56 46" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.8" />
    </svg>
  ),
};
