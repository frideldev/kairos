import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// IGNIS — Dragón de Fuego  🔥
// Paleta: rojo oscuro → naranja dorado → legendario oro
// ─────────────────────────────────────────────
export const IgnisSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Brasa Dormida — huevo rojo oscuro con grietas naranja
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig0bg" cx="50%" cy="60%">
          <stop offset="0%" stopColor="#7a1a1a" />
          <stop offset="100%" stopColor="#3d0a0a" />
        </radialGradient>
        <radialGradient id="ig0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#ff6b00" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#ff6b00" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Huevo */}
      <ellipse cx="50" cy="57" rx="28" ry="35" fill="url(#ig0bg)" />
      {/* Brillo interior pulsante */}
      <ellipse cx="50" cy="57" rx="14" ry="18" fill="url(#ig0glow)" />
      {/* Grietas */}
      <path d="M44 32 L49 52 L41 63" stroke="#ff6b00" strokeWidth="1.8" fill="none" opacity="0.85" strokeLinecap="round" />
      <path d="M56 38 L53 55 L60 66" stroke="#ff8c00" strokeWidth="1.4" fill="none" opacity="0.65" strokeLinecap="round" />
      <path d="M48 62 L43 72" stroke="#ff6b00" strokeWidth="1.2" fill="none" opacity="0.5" strokeLinecap="round" />
      {/* Lustre en punta */}
      <ellipse cx="42" cy="35" rx="4" ry="5" fill="white" opacity="0.07" transform="rotate(-20 42 35)" />
    </svg>
  ),

  // Fase 1: Ignicito — lagartija bebé roja, ojos grandes, llama en cola
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig1body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#e74c3c" />
          <stop offset="100%" stopColor="#c0392b" />
        </radialGradient>
      </defs>
      {/* Cola con llama */}
      <path d="M62 72 Q75 65 72 55 Q80 58 74 50 Q82 52 76 44" stroke="#e67e22" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="76" cy="43" rx="5" ry="7" fill="#f39c12" opacity="0.8" />
      <ellipse cx="76" cy="41" rx="3" ry="5" fill="#ffeb3b" opacity="0.7" />
      {/* Cuerpo */}
      <ellipse cx="48" cy="65" rx="18" ry="14" fill="url(#ig1body)" />
      {/* Cabeza */}
      <circle cx="38" cy="52" r="15" fill="url(#ig1body)" />
      {/* Patas */}
      <ellipse cx="35" cy="77" rx="7" ry="4" fill="#c0392b" transform="rotate(-15 35 77)" />
      <ellipse cx="58" cy="78" rx="7" ry="4" fill="#c0392b" transform="rotate(15 58 78)" />
      {/* Ojos grandes */}
      <circle cx="32" cy="50" r="6" fill="white" />
      <circle cx="32" cy="50" r="4" fill="#f39c12" />
      <circle cx="32" cy="50" r="2" fill="#1a0000" />
      <circle cx="31" cy="49" r="0.8" fill="white" />
      {/* Pupila derecha */}
      <circle cx="43" cy="50" r="5" fill="white" />
      <circle cx="43" cy="50" r="3.5" fill="#f39c12" />
      <circle cx="43" cy="50" r="2" fill="#1a0000" />
      <circle cx="42" cy="49" r="0.7" fill="white" />
      {/* Fosa nasal */}
      <circle cx="35" cy="57" r="1.5" fill="#8b0000" opacity="0.6" />
      {/* Boca */}
      <path d="M30 60 Q38 63 45 60" stroke="#8b0000" strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </svg>
  ),

  // Fase 2: Dragonillo — dragón pequeño con alas embrionarias, llamas en hombros
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig2body" cx="50%" cy="40%">
          <stop offset="0%" stopColor="#e74c3c" />
          <stop offset="100%" stopColor="#a93226" />
        </radialGradient>
      </defs>
      {/* Alas embrionarias */}
      <path d="M32 45 Q15 30 20 50 Q15 55 28 55" fill="#c0392b" opacity="0.7" />
      <path d="M62 45 Q78 30 74 50 Q79 55 66 55" fill="#c0392b" opacity="0.7" />
      {/* Llamas en hombros */}
      <ellipse cx="28" cy="42" rx="5" ry="8" fill="#e67e22" opacity="0.9" />
      <ellipse cx="28" cy="40" rx="3" ry="5" fill="#f1c40f" opacity="0.8" />
      <ellipse cx="66" cy="42" rx="5" ry="8" fill="#e67e22" opacity="0.9" />
      <ellipse cx="66" cy="40" rx="3" ry="5" fill="#f1c40f" opacity="0.8" />
      {/* Cola */}
      <path d="M58 75 Q72 70 68 58" stroke="#a93226" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* Cuerpo */}
      <ellipse cx="47" cy="65" rx="18" ry="16" fill="url(#ig2body)" />
      {/* Cuello */}
      <ellipse cx="44" cy="52" rx="10" ry="10" fill="url(#ig2body)" />
      {/* Cabeza */}
      <circle cx="42" cy="42" r="16" fill="url(#ig2body)" />
      {/* Cuernitos */}
      <path d="M36 28 Q33 18 37 14" stroke="#8b0000" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M48 27 Q51 17 47 13" stroke="#8b0000" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Ojos */}
      <ellipse cx="36" cy="40" rx="6" ry="6.5" fill="#f39c12" />
      <circle cx="36" cy="40" r="3.5" fill="#1a0000" />
      <circle cx="35" cy="39" r="1" fill="white" />
      <ellipse cx="48" cy="40" rx="6" ry="6.5" fill="#f39c12" />
      <circle cx="48" cy="40" r="3.5" fill="#1a0000" />
      <circle cx="47" cy="39" r="1" fill="white" />
      {/* Boca con dientecillo */}
      <path d="M34 51 Q42 56 50 51" stroke="#8b0000" strokeWidth="1.8" fill="none" />
      <path d="M40 53 L40 57" stroke="white" strokeWidth="2" strokeLinecap="round" />
      {/* Patas */}
      <ellipse cx="33" cy="79" rx="8" ry="5" fill="#a93226" transform="rotate(-10 33 79)" />
      <ellipse cx="60" cy="80" rx="8" ry="5" fill="#a93226" transform="rotate(10 60 80)" />
    </svg>
  ),

  // Fase 3: Ignis Novato — dragón con alas semi-abiertas, cuernos bifurcados, llama en pecho
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig3body" cx="40%" cy="40%">
          <stop offset="0%" stopColor="#e74c3c" />
          <stop offset="100%" stopColor="#922b21" />
        </radialGradient>
        <radialGradient id="ig3chest" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" />
          <stop offset="100%" stopColor="#e67e22" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Alas semi-abiertas */}
      <path d="M28 40 Q5 20 8 48 Q5 58 25 60 L30 52 Q18 48 20 38 Z" fill="#c0392b" opacity="0.85" />
      <path d="M66 40 Q88 20 86 48 Q89 58 70 60 L65 52 Q76 48 74 38 Z" fill="#c0392b" opacity="0.85" />
      {/* Membrana ala detalle */}
      <path d="M8 48 Q15 44 20 50" stroke="#922b21" strokeWidth="1" fill="none" opacity="0.5" />
      <path d="M86 48 Q79 44 74 50" stroke="#922b21" strokeWidth="1" fill="none" opacity="0.5" />
      {/* Cola con espina */}
      <path d="M60 80 Q78 72 75 58 Q82 60 78 52" stroke="#922b21" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M78 52 L83 45" stroke="#e74c3c" strokeWidth="3" strokeLinecap="round" />
      {/* Cuerpo */}
      <ellipse cx="47" cy="68" rx="20" ry="18" fill="url(#ig3body)" />
      {/* Llama en pecho */}
      <ellipse cx="47" cy="60" rx="10" ry="14" fill="url(#ig3chest)" />
      <ellipse cx="47" cy="58" rx="6" ry="9" fill="#f39c12" opacity="0.6" />
      {/* Cuello */}
      <ellipse cx="45" cy="52" rx="11" ry="11" fill="url(#ig3body)" />
      {/* Cabeza */}
      <circle cx="44" cy="40" r="17" fill="url(#ig3body)" />
      {/* Cuernos bifurcados */}
      <path d="M36 24 Q31 12 35 7" stroke="#7b241c" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M35 7 Q30 2 32 -2" stroke="#7b241c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M35 7 Q40 3 38 -1" stroke="#7b241c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M52 23 Q57 11 53 6" stroke="#7b241c" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      <path d="M53 6 Q48 1 50 -3" stroke="#7b241c" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M53 6 Q58 2 56 -2" stroke="#7b241c" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Ojos */}
      <ellipse cx="37" cy="38" rx="7" ry="7.5" fill="#e67e22" />
      <circle cx="37" cy="38" r="4.5" fill="#0a0000" />
      <circle cx="36" cy="37" r="1.5" fill="white" />
      <ellipse cx="51" cy="38" rx="7" ry="7.5" fill="#e67e22" />
      <circle cx="51" cy="38" r="4.5" fill="#0a0000" />
      <circle cx="50" cy="37" r="1.5" fill="white" />
      {/* Fauces */}
      <path d="M35 51 Q44 57 53 51" stroke="#7b241c" strokeWidth="2" fill="none" />
      {/* Patas */}
      <path d="M30 82 Q25 90 22 93" stroke="#922b21" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M22 93 L17 97 M22 93 L22 98 M22 93 L27 97" stroke="#922b21" strokeWidth="3" strokeLinecap="round" />
      <path d="M62 83 Q68 90 71 94" stroke="#922b21" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M71 94 L66 98 M71 94 L71 99 M71 94 L76 98" stroke="#922b21" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Ignis Guardián — dragón adulto, alas extendidas, corona de fuego, aura naranja
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#e67e22" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#e67e22" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ig4body" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#d35400" />
          <stop offset="100%" stopColor="#7b241c" />
        </radialGradient>
      </defs>
      {/* Aura */}
      <circle cx="48" cy="52" r="46" fill="url(#ig4aura)" />
      {/* Alas extendidas */}
      <path d="M28 38 Q2 8 5 42 Q2 58 22 65 L28 55 Q12 52 15 35 Z" fill="#a93226" />
      <path d="M10 35 Q20 32 26 42" stroke="#7b241c" strokeWidth="1.2" fill="none" opacity="0.6" />
      <path d="M9 42 Q18 40 22 50" stroke="#7b241c" strokeWidth="1.2" fill="none" opacity="0.5" />
      <path d="M68 38 Q94 8 91 42 Q94 58 74 65 L68 55 Q83 52 80 35 Z" fill="#a93226" />
      <path d="M86 35 Q76 32 70 42" stroke="#7b241c" strokeWidth="1.2" fill="none" opacity="0.6" />
      {/* Cola con llamas */}
      <path d="M62 82 Q82 74 80 60 Q88 63 84 53 Q90 55 86 46" stroke="#7b241c" strokeWidth="7" fill="none" strokeLinecap="round" />
      <ellipse cx="86" cy="45" rx="5" ry="8" fill="#e67e22" />
      <ellipse cx="86" cy="42" rx="3" ry="5" fill="#f1c40f" />
      {/* Cuerpo con escamas */}
      <ellipse cx="47" cy="68" rx="22" ry="20" fill="url(#ig4body)" />
      <path d="M36 60 Q47 55 58 60" stroke="#f39c12" strokeWidth="1" fill="none" opacity="0.4" />
      <path d="M34 66 Q47 61 60 66" stroke="#f39c12" strokeWidth="1" fill="none" opacity="0.4" />
      {/* Llama en pecho */}
      <ellipse cx="47" cy="62" rx="8" ry="11" fill="#f39c12" opacity="0.5" />
      <ellipse cx="47" cy="60" rx="5" ry="7" fill="#f1c40f" opacity="0.6" />
      {/* Cuello */}
      <ellipse cx="45" cy="51" rx="12" ry="12" fill="url(#ig4body)" />
      {/* Cabeza */}
      <circle cx="44" cy="38" r="18" fill="url(#ig4body)" />
      {/* Corona de fuego */}
      <path d="M30 22 Q34 10 40 16 Q38 8 46 12 Q44 4 52 10 Q50 4 57 9 Q53 16 56 22" fill="#e67e22" opacity="0.9" />
      <path d="M33 22 Q36 13 41 18 Q40 10 47 15 Q46 7 53 13 Q50 7 56 11" fill="#f1c40f" opacity="0.8" />
      {/* Cuernos */}
      <path d="M34 22 Q28 10 32 5" stroke="#7b241c" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M32 5 Q27 0 29 -4" stroke="#7b241c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M32 5 Q37 1 35 -3" stroke="#7b241c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M54 21 Q60 9 56 4" stroke="#7b241c" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M56 4 Q51 -1 53 -5" stroke="#7b241c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M56 4 Q61 0 59 -4" stroke="#7b241c" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* Ojos de fuego */}
      <ellipse cx="36" cy="36" rx="7.5" ry="8" fill="#f39c12" />
      <ellipse cx="36" cy="36" rx="4.5" ry="5" fill="#ff4500" />
      <circle cx="36" cy="36" r="2.5" fill="#0a0000" />
      <circle cx="35" cy="35" r="1" fill="white" />
      <ellipse cx="52" cy="36" rx="7.5" ry="8" fill="#f39c12" />
      <ellipse cx="52" cy="36" rx="4.5" ry="5" fill="#ff4500" />
      <circle cx="52" cy="36" r="2.5" fill="#0a0000" />
      <circle cx="51" cy="35" r="1" fill="white" />
      {/* Fauces con dientes */}
      <path d="M32 50 Q44 58 56 50" stroke="#7b241c" strokeWidth="2" fill="none" />
      <path d="M38 53 L38 58" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M44 55 L44 60" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M50 53 L50 58" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      {/* Garras */}
      <path d="M28 84 Q22 92 18 96 M28 84 Q24 94 20 99 M28 84 Q28 94 25 99" stroke="#7b241c" strokeWidth="3" strokeLinecap="round" />
      <path d="M64 85 Q70 92 74 96 M64 85 Q68 94 72 99 M64 85 Q64 94 67 99" stroke="#7b241c" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Ignis Forjado — dragón mayor, escamas doradas, ojos de brasa, envuelto en llamas
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f39c12" stopOpacity="0.4" />
          <stop offset="80%" stopColor="#e74c3c" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#e74c3c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ig5body" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#e67e22" />
          <stop offset="100%" stopColor="#6e2410" />
        </radialGradient>
      </defs>
      {/* Aura de llamas extendida */}
      <circle cx="48" cy="52" r="48" fill="url(#ig5aura)" />
      {/* Llamas circundantes */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 48 + 38 * Math.cos(rad);
        const cy = 52 + 38 * Math.sin(rad);
        return (
          <ellipse key={i} cx={cx} cy={cy} rx="4" ry="7"
            fill={i % 2 === 0 ? '#e67e22' : '#f1c40f'}
            opacity="0.5"
            transform={`rotate(${angle + 90} ${cx} ${cy})`}
          />
        );
      })}
      {/* Alas grandes con escamas doradas */}
      <path d="M26 36 Q-2 4 2 44 Q-1 62 20 70 L27 58 Q10 54 12 32 Z" fill="#922b21" />
      <path d="M5 40 Q14 36 20 48" stroke="#f39c12" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M4 50 Q13 47 18 58" stroke="#f39c12" strokeWidth="1.5" fill="none" opacity="0.4" />
      <path d="M70 36 Q98 4 94 44 Q97 62 76 70 L69 58 Q86 54 84 32 Z" fill="#922b21" />
      {/* Cola llameante */}
      <path d="M63 84 Q85 76 83 60 Q92 64 88 52 Q96 55 92 44" stroke="#6e2410" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M88 52 Q92 45 94 38 Q98 42 96 36" stroke="#e67e22" strokeWidth="4" fill="none" strokeLinecap="round" />
      <ellipse cx="95" cy="35" rx="5" ry="9" fill="#f1c40f" opacity="0.85" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="68" rx="24" ry="22" fill="url(#ig5body)" />
      {/* Escamas doradas en pecho */}
      {[0, 1, 2].map((row) =>
        [-1, 0, 1].map((col) => (
          <ellipse key={`${row}-${col}`}
            cx={47 + col * 8 - (row % 2) * 4}
            cy={58 + row * 7}
            rx="3.5" ry="2.5"
            fill="#f39c12"
            opacity="0.5"
            transform={`rotate(${col * 5} ${47 + col * 8} ${58 + row * 7})`}
          />
        ))
      )}
      {/* Cuello */}
      <ellipse cx="44" cy="50" rx="13" ry="13" fill="url(#ig5body)" />
      {/* Cabeza */}
      <circle cx="43" cy="36" r="20" fill="url(#ig5body)" />
      {/* Escamas en cabeza */}
      <path d="M35 28 Q43 24 51 28" stroke="#f39c12" strokeWidth="1" fill="none" opacity="0.5" />
      <path d="M32 34 Q43 30 54 34" stroke="#f39c12" strokeWidth="1" fill="none" opacity="0.4" />
      {/* Corona llameante */}
      <path d="M27 20 Q32 5 40 14 Q37 4 47 10 Q44 2 54 8 Q51 2 59 7 Q55 16 58 22" fill="#e67e22" />
      <path d="M30 20 Q34 8 41 16 Q39 6 48 13 Q46 4 55 11 Q52 5 58 9" fill="#f1c40f" opacity="0.9" />
      <path d="M33 20 Q36 11 42 17 Q41 8 49 14" fill="#fffde7" opacity="0.6" />
      {/* Cuernos dorados */}
      <path d="M32 20 Q25 7 29 2" stroke="#f39c12" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M29 2 Q23 -4 25 -8" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M29 2 Q35 -3 33 -7" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M54 19 Q61 6 57 1" stroke="#f39c12" strokeWidth="4.5" fill="none" strokeLinecap="round" />
      <path d="M57 1 Q52 -5 54 -9" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M57 1 Q63 -3 61 -7" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Ojos de brasa */}
      <ellipse cx="35" cy="34" rx="8" ry="8.5" fill="#ff8c00" />
      <ellipse cx="35" cy="34" rx="5" ry="5.5" fill="#ff4500" />
      <circle cx="35" cy="34" r="2.5" fill="#0a0000" />
      <circle cx="34" cy="33" r="1" fill="white" />
      <ellipse cx="51" cy="34" rx="8" ry="8.5" fill="#ff8c00" />
      <ellipse cx="51" cy="34" rx="5" ry="5.5" fill="#ff4500" />
      <circle cx="51" cy="34" r="2.5" fill="#0a0000" />
      <circle cx="50" cy="33" r="1" fill="white" />
      {/* Fauces poderosas */}
      <path d="M29 49 Q43 59 57 49" stroke="#6e2410" strokeWidth="2.5" fill="none" />
      <path d="M35 53 L35 59" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M43 56 L43 62" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M51 53 L51 59" stroke="white" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Ignis Legendario — dragón colosal, alas en llamas, corona dorada, aura de phoenix
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="ig6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" stopOpacity="0.5" />
          <stop offset="50%" stopColor="#e74c3c" stopOpacity="0.25" />
          <stop offset="100%" stopColor="#e74c3c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="ig6body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="#f39c12" />
          <stop offset="60%" stopColor="#d35400" />
          <stop offset="100%" stopColor="#4a1010" />
        </radialGradient>
        <radialGradient id="ig6gold" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#f1c40f" />
          <stop offset="100%" stopColor="#e67e22" />
        </radialGradient>
      </defs>
      {/* Aura legendaria multi-capa */}
      <circle cx="48" cy="52" r="50" fill="url(#ig6aura)" />
      <circle cx="48" cy="52" r="44" fill="none" stroke="#f39c12" strokeWidth="0.5" opacity="0.4" />
      <circle cx="48" cy="52" r="40" fill="none" stroke="#f1c40f" strokeWidth="0.5" opacity="0.3" />
      {/* Llamas orbitales */}
      {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = i % 3 === 0 ? 44 : 41;
        const cx = 48 + r * Math.cos(rad);
        const cy = 52 + r * Math.sin(rad);
        return (
          <ellipse key={i} cx={cx} cy={cy}
            rx={i % 2 === 0 ? 3 : 2} ry={i % 2 === 0 ? 6 : 4}
            fill={i % 3 === 0 ? '#f1c40f' : '#e67e22'}
            opacity={0.4 + (i % 3) * 0.1}
            transform={`rotate(${angle + 90} ${cx} ${cy})`}
          />
        );
      })}
      {/* Alas en llamas */}
      <path d="M24 34 Q-4 0 0 40 Q-4 62 18 72 L25 58 Q8 54 10 30 Z" fill="#a93226" />
      <path d="M0 36 Q10 32 18 46" stroke="#f39c12" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M-2 48 Q8 44 16 58" stroke="#f39c12" strokeWidth="2" fill="none" opacity="0.5" />
      {/* Llamas en punta de alas */}
      <path d="M0 26 Q-4 12 4 8 Q2 0 10 5" fill="#e67e22" opacity="0.8" />
      <path d="M2 26 Q-1 14 6 10 Q5 4 11 8" fill="#f1c40f" opacity="0.7" />
      <path d="M72 34 Q100 0 96 40 Q100 62 78 72 L71 58 Q88 54 86 30 Z" fill="#a93226" />
      <path d="M96 28 Q92 12 84 8 Q86 0 78 5" fill="#e67e22" opacity="0.8" />
      {/* Cuerpo dorado */}
      <ellipse cx="46" cy="68" rx="25" ry="23" fill="url(#ig6body)" />
      {/* Escamas de oro */}
      {[0, 1, 2, 3].map((row) =>
        [-1, 0, 1].map((col) => (
          <ellipse key={`${row}-${col}`}
            cx={47 + col * 8 - (row % 2) * 4}
            cy={54 + row * 7}
            rx="4" ry="3"
            fill="url(#ig6gold)"
            opacity="0.55"
          />
        ))
      )}
      {/* Cuello */}
      <ellipse cx="44" cy="49" rx="14" ry="14" fill="url(#ig6body)" />
      {/* Cabeza */}
      <circle cx="43" cy="34" r="21" fill="url(#ig6body)" />
      {/* Escamas faciales doradas */}
      <path d="M34 26 Q43 22 52 26" stroke="#f39c12" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M30 32 Q43 28 56 32" stroke="#f39c12" strokeWidth="1.2" fill="none" opacity="0.5" />
      {/* Corona imperial dorada */}
      <path d="M24 18 Q30 2 40 12 Q36 1 48 8 Q44 -1 56 6 Q52 0 62 4 Q58 14 60 20" fill="url(#ig6gold)" />
      <path d="M27 18 Q32 5 41 14 Q38 3 49 10 Q46 1 57 9 Q53 3 61 8" fill="#fffde7" opacity="0.8" />
      {/* Gemas en corona */}
      <circle cx="38" cy="8" r="2.5" fill="#e74c3c" />
      <circle cx="47" cy="4" r="3" fill="#f1c40f" />
      <circle cx="56" cy="7" r="2.5" fill="#e74c3c" />
      {/* Cuernos legendarios */}
      <path d="M30 18 Q22 4 26 -2" stroke="url(#ig6gold)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M26 -2 Q20 -8 22 -13" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M26 -2 Q32 -7 30 -12" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M26 -2 Q22 -13 28 -15" stroke="#f1c40f" strokeWidth="2" fill="none" strokeLinecap="round" />
      <path d="M56 17 Q64 3 60 -3" stroke="url(#ig6gold)" strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M60 -3 Q54 -9 56 -14" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M60 -3 Q66 -8 64 -13" stroke="#f39c12" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* Ojos de phoenix */}
      <ellipse cx="34" cy="32" rx="8.5" ry="9" fill="#f1c40f" />
      <ellipse cx="34" cy="32" rx="5.5" ry="6" fill="#ff6600" />
      <circle cx="34" cy="32" r="3" fill="#0a0000" />
      <circle cx="33" cy="31" r="1.2" fill="white" />
      {/* Brillo adicional */}
      <circle cx="36" cy="30" r="0.8" fill="white" opacity="0.8" />
      <ellipse cx="52" cy="32" rx="8.5" ry="9" fill="#f1c40f" />
      <ellipse cx="52" cy="32" rx="5.5" ry="6" fill="#ff6600" />
      <circle cx="52" cy="32" r="3" fill="#0a0000" />
      <circle cx="51" cy="31" r="1.2" fill="white" />
      <circle cx="54" cy="30" r="0.8" fill="white" opacity="0.8" />
      {/* Fauces legendarias */}
      <path d="M27 47 Q43 59 59 47" stroke="#4a1010" strokeWidth="3" fill="none" />
      <path d="M33 51 L33 58" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M43 55 L43 63" stroke="white" strokeWidth="3" strokeLinecap="round" />
      <path d="M53 51 L53 58" stroke="white" strokeWidth="3" strokeLinecap="round" />
      {/* Garras legendarias */}
      <path d="M26 84 Q20 94 14 98 M26 84 Q22 96 16 101 M26 84 Q26 96 20 101 M26 84 Q30 96 24 101" stroke="#f39c12" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M64 85 Q70 94 76 98 M64 85 Q68 96 74 101 M64 85 Q64 96 70 101 M64 85 Q60 96 66 101" stroke="#f39c12" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  ),
};
