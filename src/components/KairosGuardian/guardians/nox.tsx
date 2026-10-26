import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// NOX — El Viajero Estelar  ✨
// Paleta: negro cosmos → índigo profundo → dorado estelar legendario
// ─────────────────────────────────────────────
export const NoxSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Polvo Estelar — pequeña nebulosa oscura, chispas de colores aleatorias
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n0neb" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#1a237e" stopOpacity="0.9" />
          <stop offset="60%" stopColor="#0d0d2b" stopOpacity="0.8" />
          <stop offset="100%" stopColor="#0d0d2b" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="n0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#7c4dff" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Nebulosa exterior */}
      <circle cx="50" cy="50" r="42" fill="url(#n0neb)" />
      {/* Núcleo */}
      <circle cx="50" cy="52" r="24" fill="#0d0d2b" opacity="0.85" />
      {/* Aura violeta */}
      <circle cx="50" cy="50" r="28" fill="url(#n0glow)" />
      {/* Chispas de colores aleatorias */}
      {[
        [34, 34, '#f1c40f'], [62, 36, '#3498db'], [70, 52, '#e74c3c'],
        [36, 70, '#2ecc71'], [58, 68, '#9b59b6'], [26, 52, '#e67e22'],
        [44, 20, '#f1c40f'], [68, 72, '#3498db'], [20, 64, '#c39bd3'],
        [74, 40, '#2ecc71'], [50, 78, '#e74c3c'], [28, 30, '#7c4dff'],
      ].map(([x, y, color], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.5 + (i % 3) * 0.5} fill={color as string} opacity={0.4 + (i % 4) * 0.1} />
      ))}
      {/* Destello central */}
      <circle cx="50" cy="52" r="6" fill="#3d1c6e" opacity="0.8" />
      <circle cx="50" cy="52" r="3" fill="#7c4dff" opacity="0.6" />
      <circle cx="50" cy="52" r="1.5" fill="white" opacity="0.7" />
      {/* Partículas en espiral */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        const r = 14 + (i % 2) * 4;
        return <circle key={i} cx={50 + r * Math.cos(rad)} cy={52 + r * Math.sin(rad)}
          r={0.8} fill={['#f1c40f', '#7c4dff', '#3498db', '#e74c3c'][i % 4]} opacity={0.5} />;
      })}
    </svg>
  ),

  // Fase 1: Noxito — criatura nebulosa bebé, cuerpo translúcido con estrellitas internas
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n1body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#3d1c6e" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#0d0d2b" stopOpacity="0.95" />
        </radialGradient>
      </defs>
      {/* Partículas flotantes */}
      {[[22, 28, '#f1c40f'], [72, 32, '#3498db'], [18, 58, '#9b59b6'], [76, 54, '#e74c3c'], [28, 72, '#2ecc71'], [68, 70, '#f1c40f']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.5} fill={c as string} opacity={0.35 + (i % 3) * 0.05} />
      ))}
      {/* Cola de cometa */}
      <path d="M48 80 Q64 66 60 54" stroke="#7c4dff" strokeWidth="8" fill="none" strokeLinecap="round" opacity="0.4" />
      <path d="M48 80 Q64 66 60 54" stroke="#3498db" strokeWidth="4" fill="none" strokeLinecap="round" opacity="0.3" />
      <path d="M48 80 Q64 66 60 54" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.2" />
      {/* Cuerpo translúcido */}
      <ellipse cx="44" cy="64" rx="18" ry="16" fill="url(#n1body)" opacity="0.88" />
      {/* Estrellas internas en cuerpo */}
      {[[38, 60, '#f1c40f'], [50, 64, '#3498db'], [44, 70, 'white'], [36, 68, '#9b59b6']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.2} fill={c as string} opacity={0.5} />
      ))}
      {/* Cabeza nebulosa */}
      <circle cx="44" cy="48" r="16" fill="url(#n1body)" opacity="0.88" />
      {/* Estrellas en cabeza */}
      {[[38, 44, '#f1c40f'], [50, 46, 'white'], [42, 52, '#9b59b6']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1} fill={c as string} opacity={0.6} />
      ))}
      {/* Orejitas cósmicas */}
      <path d="M30 40 Q24 30 28 26 Q34 32 34 40" fill="#3d1c6e" opacity="0.8" />
      <circle cx="28" cy="30" r="3" fill="#7c4dff" opacity="0.5" />
      <path d="M58 40 Q64 30 60 26 Q54 32 54 40" fill="#3d1c6e" opacity="0.8" />
      <circle cx="60" cy="30" r="3" fill="#7c4dff" opacity="0.5" />
      {/* Ojos grandes luminosos */}
      <circle cx="37" cy="46" r="7" fill="white" opacity="0.15" />
      <circle cx="37" cy="46" r="6" fill="#1a237e" />
      <circle cx="37" cy="46" r="4" fill="#0d0d2b" />
      <circle cx="36" cy="45" r="1.5" fill="white" opacity="0.9" />
      <circle cx="39" cy="44" r="0.8" fill="white" opacity="0.6" />
      <circle cx="51" cy="46" r="6.5" fill="white" opacity="0.15" />
      <circle cx="51" cy="46" r="5.5" fill="#1a237e" />
      <circle cx="51" cy="46" r="3.5" fill="#0d0d2b" />
      <circle cx="50" cy="45" r="1.5" fill="white" opacity="0.9" />
      {/* Boca brillante */}
      <path d="M36 56 Q44 62 52 56" stroke="#7c4dff" strokeWidth="1.5" fill="none" strokeLinecap="round" opacity="0.8" />
    </svg>
  ),

  // Fase 2: Nox Aprendiz — ser cósmico con cometa como cola, ojos de galaxia
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n2body" cx="45%" cy="35%">
          <stop offset="0%" stopColor="#4a148c" />
          <stop offset="100%" stopColor="#0d0d2b" />
        </radialGradient>
        <radialGradient id="n2cosmos" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#1a237e" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#0d0d2b" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Partículas cósmicas */}
      {[[22, 30, '#f1c40f'], [72, 28, '#3498db'], [16, 60, '#9b59b6'], [20, 78, 'white']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.2 + (i % 2) * 0.5} fill={c as string} opacity={0.4} />
      ))}
      {/* Cola de cometa larga */}
      <path d="M50 86 Q72 72 66 54" stroke="#7c4dff" strokeWidth="12" fill="none" strokeLinecap="round" opacity="0.25" />
      <path d="M50 86 Q72 72 66 54" stroke="#3498db" strokeWidth="7" fill="none" strokeLinecap="round" opacity="0.2" />
      <path d="M50 86 Q72 72 66 54" stroke="white" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.15" />
      {/* Estela de partículas */}
      {[[55, 72, 5], [60, 78, 3], [62, 66, 4]].map(([x, y, r], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={r as number}
          fill="#7c4dff" opacity={0.12 + i * 0.05} />
      ))}
      {/* Alas/nube cósmica */}
      <path d="M28 46 Q8 32 10 52 Q8 64 24 68 L28 57 Q14 53 16 38 Z" fill="#0d0d2b" opacity="0.85" />
      <circle cx="12" cy="46" r="8" fill="#1a237e" opacity="0.4" />
      {/* Estrellas en alas */}
      {[[10, 42, '#f1c40f'], [8, 54, '#3498db'], [16, 62, 'white']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1} fill={c as string} opacity={0.5} />
      ))}
      <path d="M62 46 Q82 32 80 52 Q82 64 66 68 L62 57 Q76 53 74 38 Z" fill="#0d0d2b" opacity="0.85" />
      <circle cx="78" cy="46" r="8" fill="#1a237e" opacity="0.4" />
      {/* Cuerpo cósmico */}
      <ellipse cx="44" cy="62" rx="18" ry="16" fill="url(#n2body)" />
      {/* Cosmos interior en cuerpo */}
      <ellipse cx="44" cy="62" rx="12" ry="11" fill="url(#n2cosmos)" />
      {/* Estrellitas internas */}
      {[[38, 58, '#f1c40f'], [50, 60, 'white'], [44, 66, '#9b59b6'], [36, 66, '#3498db'], [52, 66, '#f1c40f']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1} fill={c as string} opacity={0.6} />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="11" ry="11" fill="url(#n2body)" />
      {/* Cabeza */}
      <circle cx="40" cy="40" r="18" fill="url(#n2body)" />
      {/* Nebulosa interna */}
      <circle cx="40" cy="40" r="12" fill="url(#n2cosmos)" />
      {/* Cuernitos cósmicos */}
      <path d="M32 28 Q28 18 32 14 Q36 22 36 28" fill="#4a148c" opacity="0.7" />
      <circle cx="30" cy="16" r="3" fill="#7c4dff" opacity="0.6" />
      <path d="M48 28 Q52 18 48 14 Q44 22 44 28" fill="#4a148c" opacity="0.7" />
      <circle cx="50" cy="16" r="3" fill="#9b59b6" opacity="0.6" />
      {/* Ojos de galaxia */}
      <ellipse cx="32" cy="38" rx="8" ry="8.5" fill="white" opacity="0.12" />
      <ellipse cx="32" cy="38" rx="7" ry="7.5" fill="#1a237e" />
      <circle cx="32" cy="38" r="4" fill="#7c4dff" opacity="0.8" />
      <circle cx="32" cy="38" r="2" fill="#0d0d2b" />
      <circle cx="31" cy="37" r="0.8" fill="white" />
      <circle cx="34" cy="36" r="0.5" fill="white" opacity="0.7" />
      <ellipse cx="48" cy="38" rx="7.5" ry="8" fill="white" opacity="0.12" />
      <ellipse cx="48" cy="38" rx="6.5" ry="7" fill="#1a237e" />
      <circle cx="48" cy="38" r="3.5" fill="#7c4dff" opacity="0.8" />
      <circle cx="48" cy="38" r="2" fill="#0d0d2b" />
      <circle cx="47" cy="37" r="0.8" fill="white" />
      {/* Boca */}
      <path d="M29 48 Q40 56 51 48" stroke="#7c4dff" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 3: Nox Viajero — explorador estelar, capa de galaxia, corona de estrellas
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n3body" cx="40%" cy="32%">
          <stop offset="0%" stopColor="#6a1b9a" />
          <stop offset="100%" stopColor="#0d0d2b" />
        </radialGradient>
        <radialGradient id="n3aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#7c4dff" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Aura cósmica */}
      <circle cx="44" cy="50" r="44" fill="url(#n3aura)" />
      {/* Partículas orbitales */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 44 + 40 * Math.cos(rad);
        const cy = 50 + 40 * Math.sin(rad);
        const colors = ['#f1c40f', '#3498db', '#9b59b6', '#e74c3c', '#2ecc71', '#f1c40f', '#3498db', 'white'];
        return <circle key={i} cx={cx} cy={cy} r={i % 2 === 0 ? 2.5 : 1.5} fill={colors[i]} opacity={0.4} />;
      })}
      {/* Capa de galaxia */}
      <path d="M24 70 Q44 86 64 70 L68 96 Q44 104 20 96 Z" fill="#0d0d2b" opacity="0.95" />
      {/* Galaxia en capa */}
      {[[28, 78, '#f1c40f'], [38, 82, 'white'], [50, 84, '#9b59b6'], [60, 78, '#3498db'], [34, 88, 'white'], [54, 90, '#f1c40f']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1 + (i % 3) * 0.4} fill={c as string} opacity={0.5} />
      ))}
      <path d="M30 83 Q42 79 50 85 Q58 79 68 83" stroke="#9b59b6" strokeWidth="6" fill="none" opacity="0.08" strokeLinecap="round" />
      {/* Alas de nebulosa */}
      <path d="M26 44 Q6 26 8 50 Q6 64 22 70 L26 57 Q12 53 14 36 Z" fill="#0d0d2b" opacity="0.9" />
      <circle cx="10" cy="46" r="10" fill="#1a237e" opacity="0.35" />
      {[[7, 40, '#f1c40f'], [8, 52, '#3498db'], [12, 62, 'white']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.2} fill={c as string} opacity={0.45} />
      ))}
      <path d="M62 44 Q82 26 80 50 Q82 64 66 70 L62 57 Q76 53 74 36 Z" fill="#0d0d2b" opacity="0.9" />
      <circle cx="78" cy="46" r="10" fill="#1a237e" opacity="0.35" />
      {/* Bastón estelar */}
      <line x1="64" y1="74" x2="78" y2="34" stroke="#c39bd3" strokeWidth="3" strokeLinecap="round" />
      <circle cx="78" cy="30" r="6" fill="#f1c40f" opacity="0.7" />
      <path d="M78 26 L79.5 30 L83 30 L80 32.5 L81 36 L78 34 L75 36 L76 32.5 L73 30 L76.5 30 Z" fill="#f1c40f" />
      <circle cx="78" cy="30" r="3" fill="white" opacity="0.5" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="64" rx="21" ry="20" fill="url(#n3body)" />
      {/* Cosmos interior */}
      {[[38, 60, '#f1c40f'], [50, 62, 'white'], [44, 68, '#9b59b6'], [36, 68, '#3498db']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1} fill={c as string} opacity={0.6} />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="12" ry="12" fill="url(#n3body)" />
      {/* Cabeza */}
      <circle cx="40" cy="38" r="20" fill="url(#n3body)" />
      {/* Corona de estrellas */}
      {[-4, -2, 0, 2, 4].map((offset, i) => {
        const cx = 40 + offset * 6;
        const cy = 18 + (i % 2) * 4;
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={i === 2 ? 3.5 : 2.5} fill={i === 2 ? 'white' : '#f1c40f'} opacity="0.8" />
            <circle cx={cx} cy={cy} r={i === 2 ? 1.5 : 1} fill="white" opacity={0.9} />
          </g>
        );
      })}
      {/* Cabello de cosmos */}
      <path d="M22 34 Q16 14 24 10 Q26 24 34 30" fill="#4a148c" opacity="0.65" />
      <path d="M58 34 Q66 14 58 10 Q56 24 48 30" fill="#4a148c" opacity="0.65" />
      {/* Cuernos */}
      <path d="M32 26 Q28 14 32 10 Q36 20 36 26" fill="#6a1b9a" opacity="0.75" />
      <circle cx="30" cy="12" r="3.5" fill="#7c4dff" opacity="0.7" />
      <path d="M48 26 Q52 14 48 10 Q44 20 44 26" fill="#6a1b9a" opacity="0.75" />
      <circle cx="50" cy="12" r="3.5" fill="#9b59b6" opacity="0.7" />
      {/* Ojos */}
      <ellipse cx="31" cy="36" rx="8.5" ry="9" fill="white" opacity="0.12" />
      <ellipse cx="31" cy="36" rx="7" ry="7.5" fill="#1a237e" />
      <circle cx="31" cy="36" r="4.5" fill="#7c4dff" opacity="0.8" />
      <circle cx="31" cy="36" r="2.5" fill="#0d0d2b" />
      <circle cx="30" cy="35" r="1" fill="white" />
      <ellipse cx="49" cy="36" rx="8" ry="8.5" fill="white" opacity="0.12" />
      <ellipse cx="49" cy="36" rx="6.5" ry="7" fill="#1a237e" />
      <circle cx="49" cy="36" r="4" fill="#7c4dff" opacity="0.8" />
      <circle cx="49" cy="36" r="2" fill="#0d0d2b" />
      <circle cx="48" cy="35" r="1" fill="white" />
      {/* Boca */}
      <path d="M28 48 Q40 56 52 48" stroke="#9b59b6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Nox Guardián — maestro del cosmos, nebulosa orbital, bastón estelar grande
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#9c27b0" stopOpacity="0.35" />
          <stop offset="60%" stopColor="#3f51b5" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="n4body" cx="35%" cy="28%">
          <stop offset="0%" stopColor="#7c4dff" />
          <stop offset="50%" stopColor="#1a237e" />
          <stop offset="100%" stopColor="#020210" />
        </radialGradient>
      </defs>
      {/* Aura cósmica profunda */}
      <circle cx="46" cy="50" r="48" fill="url(#n4aura)" />
      {/* Nebulosa orbital */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        const cx = 46 + 38 * Math.cos(rad);
        const cy = 50 + 38 * Math.sin(rad);
        const colors = ['#f1c40f', '#9b59b6', '#3498db', '#e74c3c', '#7c4dff', '#2ecc71'];
        return <circle key={i} cx={cx} cy={cy} r={i % 3 === 0 ? 3 : 1.5}
          fill={colors[i % 6]} opacity={i % 3 === 0 ? 0.5 : 0.3} />;
      })}
      {/* Alas de cosmos extensas */}
      <path d="M24 42 Q2 16 6 50 Q2 66 18 74 L24 60 Q8 56 12 34 Z" fill="#020210" opacity="0.9" />
      <circle cx="6" cy="44" r="12" fill="#1a237e" opacity="0.3" />
      {[[4, 38, '#f1c40f'], [4, 52, '#9b59b6'], [8, 64, '#3498db'], [12, 42, 'white']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.3} fill={c as string} opacity={0.5} />
      ))}
      <path d="M68 42 Q90 16 86 50 Q90 66 74 74 L68 60 Q84 56 80 34 Z" fill="#020210" opacity="0.9" />
      <circle cx="86" cy="44" r="12" fill="#1a237e" opacity="0.3" />
      {/* Bastón estelar grande */}
      <line x1="76" y1="84" x2="70" y2="22" stroke="#7c4dff" strokeWidth="4" strokeLinecap="round" />
      <line x1="76" y1="84" x2="70" y2="22" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3" />
      {/* Orbe en bastón */}
      <circle cx="70" cy="18" r="10" fill="#1a237e" opacity="0.8" />
      <circle cx="70" cy="18" r="7" fill="#7c4dff" opacity="0.6" />
      <circle cx="70" cy="18" r="4" fill="white" opacity="0.5" />
      {/* Anillo orbital del orbe */}
      <ellipse cx="70" cy="18" rx="12" ry="4" fill="none" stroke="#f1c40f" strokeWidth="1.5" opacity="0.6" transform="rotate(-20 70 18)" />
      {/* Estrellas en orbe */}
      {[0, 90, 180, 270].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        return <circle key={i} cx={70 + 7 * Math.cos(rad)} cy={18 + 7 * Math.sin(rad)} r={1} fill="#f1c40f" opacity={0.5} />;
      })}
      {/* Capa de cosmos grande */}
      <path d="M22 68 Q44 86 68 68 L74 98 Q44 106 14 98 Z" fill="#020210" opacity="0.95" />
      {[[26, 76], [38, 82], [50, 86], [62, 80], [30, 90], [54, 92], [44, 76]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1 + (i % 3) * 0.4}
          fill={['#f1c40f', 'white', '#9b59b6', '#3498db', '#7c4dff', 'white', '#f1c40f'][i]}
          opacity={0.45 + (i % 3) * 0.05} />
      ))}
      {/* Cuerpo */}
      <ellipse cx="44" cy="64" rx="23" ry="21" fill="url(#n4body)" />
      {/* Cosmos interior en cuerpo */}
      {[[36, 58, '#f1c40f'], [48, 60, 'white'], [42, 66, '#9b59b6'], [34, 68, '#3498db'], [52, 68, '#7c4dff'], [44, 72, '#f1c40f']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.2} fill={c as string} opacity={0.55} />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="13" ry="13" fill="url(#n4body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="21" fill="url(#n4body)" />
      {/* Cabello de cosmos profundo */}
      <path d="M20 32 Q12 10 22 6 Q24 20 32 26" fill="#1a237e" opacity="0.7" />
      <path d="M60 32 Q70 10 60 6 Q58 20 50 26" fill="#1a237e" opacity="0.7" />
      <path d="M20 42 Q10 26 12 10" fill="#4a148c" opacity="0.5" />
      {/* Cuernos de cosmos */}
      <path d="M30 24 Q24 10 28 6 Q34 16 36 24" fill="#4a148c" opacity="0.8" />
      <circle cx="26" cy="8" r="4.5" fill="#7c4dff" opacity="0.7" />
      <circle cx="26" cy="8" r="2" fill="white" opacity="0.5" />
      <path d="M50 24 Q56 10 52 6 Q46 16 44 24" fill="#4a148c" opacity="0.8" />
      <circle cx="54" cy="8" r="4.5" fill="#9b59b6" opacity="0.7" />
      <circle cx="54" cy="8" r="2" fill="white" opacity="0.5" />
      {/* Corona de constelaciones */}
      {[24, 32, 40, 48, 56].map((cx, i) => (
        <g key={i}>
          <circle cx={cx} cy={20 - (i % 2) * 4} r={i === 2 ? 3.5 : 2.5} fill={i === 2 ? 'white' : '#f1c40f'} opacity="0.8" />
          <circle cx={cx} cy={20 - (i % 2) * 4} r={1.2} fill="white" />
        </g>
      ))}
      <path d="M24 18 L32 16 L40 14 L48 16 L56 18" stroke="#9b59b6" strokeWidth="1" fill="none" opacity="0.5" />
      {/* Ojos de cosmos */}
      <ellipse cx="30" cy="33" rx="9" ry="9.5" fill="white" opacity="0.12" />
      <ellipse cx="30" cy="33" rx="7.5" ry="8" fill="#1a237e" />
      <circle cx="30" cy="33" r="5" fill="#7c4dff" opacity="0.85" />
      <circle cx="30" cy="33" r="2.5" fill="#0d0d2b" />
      <circle cx="29" cy="32" r="1" fill="white" />
      <circle cx="32" cy="31" r="0.7" fill="white" opacity="0.7" />
      <ellipse cx="50" cy="33" rx="8.5" ry="9" fill="white" opacity="0.12" />
      <ellipse cx="50" cy="33" rx="7" ry="7.5" fill="#1a237e" />
      <circle cx="50" cy="33" r="4.5" fill="#7c4dff" opacity="0.85" />
      <circle cx="50" cy="33" r="2.5" fill="#0d0d2b" />
      <circle cx="49" cy="32" r="1" fill="white" />
      {/* Boca */}
      <path d="M26 46 Q40 56 54 46" stroke="#9b59b6" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Nox Arcano — señor del universo, planeta orbitando, ojos de supernova
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#e040fb" stopOpacity="0.4" />
          <stop offset="40%" stopColor="#7c4dff" stopOpacity="0.2" />
          <stop offset="80%" stopColor="#3f51b5" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="n5body" cx="28%" cy="24%">
          <stop offset="0%" stopColor="#e040fb" />
          <stop offset="30%" stopColor="#7c4dff" />
          <stop offset="70%" stopColor="#1a237e" />
          <stop offset="100%" stopColor="#02020e" />
        </radialGradient>
      </defs>
      {/* Aura supernova */}
      <circle cx="46" cy="50" r="48" fill="url(#n5aura)" />
      {/* Planeta orbitando */}
      <circle cx="80" cy="20" r="10" fill="#3f51b5" />
      <circle cx="80" cy="20" r="7" fill="#1565c0" />
      <path d="M76 18 Q80 16 84 18 Q82 20 80 20 Q78 20 76 18 Z" fill="#e3f2fd" opacity="0.4" />
      {/* Anillo del planeta */}
      <ellipse cx="80" cy="20" rx="14" ry="4" fill="none" stroke="#b0bec5" strokeWidth="1.5" opacity="0.5" transform="rotate(-20 80 20)" />
      {/* Órbita */}
      {[0, 20, 40, 60, 80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        return <circle key={i} cx={46 + 38 * Math.cos(rad)} cy={50 + 38 * Math.sin(rad)} r={0.8} fill="#e040fb" opacity={0.2} />;
      })}
      {/* Estrellas orbitales */}
      {[30, 90, 150, 210, 270, 330].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        return <circle key={i} cx={46 + 44 * Math.cos(rad)} cy={50 + 44 * Math.sin(rad)}
          r={i % 2 === 0 ? 2.5 : 1.5}
          fill={i % 2 === 0 ? '#f1c40f' : '#e040fb'} opacity={0.5} />;
      })}
      {/* Alas de universo enormes */}
      <path d="M22 42 Q-2 12 4 50 Q-2 70 18 78 L24 62 Q6 56 10 32 Z" fill="#02020e" />
      <circle cx="4" cy="44" r="14" fill="#1a237e" opacity="0.3" />
      {[[-4, 36, '#f1c40f'], [-4, 52, '#e040fb'], [2, 66, '#3498db'], [6, 40, 'white'], [8, 58, '#9b59b6']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.5} fill={c as string} opacity={0.5} />
      ))}
      <path d="M70 42 Q94 12 88 50 Q94 70 74 78 L68 62 Q86 56 82 32 Z" fill="#02020e" />
      <circle cx="88" cy="44" r="14" fill="#1a237e" opacity="0.3" />
      {/* Bastón del universo */}
      <line x1="78" y1="86" x2="72" y2="24" stroke="#e040fb" strokeWidth="4.5" strokeLinecap="round" />
      <line x1="78" y1="86" x2="72" y2="24" stroke="white" strokeWidth="1.5" fill="none" opacity="0.3" />
      {/* Orbe supernova */}
      <circle cx="72" cy="20" r="11" fill="#1a237e" opacity="0.8" />
      <circle cx="72" cy="20" r="8" fill="#e040fb" opacity="0.7" />
      <circle cx="72" cy="20" r="5" fill="white" opacity="0.6" />
      <circle cx="72" cy="20" r="2.5" fill="#f1c40f" />
      {/* Rayos de supernova */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        return <line key={i}
          x1={72 + 9 * Math.cos(rad)} y1={20 + 9 * Math.sin(rad)}
          x2={72 + 14 * Math.cos(rad)} y2={20 + 14 * Math.sin(rad)}
          stroke="#f1c40f" strokeWidth={i % 2 === 0 ? 2 : 1} opacity={0.6} />;
      })}
      {/* Capa del universo */}
      <path d="M20 68 Q44 88 70 68 L76 102 Q44 110 12 102 Z" fill="#02020e" />
      {[[24, 76], [36, 82], [50, 86], [62, 80], [30, 92], [54, 94], [42, 76], [58, 88]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.2 + (i % 3) * 0.4}
          fill={['#f1c40f', 'white', '#e040fb', '#3498db', '#9b59b6', 'white', '#7c4dff', '#f1c40f'][i]}
          opacity={0.5} />
      ))}
      <path d="M28 84 Q42 80 50 86 Q58 80 70 84" stroke="#e040fb" strokeWidth="8" fill="none" opacity="0.07" strokeLinecap="round" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="64" rx="25" ry="23" fill="url(#n5body)" />
      {/* Cosmos interior */}
      {[[36, 58, '#f1c40f'], [50, 60, 'white'], [42, 66, '#e040fb'], [34, 68, '#3498db'], [54, 68, '#9b59b6'], [44, 72, '#f1c40f'], [38, 72, 'white']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.2} fill={c as string} opacity={0.6} />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="14" ry="14" fill="url(#n5body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="22" fill="url(#n5body)" />
      {/* Cabello de cosmos profundo */}
      <path d="M18 32 Q10 8 22 4 Q24 18 32 26" fill="#1a237e" opacity="0.75" />
      <path d="M62 32 Q72 8 62 4 Q60 18 50 26" fill="#1a237e" opacity="0.75" />
      <path d="M18 44 Q6 26 8 8" fill="#4a148c" opacity="0.55" />
      {/* Cuernos de supernova */}
      <path d="M28 22 Q22 6 26 2 Q32 12 36 22" fill="#4a148c" opacity="0.85" />
      <circle cx="24" cy="4" r="5" fill="#e040fb" opacity="0.75" />
      <circle cx="24" cy="4" r="2.5" fill="white" opacity="0.6" />
      <path d="M52 22 Q58 6 54 2 Q48 12 44 22" fill="#4a148c" opacity="0.85" />
      <circle cx="56" cy="4" r="5" fill="#7c4dff" opacity="0.75" />
      <circle cx="56" cy="4" r="2.5" fill="white" opacity="0.6" />
      {/* Corona de constelaciones */}
      {[22, 31, 40, 49, 58].map((cx, i) => {
        const cy = 20 - (i % 2) * 5;
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={i === 2 ? 4 : 2.8} fill={i === 2 ? 'white' : '#f1c40f'} opacity="0.85" />
            <circle cx={cx} cy={cy} r={i === 2 ? 2 : 1.2} fill="white" />
          </g>
        );
      })}
      {/* Ojos de supernova */}
      <ellipse cx="28" cy="33" rx="10" ry="10.5" fill="white" opacity="0.12" />
      <ellipse cx="28" cy="33" rx="8" ry="8.5" fill="#1a237e" />
      <circle cx="28" cy="33" r="5" fill="#e040fb" opacity="0.85" />
      <circle cx="28" cy="33" r="3" fill="white" opacity="0.5" />
      <circle cx="28" cy="33" r="1.5" fill="#f1c40f" />
      <circle cx="27" cy="32" r="0.6" fill="white" />
      <ellipse cx="52" cy="33" rx="9.5" ry="10" fill="white" opacity="0.12" />
      <ellipse cx="52" cy="33" rx="7.5" ry="8" fill="#1a237e" />
      <circle cx="52" cy="33" r="4.5" fill="#e040fb" opacity="0.85" />
      <circle cx="52" cy="33" r="2.5" fill="white" opacity="0.5" />
      <circle cx="52" cy="33" r="1.5" fill="#f1c40f" />
      <circle cx="51" cy="32" r="0.6" fill="white" />
      {/* Boca */}
      <path d="M24 46 Q40 58 56 46" stroke="#e040fb" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Nox Legendario — universo entero en miniatura, corona de galaxia
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="n6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="white" stopOpacity="0.5" />
          <stop offset="25%" stopColor="#e040fb" stopOpacity="0.3" />
          <stop offset="60%" stopColor="#3f51b5" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#7c4dff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="n6body" cx="25%" cy="20%">
          <stop offset="0%" stopColor="white" />
          <stop offset="20%" stopColor="#e040fb" />
          <stop offset="50%" stopColor="#7c4dff" />
          <stop offset="80%" stopColor="#1a237e" />
          <stop offset="100%" stopColor="#02020a" />
        </radialGradient>
      </defs>
      {/* Aura legendaria */}
      <circle cx="48" cy="50" r="50" fill="url(#n6aura)" />
      <circle cx="48" cy="50" r="44" fill="none" stroke="#e040fb" strokeWidth="0.5" opacity="0.4" />
      <circle cx="48" cy="50" r="40" fill="none" stroke="#7c4dff" strokeWidth="0.5" opacity="0.3" />
      {/* Universo entero en miniatura — galaxia densa */}
      {[0, 8, 16, 24, 32, 40, 48, 56, 64, 72, 80, 88, 96, 104, 112, 120, 128, 136, 144, 152, 160, 168, 176, 184, 192, 200, 208, 216, 224, 232, 240, 248, 256, 264, 272, 280, 288, 296, 304, 312, 320, 328, 336, 344, 352].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = 40 + (i % 7) * 1.2;
        const cx = 48 + r * Math.cos(rad);
        const cy = 50 + r * Math.sin(rad);
        const colors = ['#f1c40f', '#e040fb', 'white', '#3498db', '#9b59b6', '#2ecc71', '#7c4dff', '#e74c3c', '#f39c12'];
        return <circle key={i} cx={cx} cy={cy} r={i % 9 === 0 ? 2.5 : i % 4 === 0 ? 1.5 : 0.8}
          fill={colors[i % 9]} opacity={0.35 + (i % 5) * 0.06} />;
      })}
      {/* 3 planetas orbitando */}
      <circle cx="14" cy="22" r="9" fill="#3f51b5" />
      <circle cx="14" cy="22" r="6.5" fill="#1565c0" />
      <path d="M10 20 Q14 18 18 20 Q16 22 14 22 Q12 22 10 20 Z" fill="#e3f2fd" opacity="0.4" />
      <ellipse cx="14" cy="22" rx="13" ry="3.5" fill="none" stroke="#90caf9" strokeWidth="1.5" opacity="0.4" transform="rotate(-25 14 22)" />
      <circle cx="82" cy="18" r="8" fill="#9c27b0" />
      <circle cx="82" cy="18" r="5.5" fill="#6a1b9a" />
      <ellipse cx="82" cy="18" rx="12" ry="3" fill="none" stroke="#ce93d8" strokeWidth="1.5" opacity="0.4" transform="rotate(20 82 18)" />
      <circle cx="76" cy="80" r="7" fill="#e65100" />
      <circle cx="76" cy="80" r="4.5" fill="#bf360c" />
      {/* Alas de universo máximas */}
      <path d="M20 40 Q-6 8 0 50 Q-6 72 16 82 L22 64 Q4 58 8 30 Z" fill="#02020a" />
      <path d="M-4 36 Q12 28 16 50" stroke="#e040fb" strokeWidth="3" fill="none" opacity="0.9" />
      <path d="M-6 54 Q10 50 14 68" stroke="#7c4dff" strokeWidth="2.5" fill="none" opacity="0.8" />
      {[[-4, 34, '#f1c40f'], [-6, 52, '#e040fb'], [-2, 68, '#3498db'], [4, 40, 'white'], [6, 58, '#9b59b6']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.8} fill={c as string} opacity={0.55} />
      ))}
      <path d="M76 40 Q102 8 96 50 Q102 72 80 82 L74 64 Q92 58 88 30 Z" fill="#02020a" />
      <path d="M100 36 Q84 28 80 50" stroke="#e040fb" strokeWidth="3" fill="none" opacity="0.9" />
      <ellipse cx="100" cy="34" rx="10" ry="5" fill="#e040fb" transform="rotate(35 100 34)" opacity="0.6" />
      {/* Bastón del universo máximo */}
      <line x1="78" y1="88" x2="72" y2="20" stroke="#e040fb" strokeWidth="5" strokeLinecap="round" />
      <line x1="78" y1="88" x2="72" y2="20" stroke="white" strokeWidth="2" fill="none" opacity="0.4" />
      {/* Universo en bastón */}
      <circle cx="72" cy="16" r="12" fill="#0d0d2b" />
      <circle cx="72" cy="16" r="9" fill="#1a237e" opacity="0.8" />
      <circle cx="72" cy="16" r="6" fill="#e040fb" opacity="0.7" />
      <circle cx="72" cy="16" r="3.5" fill="white" opacity="0.6" />
      <circle cx="72" cy="16" r="1.5" fill="#f1c40f" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => {
        const rad = (a * Math.PI) / 180;
        return <line key={i}
          x1={72 + 10 * Math.cos(rad)} y1={16 + 10 * Math.sin(rad)}
          x2={72 + 16 * Math.cos(rad)} y2={16 + 16 * Math.sin(rad)}
          stroke={i % 2 === 0 ? '#f1c40f' : 'white'} strokeWidth={i % 2 === 0 ? 2.5 : 1.5} opacity={0.7} />;
      })}
      {/* Capa de universo */}
      <path d="M18 68 Q44 90 72 68 L80 106 Q44 114 8 106 Z" fill="#02020a" />
      {[[22, 76], [34, 82], [48, 88], [60, 82], [70, 76], [28, 94], [56, 96], [42, 78]].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={1.2 + (i % 4) * 0.4}
          fill={['#f1c40f', 'white', '#e040fb', '#3498db', '#9b59b6', '#7c4dff', '#f39c12', 'white'][i]}
          opacity={0.5 + (i % 3) * 0.05} />
      ))}
      {/* Cuerpo */}
      <ellipse cx="44" cy="64" rx="27" ry="25" fill="url(#n6body)" />
      {/* Universo interior */}
      {[[36, 56, '#f1c40f'], [50, 58, 'white'], [44, 64, '#e040fb'], [32, 66, '#3498db'], [56, 66, '#9b59b6'], [42, 72, '#f1c40f'], [38, 70, 'white'], [50, 72, '#7c4dff']].map(([x, y, c], i) => (
        <circle key={i} cx={x as number} cy={y as number} r={1.3} fill={c as string} opacity={0.65} />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="16" ry="16" fill="url(#n6body)" />
      {/* Cabeza */}
      <circle cx="40" cy="34" r="23" fill="url(#n6body)" />
      {/* Cabello de cosmos máximo */}
      <path d="M16 30 Q6 4 20 0 Q22 14 32 22" fill="#1a237e" opacity="0.8" />
      <path d="M64 30 Q76 4 62 0 Q60 14 50 22" fill="#1a237e" opacity="0.8" />
      <path d="M16 44 Q2 24 6 4" fill="#4a148c" opacity="0.6" />
      {/* Cuernos de galaxia */}
      <path d="M26 20 Q18 2 24 -2 Q30 8 36 20" fill="#4a148c" />
      <circle cx="22" cy="0" r="6" fill="#e040fb" opacity="0.8" />
      <circle cx="22" cy="0" r="3" fill="white" opacity="0.7" />
      <circle cx="22" cy="0" r="1.5" fill="#f1c40f" />
      <path d="M54 20 Q62 2 56 -2 Q50 8 44 20" fill="#4a148c" />
      <circle cx="58" cy="0" r="6" fill="#7c4dff" opacity="0.8" />
      <circle cx="58" cy="0" r="3" fill="white" opacity="0.7" />
      <circle cx="58" cy="0" r="1.5" fill="#f1c40f" />
      {/* Corona de galaxia */}
      <path d="M20 18 Q24 2 32 4" stroke="#e040fb" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M34 16 Q38 0 44 2" stroke="#7c4dff" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M48 14 Q52 -2 56 2" stroke="#e040fb" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.8" />
      <path d="M60 18 Q66 2 62 4" stroke="#7c4dff" strokeWidth="4.5" fill="none" strokeLinecap="round" opacity="0.8" />
      {/* Gemas galaxia en corona */}
      {[{cx: 32, cy: 3, c: '#f1c40f'}, {cx: 44, cy: 1, c: 'white'}, {cx: 48, cy: -2, c: '#e040fb'}, {cx: 56, cy: 1, c: 'white'}, {cx: 62, cy: 3, c: '#7c4dff'}].map((g, i) => (
        <g key={i}>
          <circle cx={g.cx} cy={g.cy} r={4 + (i === 2 ? 1 : 0)} fill={g.c} />
          <circle cx={g.cx - 1} cy={g.cy - 1} r={1.5} fill="white" opacity={0.8} />
        </g>
      ))}
      {/* Ojos de universo */}
      <ellipse cx="27" cy="31" rx="11" ry="11.5" fill="white" opacity="0.12" />
      <ellipse cx="27" cy="31" rx="8.5" ry="9" fill="#0d0d2b" />
      <circle cx="27" cy="31" r="6" fill="#e040fb" opacity="0.9" />
      <circle cx="27" cy="31" r="3.5" fill="white" opacity="0.5" />
      <circle cx="27" cy="31" r="2" fill="#f1c40f" />
      <circle cx="26" cy="30" r="0.8" fill="white" />
      <circle cx="29" cy="28" r="0.6" fill="white" opacity="0.7" />
      <ellipse cx="53" cy="31" rx="10.5" ry="11" fill="white" opacity="0.12" />
      <ellipse cx="53" cy="31" rx="8" ry="8.5" fill="#0d0d2b" />
      <circle cx="53" cy="31" r="5.5" fill="#e040fb" opacity="0.9" />
      <circle cx="53" cy="31" r="3" fill="white" opacity="0.5" />
      <circle cx="53" cy="31" r="1.8" fill="#f1c40f" />
      <circle cx="52" cy="30" r="0.8" fill="white" />
      {/* Boca */}
      <path d="M22 48 Q40 62 58 48" stroke="white" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.8" />
    </svg>
  ),
};
