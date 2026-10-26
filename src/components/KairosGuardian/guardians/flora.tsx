import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// FLORA — Guardiana del Bosque  🌿
// Paleta: verde brote → verde bosque → dorado otoño legendario
// ─────────────────────────────────────────────
export const FloraSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Espora — semilla esférica verde oscuro, brote diminuto
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f0seed" cx="42%" cy="38%">
          <stop offset="0%" stopColor="#1e8449" />
          <stop offset="100%" stopColor="#0a3320" />
        </radialGradient>
        <radialGradient id="f0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#2ecc71" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#2ecc71" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Semilla */}
      <circle cx="50" cy="58" r="30" fill="url(#f0seed)" />
      {/* Textura orgánica */}
      <path d="M38 44 Q50 40 62 44 Q66 52 62 62 Q50 66 38 62 Q34 52 38 44 Z" fill="#1a7040" opacity="0.3" />
      {/* Brillo interior */}
      <circle cx="50" cy="56" r="14" fill="url(#f0glow)" />
      {/* Brote diminuto */}
      <path d="M50 30 Q50 22 54 18" stroke="#27ae60" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 28 Q44 22 46 16" stroke="#2ecc71" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <ellipse cx="54" cy="17" rx="5" ry="3.5" fill="#27ae60" transform="rotate(-30 54 17)" />
      <ellipse cx="46" cy="15" rx="4" ry="3" fill="#2ecc71" transform="rotate(20 46 15)" opacity="0.8" />
      {/* Lustre */}
      <ellipse cx="40" cy="42" rx="5" ry="6" fill="white" opacity="0.06" transform="rotate(-15 40 42)" />
    </svg>
  ),

  // Fase 1: Florita — criatura hoja-bebé, ojos verdes grandes, brotecito en cabeza
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f1body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#27ae60" />
          <stop offset="100%" stopColor="#1a7040" />
        </radialGradient>
      </defs>
      {/* Brotecito en cabeza */}
      <path d="M44 36 Q44 26 48 22" stroke="#1a7040" strokeWidth="3" fill="none" strokeLinecap="round" />
      <ellipse cx="50" cy="20" rx="6" ry="4" fill="#27ae60" transform="rotate(-15 50 20)" />
      <ellipse cx="44" cy="22" rx="5" ry="3.5" fill="#2ecc71" transform="rotate(20 44 22)" opacity="0.9" />
      {/* Hojitas como brazos */}
      <path d="M30 55 Q16 44 18 58 Q16 66 28 66 L30 58 Q22 56 24 48 Z" fill="#1a7040" opacity="0.8" />
      <path d="M20 52 Q26 48 28 56" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M64 55 Q78 44 76 58 Q78 66 66 66 L64 58 Q72 56 70 48 Z" fill="#1a7040" opacity="0.8" />
      {/* Cola/raíz */}
      <path d="M52 76 Q58 66 56 60" stroke="#1a7040" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="64" rx="18" ry="15" fill="url(#f1body)" />
      {/* Panza más clara */}
      <ellipse cx="44" cy="66" rx="11" ry="9" fill="#52d98b" opacity="0.4" />
      {/* Cabeza */}
      <circle cx="44" cy="50" r="16" fill="url(#f1body)" />
      {/* Ojos verdes grandes */}
      <circle cx="37" cy="47" r="6.5" fill="white" opacity="0.9" />
      <circle cx="37" cy="47" r="4.5" fill="#1a7040" />
      <circle cx="36" cy="46" r="2" fill="white" />
      <circle cx="50" cy="47" r="6" fill="white" opacity="0.9" />
      <circle cx="50" cy="47" r="4" fill="#1a7040" />
      <circle cx="49" cy="46" r="1.8" fill="white" />
      {/* Nariz */}
      <circle cx="43" cy="53" r="1.5" fill="#0a4020" opacity="0.5" />
      {/* Boca sonriente */}
      <path d="M36 57 Q44 63 52 57" stroke="#0a4020" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      {/* Hojitas en mejillas */}
      <path d="M30 52 Q26 48 30 45" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.5" strokeLinecap="round" />
      <path d="M58 52 Q62 48 58 45" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.5" strokeLinecap="round" />
      {/* Patas */}
      <path d="M38 78 L34 87 M38 78 L38 88 M38 78 L42 87" stroke="#1a7040" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M54 79 L50 88 M54 79 L54 89 M54 79 L58 88" stroke="#1a7040" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 2: Flora Aprendiz — hada del bosque pequeña, hojas como alas, flor en cabello
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f2body" cx="45%" cy="35%">
          <stop offset="0%" stopColor="#27ae60" />
          <stop offset="100%" stopColor="#0e5c30" />
        </radialGradient>
        <radialGradient id="f2dress" cx="50%" cy="30%">
          <stop offset="0%" stopColor="#1e8449" />
          <stop offset="100%" stopColor="#0a3320" />
        </radialGradient>
      </defs>
      {/* Flor en cabello */}
      {[0, 60, 120, 180, 240, 300].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        return (
          <ellipse key={i} cx={42 + 7 * Math.cos(rad)} cy={22 + 5 * Math.sin(rad)}
            rx="3.5" ry="2.5"
            fill={i % 2 === 0 ? '#f1c40f' : '#e67e22'}
            transform={`rotate(${angle} ${42 + 7 * Math.cos(rad)} ${22 + 5 * Math.sin(rad)})`}
            opacity="0.85"
          />
        );
      })}
      <circle cx="42" cy="22" r="3" fill="#f39c12" />
      {/* Alas de hoja */}
      <path d="M28 46 Q8 28 12 50 Q8 62 24 66 L28 56 Q14 52 16 36 Z" fill="#0e5c30" opacity="0.85" />
      <path d="M14 44 Q22 38 22 52" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M12 54 Q20 50 20 62" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.5" />
      {/* Venas de hoja en alas */}
      <path d="M16 40 L22 54" stroke="#1a7040" strokeWidth="1" fill="none" opacity="0.4" />
      <path d="M62 46 Q82 28 78 50 Q82 62 66 66 L62 56 Q76 52 74 36 Z" fill="#0e5c30" opacity="0.85" />
      <path d="M74 44 Q66 38 66 52" stroke="#2ecc71" strokeWidth="1.5" fill="none" opacity="0.6" />
      {/* Vestido de hoja */}
      <path d="M26 68 Q44 82 62 68 L64 90 Q44 98 24 90 Z" fill="url(#f2dress)" />
      {/* Enredaderas en vestido */}
      <path d="M30 74 Q36 70 42 76 Q48 70 54 74 Q58 80 52 82 Q44 86 36 82 Q30 80 30 74 Z" stroke="#2ecc71" strokeWidth="1" fill="none" opacity="0.5" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="62" rx="18" ry="16" fill="url(#f2body)" />
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="11" ry="11" fill="url(#f2body)" />
      {/* Cabeza */}
      <circle cx="40" cy="40" r="18" fill="url(#f2body)" />
      {/* Cabello con flores */}
      <path d="M24 36 Q18 18 26 14 Q28 28 34 32" fill="#1a7040" opacity="0.6" />
      <path d="M56 36 Q64 18 56 14 Q54 28 48 32" fill="#1a7040" opacity="0.6" />
      {/* Florecitas en cabello */}
      <circle cx="24" cy="22" r="3.5" fill="#f1c40f" opacity="0.7" />
      <circle cx="56" cy="20" r="3" fill="#e67e22" opacity="0.7" />
      {/* Ojos */}
      <ellipse cx="33" cy="38" rx="7.5" ry="8" fill="white" opacity="0.9" />
      <ellipse cx="33" cy="38" rx="5" ry="5.5" fill="#1a7040" />
      <circle cx="33" cy="38" r="2.5" fill="#040a06" />
      <circle cx="32" cy="37" r="1" fill="white" />
      <ellipse cx="47" cy="38" rx="7" ry="7.5" fill="white" opacity="0.9" />
      <ellipse cx="47" cy="38" rx="4.5" ry="5" fill="#1a7040" />
      <circle cx="47" cy="38" r="2" fill="#040a06" />
      <circle cx="46" cy="37" r="1" fill="white" />
      {/* Mejillas rosas */}
      <ellipse cx="28" cy="44" rx="5" ry="3" fill="#e67e22" opacity="0.2" />
      <ellipse cx="52" cy="44" rx="5" ry="3" fill="#e67e22" opacity="0.2" />
      {/* Boca */}
      <path d="M30 48 Q40 55 50 48" stroke="#0e5c30" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 3: Flora Novata — guardiana de plantas, enredaderas como brazos, corona floral
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f3body" cx="40%" cy="32%">
          <stop offset="0%" stopColor="#1e8449" />
          <stop offset="100%" stopColor="#0a3320" />
        </radialGradient>
        <radialGradient id="f3aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#2ecc71" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#2ecc71" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Aura natural */}
      <circle cx="44" cy="50" r="44" fill="url(#f3aura)" />
      {/* Enredaderas como brazos */}
      <path d="M26 54 Q12 40 10 54 Q8 62 18 66" stroke="#0a3320" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M10 56 Q14 48 18 54" stroke="#1e8449" strokeWidth="2.5" fill="none" opacity="0.7" strokeLinecap="round" />
      {/* Hojas en enredadera izq */}
      <ellipse cx="12" cy="52" rx="5" ry="3" fill="#27ae60" transform="rotate(-30 12 52)" opacity="0.8" />
      <ellipse cx="8" cy="60" rx="5" ry="3" fill="#2ecc71" transform="rotate(15 8 60)" opacity="0.8" />
      <path d="M68 54 Q82 40 84 54 Q86 62 76 66" stroke="#0a3320" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M84 56 Q80 48 76 54" stroke="#1e8449" strokeWidth="2.5" fill="none" opacity="0.7" strokeLinecap="round" />
      <ellipse cx="82" cy="52" rx="5" ry="3" fill="#27ae60" transform="rotate(30 82 52)" opacity="0.8" />
      <ellipse cx="86" cy="60" rx="5" ry="3" fill="#2ecc71" transform="rotate(-15 86 60)" opacity="0.8" />
      {/* Enredaderas alrededor del cuerpo */}
      <path d="M24 70 Q32 62 44 66 Q56 62 72 68" stroke="#0a3320" strokeWidth="3" fill="none" opacity="0.6" strokeLinecap="round" />
      {/* Cola/raíz */}
      <path d="M56 82 Q68 74 66 62" stroke="#0a3320" strokeWidth="6" fill="none" strokeLinecap="round" />
      <ellipse cx="66" cy="61" rx="4" ry="6" fill="#1e8449" transform="rotate(-20 66 61)" opacity="0.6" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="22" ry="20" fill="url(#f3body)" />
      {/* Hojas en pecho */}
      <path d="M36 58 L30 46 L40 52 Z" fill="#2ecc71" opacity="0.5" />
      <path d="M52 58 L58 46 L48 52 Z" fill="#27ae60" opacity="0.5" />
      <path d="M44 56 L40 42 L50 50 Z" fill="#1e8449" opacity="0.55" />
      {/* Cuello */}
      <ellipse cx="42" cy="51" rx="12" ry="12" fill="url(#f3body)" />
      {/* Cabeza */}
      <circle cx="40" cy="40" r="19" fill="url(#f3body)" />
      {/* Corona floral */}
      {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 40 + 16 * Math.cos(rad);
        const cy = 24 + 6 * Math.sin(rad);
        const colors = ['#f1c40f', '#e74c3c', '#e67e22', '#f39c12', '#c0392b', '#f1c40f', '#e74c3c', '#e67e22', '#f39c12'];
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={3} fill={colors[i]} opacity="0.85" />
            <circle cx={cx} cy={cy} r={1.2} fill="white" opacity="0.7" />
          </g>
        );
      })}
      {/* Tallos corona */}
      <path d="M26 26 Q28 18 34 16" stroke="#1a7040" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M40 24 Q40 14 44 12" stroke="#1a7040" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M54 26 Q56 16 52 14" stroke="#1a7040" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Cabello con hojas */}
      <path d="M22 36 Q16 16 24 12 Q26 26 34 30" fill="#1a7040" opacity="0.55" />
      <path d="M58 36 Q66 16 58 12 Q56 26 48 30" fill="#1a7040" opacity="0.55" />
      {/* Ojos */}
      <ellipse cx="32" cy="38" rx="8" ry="8.5" fill="white" opacity="0.9" />
      <ellipse cx="32" cy="38" rx="5.5" ry="6" fill="#1a7040" />
      <circle cx="32" cy="38" r="2.5" fill="#040a06" />
      <circle cx="31" cy="37" r="1" fill="white" />
      <ellipse cx="48" cy="38" rx="7.5" ry="8" fill="white" opacity="0.9" />
      <ellipse cx="48" cy="38" rx="5" ry="5.5" fill="#1a7040" />
      <circle cx="48" cy="38" r="2" fill="#040a06" />
      <circle cx="47" cy="37" r="1" fill="white" />
      {/* Boca */}
      <path d="M28 50 Q40 58 52 50" stroke="#0a3320" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Patas */}
      <path d="M30 84 Q24 92 18 96 M30 84 Q26 94 20 98 M30 84 Q30 94 24 98" stroke="#0a3320" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M60 85 Q66 92 72 96 M60 85 Q64 94 70 98 M60 85 Q60 94 66 98" stroke="#0a3320" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Flora Guardiana — espíritu árbol, alas de hojas, bastón de rama, aura verde
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#27ae60" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#27ae60" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="f4body" cx="35%" cy="28%">
          <stop offset="0%" stopColor="#1e8449" />
          <stop offset="100%" stopColor="#052c18" />
        </radialGradient>
      </defs>
      {/* Aura verde */}
      <circle cx="46" cy="50" r="46" fill="url(#f4aura)" />
      {/* Hojas orbitales */}
      {[0, 40, 80, 120, 160, 200, 240, 280, 320].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 46 + 40 * Math.cos(rad);
        const cy = 50 + 40 * Math.sin(rad);
        return (
          <ellipse key={i} cx={cx} cy={cy} rx="4" ry="2.5"
            fill={i % 2 === 0 ? '#27ae60' : '#2ecc71'} opacity="0.4"
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        );
      })}
      {/* Alas de hojas extendidas */}
      <path d="M26 40 Q4 14 8 46 Q4 62 20 70 L26 57 Q10 53 12 34 Z" fill="#0a3320" opacity="0.9" />
      <path d="M8 40 Q18 34 20 48" stroke="#2ecc71" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M6 52 Q16 48 18 62" stroke="#2ecc71" strokeWidth="2" fill="none" opacity="0.6" />
      {/* Hojas en alas */}
      <ellipse cx="8" cy="36" rx="6" ry="3.5" fill="#27ae60" transform="rotate(-40 8 36)" opacity="0.6" />
      <ellipse cx="6" cy="52" rx="6" ry="3.5" fill="#1e8449" transform="rotate(-20 6 52)" opacity="0.55" />
      <path d="M68 40 Q88 14 84 46 Q88 62 72 70 L66 57 Q82 53 80 34 Z" fill="#0a3320" opacity="0.9" />
      <path d="M86 40 Q76 34 74 48" stroke="#2ecc71" strokeWidth="2" fill="none" opacity="0.7" />
      <ellipse cx="86" cy="36" rx="6" ry="3.5" fill="#27ae60" transform="rotate(40 86 36)" opacity="0.6" />
      {/* Bastón de rama */}
      <line x1="72" y1="84" x2="66" y2="28" stroke="#5d4037" strokeWidth="4" strokeLinecap="round" />
      {/* Ramas laterales */}
      <path d="M68 40 Q76 34 74 28" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M68 50 Q76 46 78 40" stroke="#5d4037" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Hojas en bastón */}
      <ellipse cx="74" cy="27" rx="5.5" ry="3.5" fill="#27ae60" transform="rotate(-20 74 27)" opacity="0.8" />
      <ellipse cx="78" cy="40" rx="5" ry="3" fill="#2ecc71" transform="rotate(10 78 40)" opacity="0.75" />
      <ellipse cx="66" cy="26" rx="5" ry="3.5" fill="#1e8449" transform="rotate(30 66 26)" opacity="0.7" />
      {/* Cola de enredadera */}
      <path d="M58 84 Q74 76 72 60 Q80 64 76 52" stroke="#0a3320" strokeWidth="7" fill="none" strokeLinecap="round" />
      <ellipse cx="76" cy="51" rx="5" ry="7" fill="#27ae60" transform="rotate(-15 76 51)" opacity="0.6" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="23" ry="21" fill="url(#f4body)" />
      {/* Hojas en pecho */}
      {[[-8, -8], [0, -10], [8, -8]].map(([dx, dy], i) => (
        <ellipse key={i} cx={44 + dx} cy={62 + dy} rx="5" ry="3"
          fill={i % 2 === 0 ? '#2ecc71' : '#27ae60'} opacity="0.5"
          transform={`rotate(${i * 30 - 30} ${44 + dx} ${62 + dy})`}
        />
      ))}
      {/* Cuello */}
      <ellipse cx="42" cy="51" rx="13" ry="13" fill="url(#f4body)" />
      {/* Cabeza */}
      <circle cx="40" cy="38" r="20" fill="url(#f4body)" />
      {/* Corona de flores y hojas */}
      {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 40 + 18 * Math.cos(rad);
        const cy = 22 + 6 * Math.sin(rad);
        const isFlower = i % 3 === 0;
        return isFlower ? (
          <g key={i}>
            <circle cx={cx} cy={cy} r={3.5} fill={['#f1c40f', '#e74c3c', '#e67e22', '#f39c12'][Math.floor(i / 3)]} opacity="0.9" />
            <circle cx={cx} cy={cy} r={1.5} fill="white" opacity="0.7" />
          </g>
        ) : (
          <ellipse key={i} cx={cx} cy={cy} rx="4" ry="2.5"
            fill="#27ae60" opacity="0.65"
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        );
      })}
      {/* Ramas de corona */}
      <path d="M26 24 Q22 12 28 8" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M40 22 Q40 10 46 7" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M54 24 Q58 12 54 8" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Ojos */}
      <ellipse cx="31" cy="36" rx="8.5" ry="9" fill="white" opacity="0.9" />
      <ellipse cx="31" cy="36" rx="6" ry="6.5" fill="#1a7040" />
      <circle cx="31" cy="36" r="2.5" fill="#040a06" />
      <circle cx="30" cy="35" r="1" fill="white" />
      <ellipse cx="49" cy="36" rx="8" ry="8.5" fill="white" opacity="0.9" />
      <ellipse cx="49" cy="36" rx="5.5" ry="6" fill="#1a7040" />
      <circle cx="49" cy="36" r="2.5" fill="#040a06" />
      <circle cx="48" cy="35" r="1" fill="white" />
      {/* Boca */}
      <path d="M27 48 Q40 57 53 48" stroke="#052c18" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Garras de raíz */}
      <path d="M28 84 Q22 92 16 96 M28 84 Q24 94 18 99 M28 84 Q28 94 22 99" stroke="#0a3320" strokeWidth="4" strokeLinecap="round" />
      <path d="M62 85 Q68 92 74 96 M62 85 Q66 94 72 99 M62 85 Q62 94 68 99" stroke="#0a3320" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Flora Maestra — anciana del bosque, árbol creciendo de espalda, hojas doradas
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" stopOpacity="0.3" />
          <stop offset="60%" stopColor="#27ae60" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#27ae60" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="f5body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="#f1c40f" />
          <stop offset="40%" stopColor="#27ae60" />
          <stop offset="100%" stopColor="#032414" />
        </radialGradient>
      </defs>
      {/* Aura otoñal */}
      <circle cx="46" cy="50" r="48" fill="url(#f5aura)" />
      {/* Hojas doradas orbitales */}
      {[0, 24, 48, 72, 96, 120, 144, 168, 192, 216, 240, 264, 288, 312, 336].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = 40 + (i % 3) * 2;
        const cx = 46 + r * Math.cos(rad);
        const cy = 50 + r * Math.sin(rad);
        const colors = ['#f1c40f', '#e67e22', '#e74c3c', '#f39c12', '#d4ac0d'];
        return (
          <ellipse key={i} cx={cx} cy={cy} rx="3.5" ry="2"
            fill={colors[i % 5]} opacity="0.45"
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        );
      })}
      {/* Árbol en espalda */}
      <path d="M40 30 Q40 10 42 2" stroke="#5d4037" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M42 18 Q34 8 28 6" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M42 12 Q50 4 54 2" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M42 24 Q30 16 24 16" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M42 20 Q54 14 60 14" stroke="#5d4037" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Hojas doradas en árbol */}
      {[[28, 5], [54, 2], [24, 14], [60, 13], [42, 1], [32, 10], [52, 9]].map(([x, y], i) => (
        <ellipse key={i} cx={x} cy={y} rx={4 + (i % 3)} ry={2.5 + (i % 2)}
          fill={i % 3 === 0 ? '#f1c40f' : i % 3 === 1 ? '#e67e22' : '#e74c3c'}
          opacity="0.75"
        />
      ))}
      {/* Alas de hojas doradas */}
      <path d="M24 42 Q4 18 6 48 Q2 66 20 74 L26 60 Q8 55 10 34 Z" fill="#0a3320" opacity="0.9" />
      <path d="M6 40 Q18 32 20 48" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M4 54 Q16 50 18 64" stroke="#e67e22" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M4 64 Q14 62 16 74" stroke="#f1c40f" strokeWidth="1.5" fill="none" opacity="0.5" />
      <ellipse cx="5" cy="38" rx="7" ry="4" fill="#f1c40f" transform="rotate(-35 5 38)" opacity="0.55" />
      <ellipse cx="3" cy="54" rx="7" ry="4" fill="#e67e22" transform="rotate(-15 3 54)" opacity="0.5" />
      <path d="M68 42 Q88 18 86 48 Q90 66 72 74 L66 60 Q84 55 82 34 Z" fill="#0a3320" opacity="0.9" />
      <path d="M88 40 Q76 32 74 48" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.7" />
      <ellipse cx="89" cy="38" rx="7" ry="4" fill="#f1c40f" transform="rotate(35 89 38)" opacity="0.55" />
      {/* Cola con raíces profundas */}
      <path d="M60 86 Q80 78 78 62 Q88 66 84 54 Q92 58 88 46" stroke="#032414" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M60 86 Q80 78 78 62 Q88 66 84 54" stroke="#27ae60" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.5" />
      {/* Cuerpo */}
      <ellipse cx="44" cy="66" rx="24" ry="22" fill="url(#f5body)" />
      {/* Patrón de hojas doradas en cuerpo */}
      {[0, 1, 2, 3].map((row) =>
        [-1, 0, 1].map((col) => (
          <ellipse key={`${row}-${col}`}
            cx={44 + col * 8 - (row % 2) * 4}
            cy={57 + row * 7}
            rx="3.5" ry="2.5"
            fill={row < 2 ? '#f1c40f' : '#e67e22'}
            opacity="0.4"
            transform={`rotate(${col * 10} ${44 + col * 8} ${57 + row * 7})`}
          />
        ))
      )}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="14" ry="14" fill="url(#f5body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="21" fill="url(#f5body)" />
      {/* Cabello dorado */}
      <path d="M20 32 Q12 10 22 6 Q24 20 32 26" fill="#f1c40f" opacity="0.6" />
      <path d="M60 32 Q70 10 60 6 Q58 20 50 26" fill="#f1c40f" opacity="0.6" />
      <path d="M20 42 Q10 26 12 10" fill="#e67e22" opacity="0.4" />
      {/* Corona otoñal */}
      <path d="M24 22 Q22 8 30 6" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M36 20 Q36 4 42 2" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M50 22 Q52 6 48 4" stroke="#5d4037" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Flores y hojas de corona */}
      {[[30, 5], [42, 2], [48, 4], [24, 8], [56, 8]].map(([cx, cy], i) => (
        <g key={i}>
          <circle cx={cx} cy={cy} r={3.5} fill={i % 2 === 0 ? '#f1c40f' : '#e74c3c'} opacity="0.85" />
          <circle cx={cx} cy={cy} r={1.5} fill="white" opacity="0.7" />
        </g>
      ))}
      {/* Ojos dorados-verdes */}
      <ellipse cx="30" cy="33" rx="9" ry="9.5" fill="white" opacity="0.95" />
      <ellipse cx="30" cy="33" rx="6" ry="6.5" fill="#1e8449" />
      <circle cx="30" cy="33" r="3" fill="#f1c40f" opacity="0.7" />
      <circle cx="30" cy="33" r="2" fill="#040a06" />
      <circle cx="29" cy="32" r="0.8" fill="white" />
      <ellipse cx="50" cy="33" rx="8.5" ry="9" fill="white" opacity="0.95" />
      <ellipse cx="50" cy="33" rx="5.5" ry="6" fill="#1e8449" />
      <circle cx="50" cy="33" r="3" fill="#f1c40f" opacity="0.7" />
      <circle cx="50" cy="33" r="2" fill="#040a06" />
      <circle cx="49" cy="32" r="0.8" fill="white" />
      {/* Boca */}
      <path d="M25 46 Q40 56 55 46" stroke="#032414" strokeWidth="2.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Flora Legendaria — Guardiana de Gaia, árbol colosal, corona de flores eternas
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="f6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" stopOpacity="0.5" />
          <stop offset="40%" stopColor="#27ae60" stopOpacity="0.25" />
          <stop offset="80%" stopColor="#e74c3c" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#27ae60" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="f6body" cx="28%" cy="22%">
          <stop offset="0%" stopColor="#fffde7" />
          <stop offset="30%" stopColor="#f1c40f" />
          <stop offset="70%" stopColor="#1e8449" />
          <stop offset="100%" stopColor="#021a0e" />
        </radialGradient>
        <linearGradient id="f6trunk" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f1c40f" />
          <stop offset="100%" stopColor="#5d4037" />
        </linearGradient>
      </defs>
      {/* Aura legendaria */}
      <circle cx="48" cy="50" r="50" fill="url(#f6aura)" />
      <circle cx="48" cy="50" r="44" fill="none" stroke="#f1c40f" strokeWidth="0.5" opacity="0.4" />
      <circle cx="48" cy="50" r="40" fill="none" stroke="#27ae60" strokeWidth="0.5" opacity="0.3" />
      {/* Hojas eternas orbitales */}
      {[0, 12, 24, 36, 48, 60, 72, 84, 96, 108, 120, 132, 144, 156, 168, 180, 192, 204, 216, 228, 240, 252, 264, 276, 288, 300, 312, 324, 336, 348].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = i % 3 === 0 ? 43 : 40;
        const cx = 48 + r * Math.cos(rad);
        const cy = 50 + r * Math.sin(rad);
        const colors = ['#f1c40f', '#e74c3c', '#27ae60', '#e67e22', '#9b59b6', '#2ecc71'];
        return (
          <ellipse key={i} cx={cx} cy={cy} rx={i % 3 === 0 ? 4 : 2.5} ry={i % 3 === 0 ? 2.5 : 1.5}
            fill={colors[i % 6]} opacity={0.4 + (i % 3) * 0.08}
            transform={`rotate(${angle} ${cx} ${cy})`}
          />
        );
      })}
      {/* Árbol colosal en espalda */}
      <path d="M38 28 Q38 4 40 -8" stroke="url(#f6trunk)" strokeWidth="7" fill="none" strokeLinecap="round" />
      {/* Ramas principales */}
      <path d="M40 10 Q26 -4 16 -4" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M40 6 Q54 -6 64 -2" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M40 18 Q22 6 14 8" stroke="url(#f6trunk)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 16 Q58 6 66 8" stroke="url(#f6trunk)" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M40 22 Q28 16 22 18" stroke="url(#f6trunk)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M40 22 Q52 16 58 18" stroke="url(#f6trunk)" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Hojas colosales en árbol */}
      {[[16, -4], [64, -2], [14, 8], [66, 8], [22, 18], [58, 18], [40, -8], [30, 4], [50, 4]].map(([x, y], i) => {
        const colors = ['#f1c40f', '#27ae60', '#e67e22', '#2ecc71', '#f39c12', '#e74c3c'];
        return (
          <ellipse key={i} cx={x} cy={y} rx={5 + i % 3} ry={3.5 + i % 2}
            fill={colors[i % 6]} opacity={0.7 + (i % 3) * 0.05}
          />
        );
      })}
      {/* Alas de bosque legendarias */}
      <path d="M22 40 Q-2 10 2 48 Q-2 68 18 78 L24 62 Q6 56 10 32 Z" fill="#021a0e" />
      <path d="M0 38 Q14 30 18 50" stroke="#f1c40f" strokeWidth="2.5" fill="none" opacity="0.8" />
      <path d="M-2 52 Q12 48 16 66" stroke="#27ae60" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M-2 64 Q10 62 14 76" stroke="#f1c40f" strokeWidth="2" fill="none" opacity="0.6" />
      <ellipse cx="0" cy="34" rx="8" ry="4.5" fill="#f1c40f" transform="rotate(-35 0 34)" opacity="0.6" />
      <ellipse cx="-2" cy="52" rx="8" ry="4.5" fill="#27ae60" transform="rotate(-15 -2 52)" opacity="0.55" />
      <path d="M74 40 Q98 10 94 48 Q98 68 78 78 L72 62 Q90 56 86 32 Z" fill="#021a0e" />
      <path d="M96 38 Q82 30 78 50" stroke="#f1c40f" strokeWidth="2.5" fill="none" opacity="0.8" />
      <ellipse cx="96" cy="34" rx="8" ry="4.5" fill="#f1c40f" transform="rotate(35 96 34)" opacity="0.6" />
      {/* Cola de Gaia */}
      <path d="M60 88 L80 70 L70 70 L88 50 L78 50 L96 30" stroke="#021a0e" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M60 88 L80 70 L70 70 L88 50 L78 50 L96 30" stroke="#27ae60" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      <path d="M61 88 L81 70 L71 70 L89 50 L79 50 L97 30" stroke="#f1c40f" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.6" />
      {/* Cuerpo dorado-verde */}
      <ellipse cx="44" cy="66" rx="26" ry="24" fill="url(#f6body)" />
      {/* Hojas eternas en cuerpo */}
      {[0, 1, 2, 3].map((row) =>
        [-1, 0, 1].map((col) => (
          <ellipse key={`${row}-${col}`}
            cx={44 + col * 9 - (row % 2) * 4.5}
            cy={54 + row * 8}
            rx="4.5" ry="3"
            fill={row < 2 ? '#f1c40f' : '#27ae60'}
            opacity="0.45"
            transform={`rotate(${col * 15 - 7} ${44 + col * 9} ${54 + row * 8})`}
          />
        ))
      )}
      {/* Cuello */}
      <ellipse cx="42" cy="50" rx="16" ry="16" fill="url(#f6body)" />
      {/* Cabeza */}
      <circle cx="40" cy="36" r="22" fill="url(#f6body)" />
      {/* Cabello de oro y hojas */}
      <path d="M18 32 Q8 8 20 4 Q22 18 32 24" fill="#f1c40f" opacity="0.7" />
      <path d="M62 32 Q74 8 62 4 Q60 18 50 24" fill="#f1c40f" opacity="0.7" />
      <path d="M18 44 Q6 26 8 6" fill="#e67e22" opacity="0.5" />
      {/* Corona de flores eternas */}
      <path d="M22 20 Q20 4 28 2" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M34 18 Q34 2 40 0" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M50 18 Q52 2 48 0" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M60 20 Q64 4 58 2" stroke="url(#f6trunk)" strokeWidth="4" fill="none" strokeLinecap="round" />
      {/* Flores eternas en corona */}
      {[{cx: 28, cy: 1, colors: ['#e74c3c', '#f39c12', '#f1c40f']},
        {cx: 40, cy: -1, colors: ['#f1c40f', '#e67e22', 'white']},
        {cx: 48, cy: -2, colors: ['#9b59b6', '#c39bd3', 'white']},
        {cx: 58, cy: 1, colors: ['#27ae60', '#2ecc71', 'white']}
      ].map((flower, i) => (
        <g key={i}>
          {[0, 60, 120, 180, 240, 300].map((angle, j) => {
            const rad = (angle * Math.PI) / 180;
            return <ellipse key={j} cx={flower.cx + 5 * Math.cos(rad)} cy={flower.cy + 5 * Math.sin(rad)} rx="3" ry="2"
              fill={flower.colors[j % 3]} opacity="0.85"
              transform={`rotate(${angle} ${flower.cx + 5 * Math.cos(rad)} ${flower.cy + 5 * Math.sin(rad)})`}
            />;
          })}
          <circle cx={flower.cx} cy={flower.cy} r={3.5} fill={flower.colors[1]} />
          <circle cx={flower.cx} cy={flower.cy} r={1.5} fill="white" opacity="0.8" />
        </g>
      ))}
      {/* Ojos de Gaia */}
      <ellipse cx="28" cy="33" rx="10" ry="10.5" fill="white" opacity="0.95" />
      <ellipse cx="28" cy="33" rx="7" ry="7.5" fill="#1e8449" />
      <circle cx="28" cy="33" r="4" fill="#f1c40f" opacity="0.8" />
      <circle cx="28" cy="33" r="2" fill="#040a06" />
      <circle cx="27" cy="32" r="0.8" fill="white" />
      <circle cx="30" cy="31" r="0.6" fill="white" opacity="0.7" />
      <ellipse cx="52" cy="33" rx="9.5" ry="10" fill="white" opacity="0.95" />
      <ellipse cx="52" cy="33" rx="6.5" ry="7" fill="#1e8449" />
      <circle cx="52" cy="33" r="3.5" fill="#f1c40f" opacity="0.8" />
      <circle cx="52" cy="33" r="2" fill="#040a06" />
      <circle cx="51" cy="32" r="0.8" fill="white" />
      {/* Boca */}
      <path d="M24 48 Q40 60 56 48" stroke="#021a0e" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M30 52 L28 61" stroke="#f1c40f" strokeWidth="3" strokeLinecap="round" />
      <path d="M40 55 L38 64" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M50 52 L48 61" stroke="#f1c40f" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),
};
