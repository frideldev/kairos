import type { JSX } from 'react';
import type { GuardianPhase } from '../utils';

// ─────────────────────────────────────────────
// PETRA — Coloso de Cristal  🪨
// Paleta: gris piedra → verde esmeralda → azul zafiro cristal
// ─────────────────────────────────────────────
export const PetraSVG: Record<GuardianPhase, (size: number) => JSX.Element> = {
  // Fase 0: Gema Dormida — piedra gris con brillo cristalino interior tenue
  0: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p0stone" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#808b96" />
          <stop offset="100%" stopColor="#424949" />
        </radialGradient>
        <radialGradient id="p0glow" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#1abc9c" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1abc9c" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* Piedra facetada */}
      <path d="M50 20 L70 35 L72 60 L50 78 L28 60 L30 35 Z" fill="url(#p0stone)" />
      {/* Facetas */}
      <path d="M50 20 L70 35 L50 45 Z" fill="#95a5a6" opacity="0.5" />
      <path d="M50 20 L30 35 L50 45 Z" fill="#566573" opacity="0.4" />
      <path d="M50 45 L72 60 L50 78 Z" fill="#566573" opacity="0.45" />
      <path d="M50 45 L28 60 L50 78 Z" fill="#717d7e" opacity="0.3" />
      {/* Brillo interior */}
      <circle cx="50" cy="50" r="14" fill="url(#p0glow)" />
      {/* Grieta cristalina */}
      <path d="M50 35 L48 50 L52 60" stroke="#1abc9c" strokeWidth="1.5" fill="none" opacity="0.4" strokeLinecap="round" />
      {/* Lustre superior */}
      <path d="M44 27 L56 27" stroke="white" strokeWidth="1.5" opacity="0.2" strokeLinecap="round" />
    </svg>
  ),

  // Fase 1: Petrita — gárgola bebé de roca, ojos verdes, pequeñas espinas en espalda
  1: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p1body" cx="45%" cy="35%">
          <stop offset="0%" stopColor="#808b96" />
          <stop offset="100%" stopColor="#4d5656" />
        </radialGradient>
      </defs>
      {/* Espinitas en espalda */}
      <path d="M52 42 Q56 32 54 28" stroke="#566573" strokeWidth="3" fill="none" strokeLinecap="round" />
      <path d="M58 46 Q64 36 62 32" stroke="#566573" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M62 52 Q70 44 67 40" stroke="#566573" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* Alitas de piedra */}
      <path d="M34 52 Q18 40 20 56 Q18 62 30 62" fill="#4d5656" opacity="0.8" />
      <path d="M64 52 Q80 40 78 56 Q80 62 68 62" fill="#4d5656" opacity="0.8" />
      {/* Cola rocosa */}
      <path d="M56 76 Q66 70 64 60" stroke="#4d5656" strokeWidth="5" fill="none" strokeLinecap="round" />
      <circle cx="64" cy="59" r="4" fill="#566573" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="66" rx="18" ry="15" fill="url(#p1body)" />
      {/* Cristales emergiendo */}
      <path d="M40 55 L37 46 L43 50 Z" fill="#1abc9c" opacity="0.6" />
      <path d="M52 54 L50 44 L56 49 Z" fill="#27ae60" opacity="0.5" />
      {/* Cabeza */}
      <circle cx="44" cy="51" r="16" fill="url(#p1body)" />
      {/* Orejas de gárgola */}
      <path d="M30 46 Q24 38 28 34 Q32 40 34 46" fill="#4d5656" />
      <path d="M58 46 Q62 36 66 38 Q62 44 60 48" fill="#4d5656" />
      {/* Nariz chata */}
      <ellipse cx="44" cy="55" rx="5" ry="3" fill="#424949" />
      <circle cx="42" cy="55" r="1.5" fill="#2c3e50" />
      <circle cx="46" cy="55" r="1.5" fill="#2c3e50" />
      {/* Ojos verdes */}
      <circle cx="38" cy="48" r="6" fill="#1abc9c" />
      <circle cx="38" cy="48" r="4" fill="#0d6e5e" />
      <circle cx="37" cy="47" r="1.5" fill="white" />
      <circle cx="50" cy="48" r="5.5" fill="#1abc9c" />
      <circle cx="50" cy="48" r="3.5" fill="#0d6e5e" />
      <circle cx="49" cy="47" r="1.3" fill="white" />
      {/* Boca con dientecillo de piedra */}
      <path d="M36 60 Q44 65 52 60" stroke="#2c3e50" strokeWidth="2" fill="none" />
      <path d="M41 62 L41 67" stroke="#95a5a6" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M47 62 L47 67" stroke="#95a5a6" strokeWidth="2.5" strokeLinecap="round" />
      {/* Patas robustas */}
      <ellipse cx="34" cy="79" rx="9" ry="6" fill="#4d5656" />
      <ellipse cx="58" cy="80" rx="9" ry="6" fill="#4d5656" />
    </svg>
  ),

  // Fase 2: Petra Aprendiz — criatura de roca con cristales emergiendo del cuerpo
  2: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p2body" cx="40%" cy="35%">
          <stop offset="0%" stopColor="#6d7c86" />
          <stop offset="100%" stopColor="#3a4447" />
        </radialGradient>
      </defs>
      {/* Cristales grandes emergentes */}
      <path d="M36 44 L30 28 L38 36 L33 20 L42 32" fill="#1abc9c" opacity="0.7" />
      <path d="M60 44 L66 28 L58 36 L63 20 L54 32" fill="#27ae60" opacity="0.65" />
      <path d="M48 38 L45 22 L52 30 Z" fill="#16a085" opacity="0.6" />
      {/* Alas/escudos de piedra */}
      <path d="M28 48 Q8 30 12 52 Q8 62 24 66 L30 56 Q16 52 18 36 Z" fill="#3a4447" opacity="0.9" />
      <path d="M68 48 Q88 30 84 52 Q88 62 72 66 L66 56 Q80 52 78 36 Z" fill="#3a4447" opacity="0.9" />
      {/* Cristales en alas */}
      <path d="M12 44 L10 36 L16 40 Z" fill="#1abc9c" opacity="0.5" />
      <path d="M84 44 L86 36 L80 40 Z" fill="#1abc9c" opacity="0.5" />
      {/* Cola con punta de cristal */}
      <path d="M58 78 Q72 70 70 58" stroke="#3a4447" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M70 58 L66 46 L74 52 Z" fill="#1abc9c" opacity="0.7" />
      {/* Cuerpo */}
      <ellipse cx="46" cy="66" rx="20" ry="18" fill="url(#p2body)" />
      {/* Cristales en pecho */}
      <path d="M40 58 L37 47 L45 53 Z" fill="#1abc9c" opacity="0.55" />
      <path d="M52 58 L50 47 L58 52 Z" fill="#2ecc71" opacity="0.5" />
      <path d="M46 56 L44 44 L52 50 Z" fill="#27ae60" opacity="0.6" />
      {/* Cuello */}
      <ellipse cx="44" cy="52" rx="12" ry="12" fill="url(#p2body)" />
      {/* Cabeza facetada */}
      <path d="M44 32 L62 42 L60 58 L44 66 L28 58 L26 42 Z" fill="url(#p2body)" />
      {/* Faceta superior brillo */}
      <path d="M44 32 L62 42 L44 46 Z" fill="#808b96" opacity="0.35" />
      {/* Cristal en frente */}
      <path d="M44 34 L40 26 L48 30 Z" fill="#2ecc71" opacity="0.7" />
      {/* Ojos de esmeralda */}
      <ellipse cx="36" cy="46" rx="7" ry="7.5" fill="#27ae60" />
      <ellipse cx="36" cy="46" rx="4.5" ry="5" fill="#1a8c54" />
      <circle cx="36" cy="46" r="2" fill="#0a0000" />
      <circle cx="35" cy="45" r="0.8" fill="white" />
      <ellipse cx="52" cy="46" rx="7" ry="7.5" fill="#27ae60" />
      <ellipse cx="52" cy="46" rx="4.5" ry="5" fill="#1a8c54" />
      <circle cx="52" cy="46" r="2" fill="#0a0000" />
      <circle cx="51" cy="45" r="0.8" fill="white" />
      {/* Nariz */}
      <ellipse cx="44" cy="53" rx="4.5" ry="2.5" fill="#2c3e50" opacity="0.6" />
      {/* Boca */}
      <path d="M34 59 Q44 65 54 59" stroke="#2c3e50" strokeWidth="2" fill="none" />
      {/* Patas */}
      <path d="M30 82 Q24 90 20 94 M30 82 Q26 92 20 97 M30 82 Q30 92 24 97" stroke="#3a4447" strokeWidth="4" strokeLinecap="round" />
      <path d="M62 83 Q68 90 72 94 M62 83 Q66 92 72 97 M62 83 Q62 92 68 97" stroke="#3a4447" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),

  // Fase 3: Petra Novata — guardián de piedra con armadura de cristal verde, ojos esmeralda
  3: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p3body" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#5d6d7e" />
          <stop offset="100%" stopColor="#2c3e50" />
        </radialGradient>
        <radialGradient id="p3crystal" cx="40%" cy="30%">
          <stop offset="0%" stopColor="#1abc9c" />
          <stop offset="100%" stopColor="#0e6655" />
        </radialGradient>
      </defs>
      {/* Cristales grandes en hombros */}
      <path d="M24 44 L16 28 L26 36 L18 18 L30 30" fill="url(#p3crystal)" opacity="0.75" />
      <path d="M72 44 L80 28 L70 36 L78 18 L66 30" fill="url(#p3crystal)" opacity="0.75" />
      {/* Escudo de piedra */}
      <path d="M28 46 Q8 26 10 50 Q6 66 22 74 L28 62 Q12 58 14 40 Z" fill="#2c3e50" />
      <path d="M68 46 Q88 26 86 50 Q90 66 74 74 L68 62 Q84 58 82 40 Z" fill="#2c3e50" />
      {/* Cristales en escudos */}
      <path d="M10 42 L6 32 L14 37 Z" fill="url(#p3crystal)" opacity="0.6" />
      <path d="M14 56 L10 46 L18 52 Z" fill="url(#p3crystal)" opacity="0.5" />
      <path d="M86 42 L90 32 L82 37 Z" fill="url(#p3crystal)" opacity="0.6" />
      {/* Cola de cristal */}
      <path d="M60 82 Q76 74 74 60" stroke="#2c3e50" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M74 60 L68 46 L78 54 L72 40 L82 48 Z" fill="url(#p3crystal)" opacity="0.7" />
      {/* Cuerpo con armadura */}
      <ellipse cx="46" cy="67" rx="22" ry="20" fill="url(#p3body)" />
      {/* Placas de armadura */}
      <path d="M34 58 L46 52 L58 58 L58 68 L46 74 L34 68 Z" fill="url(#p3crystal)" opacity="0.3" />
      <path d="M34 58 L46 52 L58 58" stroke="#1abc9c" strokeWidth="1.5" fill="none" opacity="0.6" />
      {/* Cuello */}
      <ellipse cx="44" cy="52" rx="13" ry="13" fill="url(#p3body)" />
      {/* Cabeza facetada grande */}
      <path d="M44 30 L64 42 L62 60 L44 70 L26 60 L24 42 Z" fill="url(#p3body)" />
      {/* Corona de cristal */}
      <path d="M32 30 L28 18 L36 26 L34 14 L44 22 L42 10 L52 20 L50 10 L58 18 L56 26 L62 30" fill="none" stroke="url(#p3crystal)" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Gemas */}
      <circle cx="34" cy="16" r="2" fill="#1abc9c" />
      <circle cx="44" cy="11" r="2.5" fill="#2ecc71" />
      <circle cx="56" cy="15" r="2" fill="#1abc9c" />
      {/* Ojos de esmeralda */}
      <ellipse cx="35" cy="46" rx="8" ry="8.5" fill="#27ae60" />
      <ellipse cx="35" cy="46" rx="5" ry="5.5" fill="#1a8c54" />
      <circle cx="35" cy="46" r="2.5" fill="#0a1a10" />
      <circle cx="34" cy="45" r="1" fill="white" />
      <ellipse cx="53" cy="46" rx="8" ry="8.5" fill="#27ae60" />
      <ellipse cx="53" cy="46" rx="5" ry="5.5" fill="#1a8c54" />
      <circle cx="53" cy="46" r="2.5" fill="#0a1a10" />
      <circle cx="52" cy="45" r="1" fill="white" />
      {/* Nariz */}
      <ellipse cx="44" cy="55" rx="5" ry="3" fill="#1c2833" opacity="0.7" />
      {/* Fauces con dientes de cristal */}
      <path d="M30 62 Q44 70 58 62" stroke="#1c2833" strokeWidth="2.5" fill="none" />
      <path d="M36 65 L34 72" stroke="#1abc9c" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M44 67 L42 74" stroke="#1abc9c" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M52 65 L50 72" stroke="#1abc9c" strokeWidth="2.5" strokeLinecap="round" />
      {/* Garras */}
      <path d="M28 85 Q22 93 16 97 M28 85 Q24 95 18 100 M28 85 Q28 95 22 100" stroke="#2c3e50" strokeWidth="4" strokeLinecap="round" />
      <path d="M64 86 Q70 93 76 97 M64 86 Q68 95 74 100 M64 86 Q64 95 70 100" stroke="#2c3e50" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),

  // Fase 4: Petra Guardiana — coloso de cristal, grietas iluminadas, corona de gemas
  4: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p4aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#1abc9c" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#1abc9c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="p4body" cx="35%" cy="28%">
          <stop offset="0%" stopColor="#2980b9" />
          <stop offset="60%" stopColor="#1a5276" />
          <stop offset="100%" stopColor="#0a2030" />
        </radialGradient>
        <linearGradient id="p4crack" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1abc9c" />
          <stop offset="100%" stopColor="#2ecc71" />
        </linearGradient>
      </defs>
      {/* Aura */}
      <circle cx="46" cy="50" r="46" fill="url(#p4aura)" />
      {/* Torres de cristal */}
      <path d="M18 44 L10 24 L22 34 L14 12 L28 26" fill="#1abc9c" opacity="0.65" />
      <path d="M74 44 L82 24 L70 34 L78 12 L64 26" fill="#2ecc71" opacity="0.65" />
      <path d="M14 52 L8 38 L18 44 Z" fill="#16a085" opacity="0.5" />
      <path d="M82 52 L88 38 L78 44 Z" fill="#16a085" opacity="0.5" />
      {/* Escudos laterales grandes */}
      <path d="M26 42 Q2 16 6 50 Q2 68 20 76 L26 62 Q8 57 12 36 Z" fill="#1a3a52" />
      <path d="M6 40 Q18 34 22 50" stroke="url(#p4crack)" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M4 54 Q16 50 20 64" stroke="url(#p4crack)" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M70 42 Q94 16 90 50 Q94 68 76 76 L70 62 Q88 57 84 36 Z" fill="#1a3a52" />
      <path d="M90 40 Q78 34 74 50" stroke="url(#p4crack)" strokeWidth="2" fill="none" opacity="0.7" />
      {/* Cola de cristal segmentada */}
      <path d="M62 84 Q80 76 78 62 Q86 66 82 54" stroke="#1a3a52" strokeWidth="8" fill="none" strokeLinecap="round" />
      <path d="M82 54 L76 40 L86 48 L80 34 L90 42 Z" fill="url(#p4crack)" opacity="0.75" />
      {/* Cuerpo de cristal */}
      <ellipse cx="46" cy="67" rx="24" ry="22" fill="url(#p4body)" />
      {/* Grietas luminosas en cuerpo */}
      <path d="M36 55 Q46 48 56 55" stroke="url(#p4crack)" strokeWidth="1.5" fill="none" opacity="0.6" />
      <path d="M32 63 Q46 56 60 63" stroke="url(#p4crack)" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M38 72 L42 60 L46 72 L50 60 L54 72" stroke="url(#p4crack)" strokeWidth="1" fill="none" opacity="0.4" />
      {/* Cuello */}
      <ellipse cx="44" cy="51" rx="14" ry="14" fill="url(#p4body)" />
      {/* Cabeza facetada */}
      <path d="M44 28 L66 42 L64 62 L44 72 L24 62 L22 42 Z" fill="url(#p4body)" />
      {/* Grietas en cara */}
      <path d="M44 34 L40 42 L44 48 L48 42 Z" fill="url(#p4crack)" opacity="0.3" />
      <path d="M30 50 L38 56" stroke="url(#p4crack)" strokeWidth="1.2" fill="none" opacity="0.4" />
      <path d="M58 50 L50 56" stroke="url(#p4crack)" strokeWidth="1.2" fill="none" opacity="0.4" />
      {/* Corona imperial de gemas */}
      <path d="M28 28 L24 14 L32 22 L30 10 L40 20 L38 8 L46 18 L44 6 L54 16 L52 6 L60 14 L58 24 L64 28" fill="none" stroke="#1a3a52" strokeWidth="3" strokeLinejoin="round" />
      {/* Gemas en corona */}
      <circle cx="32" cy="12" r="3" fill="#1abc9c" />
      <circle cx="40" cy="8" r="3.5" fill="#2ecc71" />
      <circle cx="48" cy="6" r="4" fill="#3498db" />
      <circle cx="56" cy="8" r="3.5" fill="#2ecc71" />
      <circle cx="62" cy="14" r="3" fill="#1abc9c" />
      {/* Reflejos en gemas */}
      <circle cx="31" cy="11" r="1" fill="white" opacity="0.7" />
      <circle cx="39" cy="7" r="1.2" fill="white" opacity="0.7" />
      <circle cx="47" cy="5" r="1.5" fill="white" opacity="0.7" />
      {/* Ojos de zafiro */}
      <ellipse cx="33" cy="46" rx="9" ry="9.5" fill="#3498db" />
      <ellipse cx="33" cy="46" rx="6" ry="6.5" fill="#1a5276" />
      <circle cx="33" cy="46" r="2.5" fill="#0a0a0a" />
      <circle cx="32" cy="45" r="1" fill="white" />
      <ellipse cx="55" cy="46" rx="9" ry="9.5" fill="#3498db" />
      <ellipse cx="55" cy="46" rx="6" ry="6.5" fill="#1a5276" />
      <circle cx="55" cy="46" r="2.5" fill="#0a0a0a" />
      <circle cx="54" cy="45" r="1" fill="white" />
      {/* Fauces con dientes de cristal */}
      <path d="M28 64 Q44 74 60 64" stroke="#0a2030" strokeWidth="3" fill="none" />
      <path d="M34 68 L32 76" stroke="#1abc9c" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 71 L42 79" stroke="#3498db" strokeWidth="3" strokeLinecap="round" />
      <path d="M54 68 L52 76" stroke="#1abc9c" strokeWidth="3" strokeLinecap="round" />
      {/* Garras de cristal */}
      <path d="M26 86 Q20 94 14 98 M26 86 Q22 96 16 101 M26 86 Q26 96 20 101" stroke="#1a3a52" strokeWidth="4" strokeLinecap="round" />
      <path d="M66 87 Q72 94 78 98 M66 87 Q70 96 76 101 M66 87 Q66 96 72 101" stroke="#1a3a52" strokeWidth="4" strokeLinecap="round" />
    </svg>
  ),

  // Fase 5: Petra Forjada — titán cristalino azul, aura de gemas, escudo de zafiro
  5: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p5aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="#3498db" stopOpacity="0.4" />
          <stop offset="60%" stopColor="#1abc9c" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#3498db" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="p5body" cx="30%" cy="25%">
          <stop offset="0%" stopColor="#5dade2" />
          <stop offset="50%" stopColor="#1a5276" />
          <stop offset="100%" stopColor="#071a2c" />
        </radialGradient>
        <linearGradient id="p5sapphire" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#2980b9" />
          <stop offset="100%" stopColor="#1abc9c" />
        </linearGradient>
      </defs>
      {/* Aura de gemas */}
      <circle cx="46" cy="50" r="48" fill="url(#p5aura)" />
      {/* Gemas orbitales */}
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const cx = 46 + 42 * Math.cos(rad);
        const cy = 50 + 42 * Math.sin(rad);
        const colors = ['#3498db', '#1abc9c', '#9b59b6', '#2ecc71', '#3498db', '#1abc9c', '#9b59b6', '#2ecc71'];
        return (
          <path key={i}
            d={`M${cx} ${cy - 4} L${cx + 3} ${cy} L${cx} ${cy + 4} L${cx - 3} ${cy} Z`}
            fill={colors[i]} opacity="0.6"
            transform={`rotate(${angle * 0.3} ${cx} ${cy})`}
          />
        );
      })}
      {/* Torres de cristal masivas */}
      <path d="M14 42 L4 20 L18 32 L8 8 L24 24" fill="url(#p5sapphire)" opacity="0.7" />
      <path d="M20 54 L12 36 L24 44 Z" fill="#1abc9c" opacity="0.55" />
      <path d="M82 42 L92 20 L78 32 L88 8 L72 24" fill="url(#p5sapphire)" opacity="0.7" />
      <path d="M76 54 L84 36 L72 44 Z" fill="#1abc9c" opacity="0.55" />
      {/* Cuerpo titánico */}
      <ellipse cx="46" cy="66" rx="26" ry="24" fill="url(#p5body)" />
      {/* Escudo de zafiro en pecho */}
      <path d="M34 54 L46 46 L58 54 L58 70 L46 78 L34 70 Z" fill="url(#p5sapphire)" opacity="0.35" />
      <path d="M34 54 L46 46 L58 54" stroke="#5dade2" strokeWidth="2" fill="none" opacity="0.6" />
      <circle cx="46" cy="62" r="6" fill="#3498db" opacity="0.4" />
      <circle cx="46" cy="62" r="3" fill="white" opacity="0.3" />
      {/* Grietas de cristal brillante */}
      {[0, 1, 2, 3].map((i) => (
        <path key={i}
          d={`M${32 + i * 8} 54 L${30 + i * 8} 68`}
          stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.3"
        />
      ))}
      {/* Escudos laterales */}
      <path d="M22 40 Q-2 12 2 48 Q-2 68 18 78 L24 63 Q6 58 9 34 Z" fill="#071a2c" />
      <path d="M2 38 Q16 30 20 48" stroke="#5dade2" strokeWidth="2.5" fill="none" opacity="0.7" />
      <path d="M0 52 Q14 48 18 64" stroke="#1abc9c" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M2 62 Q14 60 18 72" stroke="#3498db" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M70 40 Q94 12 90 48 Q94 68 78 78 L72 63 Q90 58 87 34 Z" fill="#071a2c" />
      <path d="M94 38 Q80 30 76 48" stroke="#5dade2" strokeWidth="2.5" fill="none" opacity="0.7" />
      {/* Cola segmentada de zafiro */}
      <path d="M62 86 Q82 78 80 62 Q90 66 86 54 Q94 58 90 46" stroke="#071a2c" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M62 86 Q82 78 80 62 Q90 66 86 54 Q94 58 90 46" stroke="url(#p5sapphire)" strokeWidth="3.5" fill="none" strokeLinecap="round" opacity="0.7" />
      {/* Cuello */}
      <ellipse cx="44" cy="50" rx="15" ry="15" fill="url(#p5body)" />
      {/* Cabeza */}
      <path d="M44 26 L68 42 L66 64 L44 74 L22 64 L20 42 Z" fill="url(#p5body)" />
      {/* Grietas en cara */}
      <path d="M44 32 L38 42 L44 50 L50 42 Z" fill="#5dade2" opacity="0.25" />
      <path d="M26 50 L34 58" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.4" />
      <path d="M62 50 L54 58" stroke="#5dade2" strokeWidth="1.5" fill="none" opacity="0.4" />
      {/* Corona de diamante */}
      <path d="M24 26 L20 10 L30 18 L28 6 L40 16 L38 4 L48 14 L46 2 L58 12 L56 2 L66 10 L62 24" fill="none" stroke="url(#p5sapphire)" strokeWidth="3.5" strokeLinejoin="round" />
      {/* Gemas corona */}
      {[{cx: 28, cy: 8, r: 3.5, f: '#9b59b6'}, {cx: 38, cy: 4, r: 4, f: '#3498db'}, {cx: 48, cy: 2, r: 4.5, f: '#1abc9c'}, {cx: 58, cy: 4, r: 4, f: '#3498db'}, {cx: 66, cy: 8, r: 3.5, f: '#9b59b6'}].map((g, i) => (
        <g key={i}>
          <circle cx={g.cx} cy={g.cy} r={g.r} fill={g.f} />
          <circle cx={g.cx - 1} cy={g.cy - 1} r={g.r * 0.4} fill="white" opacity="0.7" />
        </g>
      ))}
      {/* Ojos de zafiro profundo */}
      <ellipse cx="31" cy="44" rx="9.5" ry="10" fill="#2980b9" />
      <ellipse cx="31" cy="44" rx="6.5" ry="7" fill="#1a5276" />
      <circle cx="31" cy="44" r="3" fill="#0a0a0a" />
      <circle cx="30" cy="43" r="1.3" fill="white" />
      <circle cx="33" cy="42" r="0.7" fill="white" opacity="0.7" />
      <ellipse cx="57" cy="44" rx="9.5" ry="10" fill="#2980b9" />
      <ellipse cx="57" cy="44" rx="6.5" ry="7" fill="#1a5276" />
      <circle cx="57" cy="44" r="3" fill="#0a0a0a" />
      <circle cx="56" cy="43" r="1.3" fill="white" />
      {/* Fauces */}
      <path d="M26 66 Q44 78 62 66" stroke="#071a2c" strokeWidth="3.5" fill="none" />
      <path d="M32 70 L30 78" stroke="#5dade2" strokeWidth="3" strokeLinecap="round" />
      <path d="M44 74 L42 82" stroke="#3498db" strokeWidth="3" strokeLinecap="round" />
      <path d="M56 70 L54 78" stroke="#5dade2" strokeWidth="3" strokeLinecap="round" />
    </svg>
  ),

  // Fase 6: Petra Legendaria — Coloso eterno azul-diamante, corona imperial, aura arcoíris
  6: (size) => (
    <svg width={size} height={size} viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <radialGradient id="p6aura" cx="50%" cy="50%">
          <stop offset="0%" stopColor="white" stopOpacity="0.5" />
          <stop offset="30%" stopColor="#3498db" stopOpacity="0.3" />
          <stop offset="60%" stopColor="#9b59b6" stopOpacity="0.15" />
          <stop offset="100%" stopColor="#1abc9c" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="p6body" cx="28%" cy="22%">
          <stop offset="0%" stopColor="white" />
          <stop offset="30%" stopColor="#85c1e9" />
          <stop offset="70%" stopColor="#1a5276" />
          <stop offset="100%" stopColor="#04111e" />
        </radialGradient>
        <linearGradient id="p6rainbow" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#e74c3c" />
          <stop offset="25%" stopColor="#f1c40f" />
          <stop offset="50%" stopColor="#2ecc71" />
          <stop offset="75%" stopColor="#3498db" />
          <stop offset="100%" stopColor="#9b59b6" />
        </linearGradient>
      </defs>
      {/* Aura arcoíris */}
      <circle cx="48" cy="50" r="50" fill="url(#p6aura)" />
      <circle cx="48" cy="50" r="44" fill="none" stroke="url(#p6rainbow)" strokeWidth="1" opacity="0.35" />
      <circle cx="48" cy="50" r="40" fill="none" stroke="white" strokeWidth="0.5" opacity="0.3" />
      {/* Gemas orbitales arcoíris */}
      {[0, 22, 44, 67, 90, 112, 135, 157, 180, 202, 225, 247, 270, 292, 315, 337].map((angle, i) => {
        const rad = (angle * Math.PI) / 180;
        const r = i % 2 === 0 ? 43 : 40;
        const cx = 48 + r * Math.cos(rad);
        const cy = 50 + r * Math.sin(rad);
        const colors = ['#e74c3c','#e67e22','#f1c40f','#2ecc71','#1abc9c','#3498db','#2980b9','#9b59b6'];
        return (
          <circle key={i} cx={cx} cy={cy} r={i % 4 === 0 ? 3 : 2} fill={colors[i % 8]} opacity={0.55} />
        );
      })}
      {/* Torres legendarias */}
      <path d="M10 40 L-2 14 L14 28 L4 2 L22 20" fill="url(#p6rainbow)" opacity="0.7" />
      <path d="M16 54 L8 34 L20 42 Z" fill="white" opacity="0.4" />
      <path d="M86 40 L98 14 L82 28 L92 2 L74 20" fill="url(#p6rainbow)" opacity="0.7" />
      {/* Escudos eternos */}
      <path d="M20 38 Q-4 8 0 48 Q-4 70 16 80 L22 64 Q4 58 8 32 Z" fill="#04111e" />
      <path d="M-2 36 Q14 28 18 48" stroke="url(#p6rainbow)" strokeWidth="3" fill="none" opacity="0.8" />
      <path d="M-4 52 Q12 48 16 66" stroke="white" strokeWidth="2" fill="none" opacity="0.7" />
      <path d="M-4 64 Q10 62 14 76" stroke="url(#p6rainbow)" strokeWidth="2" fill="none" opacity="0.6" />
      <path d="M76 38 Q100 8 96 48 Q100 70 80 80 L74 64 Q92 58 88 32 Z" fill="#04111e" />
      <path d="M98 36 Q82 28 78 48" stroke="url(#p6rainbow)" strokeWidth="3" fill="none" opacity="0.8" />
      {/* Cuerpo blanco-diamante */}
      <ellipse cx="46" cy="66" rx="27" ry="25" fill="url(#p6body)" />
      {/* Escudo de diamante en pecho */}
      <path d="M33 52 L46 44 L59 52 L59 70 L46 78 L33 70 Z" fill="white" opacity="0.15" stroke="url(#p6rainbow)" strokeWidth="1.5" />
      {/* Cristal central */}
      <path d="M40 62 L46 54 L52 62 L46 70 Z" fill="url(#p6rainbow)" opacity="0.45" />
      <circle cx="46" cy="62" r="3" fill="white" opacity="0.5" />
      {/* Cola de diamante */}
      <path d="M62 88 L80 70 L70 70 L88 50 L78 50 L96 30" stroke="#04111e" strokeWidth="10" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M62 88 L80 70 L70 70 L88 50 L78 50 L96 30" stroke="url(#p6rainbow)" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.8" />
      <path d="M63 88 L81 70 L71 70 L89 50 L79 50 L97 30" stroke="white" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity="0.5" />
      {/* Cuello */}
      <ellipse cx="44" cy="49" rx="16" ry="16" fill="url(#p6body)" />
      {/* Cabeza */}
      <path d="M44 24 L70 40 L68 64 L44 76 L20 64 L18 40 Z" fill="url(#p6body)" />
      {/* Grietas de diamante en cara */}
      <path d="M44 30 L38 40 L44 48 L50 40 Z" fill="white" opacity="0.15" />
      <path d="M24 50 L34 58" stroke="url(#p6rainbow)" strokeWidth="1.5" fill="none" opacity="0.5" />
      <path d="M64 50 L54 58" stroke="url(#p6rainbow)" strokeWidth="1.5" fill="none" opacity="0.5" />
      {/* Corona imperial arcoíris */}
      <path d="M22 24 L18 8 L28 16 L26 4 L38 14 L36 2 L48 12 L46 0 L58 10 L56 2 L66 10 L64 22 L70 26" fill="none" stroke="url(#p6rainbow)" strokeWidth="4" strokeLinejoin="round" />
      {/* Gemas imperiales */}
      {[{cx: 26, cy: 6, r: 4, f: '#e74c3c'}, {cx: 36, cy: 2, r: 4.5, f: '#f1c40f'}, {cx: 48, cy: 0, r: 5, f: 'white'}, {cx: 58, cy: 2, r: 4.5, f: '#3498db'}, {cx: 68, cy: 8, r: 4, f: '#9b59b6'}].map((g, i) => (
        <g key={i}>
          <circle cx={g.cx} cy={g.cy} r={g.r} fill={g.f} />
          <circle cx={g.cx - 1} cy={g.cy - 1} r={g.r * 0.45} fill="white" opacity="0.75" />
        </g>
      ))}
      {/* Ojos de diamante */}
      <ellipse cx="30" cy="42" rx="10" ry="10.5" fill="white" />
      <ellipse cx="30" cy="42" rx="7" ry="7.5" fill="#85c1e9" />
      <circle cx="30" cy="42" r="3.5" fill="#1a5276" />
      <circle cx="30" cy="42" r="1.5" fill="#0a0a0a" />
      <circle cx="29" cy="41" r="0.8" fill="white" />
      <circle cx="32" cy="40" r="0.6" fill="white" opacity="0.8" />
      <ellipse cx="58" cy="42" rx="10" ry="10.5" fill="white" />
      <ellipse cx="58" cy="42" rx="7" ry="7.5" fill="#85c1e9" />
      <circle cx="58" cy="42" r="3.5" fill="#1a5276" />
      <circle cx="58" cy="42" r="1.5" fill="#0a0a0a" />
      <circle cx="57" cy="41" r="0.8" fill="white" />
      {/* Fauces legendarias */}
      <path d="M24 66 Q44 80 64 66" stroke="#04111e" strokeWidth="4" fill="none" />
      <path d="M30 70 L28 79" stroke="url(#p6rainbow)" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M44 75 L42 84" stroke="white" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M58 70 L56 79" stroke="url(#p6rainbow)" strokeWidth="3.5" strokeLinecap="round" />
    </svg>
  ),
};
