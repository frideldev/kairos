import React, { useState, useEffect, useCallback } from 'react';
import { Search, Award, TrendingUp, Users, X, Lock } from 'lucide-react';
import { InsigniaService, BADGES_CONFIG, type BadgeConfig } from '../services/insignia.service';
import { SoftSkillService } from '../services/soft-skill.service';
import { userService } from '../services/user.service';
import { enrollmentService } from '../services/enrollment.service';
import { courseValueService } from '../services/course-value.service';
import type { User } from '../types/user.types';
import type { BadgeType, GrantManualXPData } from '../types/soft-skill.types';
import type { CourseValueSetting } from '../types/course-value.types';

interface BadgesPanelProps {
  courseId: string;
  worldId: string;
  currentUserId: string;
  softSkillsEnabled: boolean;
  rankingValueId?: string;
}

interface StudentWithBadges extends User {
  badges: Record<string, number>;
}

interface BadgeGrantModalData {
  student: User;
  badgeConfig: CourseBadgeConfig;
}

interface CourseBadgeConfig {
  valueId: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  xp_amount: number;
  affects_ranking: boolean;
  legacyType?: BadgeType;
  automated: boolean;
  canGrant: boolean;
}

const LEGACY_BADGE_CONFIGS = new Map<string, BadgeConfig>(
  Object.values(BADGES_CONFIG).map(config => [config.type, config])
);
const AUTOMATED_VALUE_IDS = new Set(['puntualidad', 'responsabilidad']);
const CONFIGURED_VALUE_XP_AMOUNTS = [5, 15, 25] as const;
const MAX_MANUAL_XP = 9999;

function toCourseBadgeConfig(
  setting: CourseValueSetting,
  softSkillsEnabled: boolean,
  rankingValueId: string
): CourseBadgeConfig {
  const legacyConfig = LEGACY_BADGE_CONFIGS.get(setting.value_id);
  const automated = AUTOMATED_VALUE_IDS.has(setting.value_id);
  return {
    valueId: setting.value_id,
    name: setting.name_snapshot,
    icon: legacyConfig?.icon ?? '🏅',
    color: legacyConfig?.color ?? 'purple',
    description: setting.description_snapshot,
    xp_amount: legacyConfig?.xp_amount ?? CONFIGURED_VALUE_XP_AMOUNTS[0],
    affects_ranking: setting.value_id === rankingValueId,
    ...(legacyConfig ? { legacyType: legacyConfig.type } : {}),
    automated,
    canGrant: softSkillsEnabled
  };
}

/**
 * Panel lateral para otorgar insignias
 * Diseño moderno, optimizado para uso en clase
 */
export const BadgesPanel: React.FC<BadgesPanelProps> = ({
  courseId,
  worldId,
  currentUserId,
  softSkillsEnabled,
  rankingValueId = ''
}) => {
  const [students, setStudents] = useState<StudentWithBadges[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentWithBadges[]>([]);
  const [courseBadges, setCourseBadges] = useState<CourseBadgeConfig[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedBadge, setSelectedBadge] = useState<string | 'all'>('all');
  const [grantModal, setGrantModal] = useState<BadgeGrantModalData | null>(null);
  const [granting, setGranting] = useState(false);

  const loadStudentsWithBadges = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      // Obtener solo los estudiantes inscritos en este curso
      const [enrollments, worldStudents, settings] = await Promise.all([
        enrollmentService.getCourseEnrollments(courseId),
        userService.getByRole(worldId, 'estudiante'),
        courseValueService.getForCourse(courseId)
      ]);
      const activeBadges = settings
        .filter(setting =>
          setting.is_active && setting.value_id !== 'proactividad'
        )
        .map(setting => toCourseBadgeConfig(
          setting,
          softSkillsEnabled,
          rankingValueId
        ));
      setCourseBadges(activeBadges);
      const enrolledIds = new Set(enrollments.map(e => e.user_id));
      const courseStudents = worldStudents.filter(s => enrolledIds.has(s.id));

      // Cargar XP de los valores configurados para cada estudiante
      const studentsWithBadges = await Promise.all(
        courseStudents.map(async (student) => {
          const badges = await InsigniaService.getAllCourseValueXP(student.id, courseId);
          return {
            ...student,
            badges
          };
        })
      );

      setStudents(studentsWithBadges);
    } catch (error) {
      console.error('Error loading students:', error);
      setStudents([]);
      setCourseBadges([]);
      setLoadError(error instanceof Error
        ? error.message
        : 'No se pudieron cargar las insignias del curso.');
    } finally {
      setLoading(false);
    }
  }, [courseId, rankingValueId, softSkillsEnabled, worldId]);

  useEffect(() => {
    if (selectedBadge !== 'all' &&
        !courseBadges.some(badge => badge.valueId === selectedBadge)) {
      setSelectedBadge('all');
    }
  }, [courseBadges, selectedBadge]);

  // Cargar estudiantes y sus badges
  useEffect(() => {
    loadStudentsWithBadges();
  }, [loadStudentsWithBadges]);

  // Filtrar estudiantes
  useEffect(() => {
    let filtered = students;

    // Filtrar por búsqueda
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(s => 
        s.name?.toLowerCase().includes(term)
      );
    }

    // Filtrar por badge seleccionada
    if (selectedBadge !== 'all') {
      filtered = filtered.filter(s => s.badges[selectedBadge] > 0);
    }

    setFilteredStudents(filtered);
  }, [students, searchTerm, selectedBadge]);

  const handleGrantBadge = async (xpAmount: number, comment?: string) => {
    if (!grantModal) return;

    try {
      setGranting(true);
      const { student, badgeConfig } = grantModal;
      if (!badgeConfig.canGrant) {
        throw new Error('El módulo de habilidades blandas está desactivado.');
      }

      if (!Number.isSafeInteger(xpAmount) || xpAmount < 1 || xpAmount > MAX_MANUAL_XP) {
        throw new Error(`El XP personalizado debe ser un número entero entre 1 y ${MAX_MANUAL_XP}.`);
      }

      const usesConfiguredGrant = badgeConfig.automated || !badgeConfig.legacyType;
      if (!usesConfiguredGrant && badgeConfig.legacyType) {
        const data: GrantManualXPData = {
          student_id: student.id,
          course_id: courseId,
          world_id: worldId,
          skill_type: badgeConfig.legacyType,
          xp_amount: xpAmount,
          granted_by: currentUserId,
          comment,
          innovation_level: badgeConfig.legacyType === 'innovacion'
            ? (xpAmount === 15 ? 'disruptivo' : 'estandar')
            : undefined,
          recognition_reason: ['resiliencia', 'proactividad'].includes(badgeConfig.legacyType)
            ? comment
            : undefined
        };
        await InsigniaService.grantManualBadge(data);
      } else {
        const reason = comment?.trim() ?? '';
        if (reason.length < 3 || reason.length > 500) {
          throw new Error('Escribe un motivo de 3 a 500 caracteres.');
        }
        await SoftSkillService.grantConfiguredValueXP({
          student_id: student.id,
          course_id: courseId,
          value_id: badgeConfig.valueId,
          xp_amount: xpAmount,
          granted_by: currentUserId,
          recognition_reason: reason,
          comment
        });
      }

      // Recargar datos
      await loadStudentsWithBadges();

      setGrantModal(null);
    } catch (error) {
      console.error('Error granting badge:', error);
      alert(error instanceof Error ? error.message : 'Error al otorgar insignia.');
    } finally {
      setGranting(false);
    }
  };

  const getBadgeColor = (color: string) => {
    const colors: Record<string, string> = {
      blue: 'bg-blue-100 text-blue-700 border-blue-300',
      yellow: 'bg-yellow-100 text-yellow-700 border-yellow-300',
      purple: 'bg-purple-100 text-purple-700 border-purple-300',
      green: 'bg-green-100 text-green-700 border-green-300'
    };
    return colors[color] || 'bg-gray-100 text-gray-700 border-gray-300';
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white p-6 rounded-lg">
        <div className="flex items-center gap-3 mb-2">
          <Award className="w-8 h-8" />
          <h2 className="text-2xl font-bold">Insignias</h2>
        </div>
        <p className="text-purple-100">
          Otorga insignias a tus estudiantes y reconoce sus logros
        </p>
      </div>

      {loadError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {loadError}
        </div>
      )}

      {courseBadges.length === 0 && !loadError && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Este curso no tiene valores activos configurados para mostrar.
        </div>
      )}

      {/* Filtros */}
      <div className="bg-white rounded-lg border p-4 space-y-4">
        {/* Buscador */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            placeholder="Buscar estudiante..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Filtro de badges */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSelectedBadge('all')}
            className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
              selectedBadge === 'all'
                ? 'bg-blue-600 text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            <Users className="w-4 h-4 inline mr-1" />
            Todos
          </button>
          {courseBadges.map((badge) => (
            <button
              key={badge.valueId}
              onClick={() => setSelectedBadge(badge.valueId)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                selectedBadge === badge.valueId
                  ? `${getBadgeColor(badge.color)} border-2`
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {badge.icon} {badge.name}
            </button>
          ))}
        </div>
      </div>

      {/* Lista de estudiantes */}
      {courseBadges.length > 0 && (
        <div className="space-y-2">
          {filteredStudents.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-lg border">
              <p className="text-gray-500">No se encontraron estudiantes.</p>
            </div>
          ) : (
            filteredStudents.map((student) => (
              <StudentBadgeCard
                key={student.id}
                student={student}
                badges={courseBadges}
                onGrantBadge={(badgeConfig) => setGrantModal({ student, badgeConfig })}
              />
            ))
          )}
        </div>
      )}

      {/* Modal para otorgar badge */}
      {grantModal && (
        <BadgeGrantModal
          student={grantModal.student}
          badgeConfig={grantModal.badgeConfig}
          onGrant={handleGrantBadge}
          onClose={() => setGrantModal(null)}
          granting={granting}
        />
      )}
    </div>
  );
};

/**
 * Card de estudiante
 */
interface StudentBadgeCardProps {
  student: StudentWithBadges;
  badges: CourseBadgeConfig[];
  onGrantBadge: (badgeConfig: CourseBadgeConfig) => void;
}

const StudentBadgeCard: React.FC<StudentBadgeCardProps> = ({
  student,
  badges,
  onGrantBadge
}) => {
  const totalBadgeXP = badges.reduce(
    (sum, badge) => sum + (student.badges[badge.valueId] ?? 0),
    0
  );

  return (
    <div className="bg-white rounded-lg border p-4 hover:shadow-md transition-shadow">
      {/* Nombre del estudiante - Header destacado */}
      <div className="bg-gradient-to-r from-blue-50 to-purple-50 -m-4 mb-3 p-4 rounded-t-lg border-b-2 border-blue-200">
        <h3 className="font-bold text-xl text-gray-800">
          {student.name}
        </h3>
        <div className="flex items-center gap-3 text-sm text-gray-600 mt-1">
          <span className="flex items-center gap-1">
            <TrendingUp className="w-4 h-4" />
            {student.xp_total || 0} XP Total
          </span>
          <span className="flex items-center gap-1">
            <Award className="w-4 h-4" />
            {totalBadgeXP} XP Badges
          </span>
        </div>
      </div>

      {/* Badges actuales */}
      <div className="grid grid-cols-2 gap-2 mb-3">
        {badges.map((badge) => {
          const xp = student.badges[badge.valueId] ?? 0;
          return (
            <div
              key={badge.valueId}
              className={`p-2 rounded-lg border ${getBadgeColor(badge.color)} flex items-center justify-between`}
            >
              <span className="font-medium text-sm">
                {badge.icon} {badge.name}
              </span>
              <span className="font-bold">{xp} XP</span>
            </div>
          );
        })}
      </div>

      {/* Botones de acción rápida */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {badges.map((badge) => badge.canGrant ? (
          <button
            key={badge.valueId}
            onClick={() => onGrantBadge(badge)}
            className={`p-2 rounded-lg text-center font-medium transition-all hover:scale-105 text-white ${
              badge.color === 'blue' ? 'bg-blue-500 hover:bg-blue-600' :
              badge.color === 'yellow' ? 'bg-yellow-500 hover:bg-yellow-600' :
              badge.color === 'purple' ? 'bg-purple-500 hover:bg-purple-600' :
              badge.color === 'green' ? 'bg-green-500 hover:bg-green-600' :
              'bg-gray-600 hover:bg-gray-700'
            }`}
            title={`Reconocer ${badge.name}`}
          >
            {badge.icon} {badge.name}
          </button>
        ) : (
          <div
            key={badge.valueId}
            className="flex items-center justify-center gap-1 rounded-lg bg-gray-100 p-2 text-center text-xs text-gray-600"
            title={badge.automated
              ? 'Este valor se calcula automáticamente.'
              : 'El módulo de habilidades blandas está desactivado.'}
          >
            <Lock className="h-3.5 w-3.5" />
            {badge.automated ? 'Automática' : 'Módulo desactivado'}
          </div>
        ))}
      </div>
    </div>
  );
};

/**
 * Modal para confirmar y otorgar badge
 */
interface BadgeGrantModalProps {
  student: User;
  badgeConfig: CourseBadgeConfig;
  onGrant: (xpAmount: number, comment?: string) => Promise<void>;
  onClose: () => void;
  granting: boolean;
}

const BadgeGrantModal: React.FC<BadgeGrantModalProps> = ({
  student,
  badgeConfig,
  onGrant,
  onClose,
  granting
}) => {
  const [comment, setComment] = useState('');
  const [xpAmount, setXpAmount] = useState(badgeConfig.xp_amount);
  const [useCustomXp, setUseCustomXp] = useState(false);
  const [customXpValue, setCustomXpValue] = useState('');

  const effectiveXp = useCustomXp ? Number(customXpValue) : xpAmount;
  const effectiveXpIsValid = Number.isSafeInteger(effectiveXp) &&
    effectiveXp >= 1 &&
    effectiveXp <= MAX_MANUAL_XP;
  const requiresRecognitionReason = badgeConfig.automated || !badgeConfig.legacyType;

  const handlePresetSelect = (amount: number) => {
    setXpAmount(amount);
    setUseCustomXp(false);
    setCustomXpValue('');
  };

  const accentBorder = badgeConfig.color === 'yellow' ? 'border-yellow-500 bg-yellow-50'
    : badgeConfig.color === 'purple' ? 'border-purple-500 bg-purple-50'
    : badgeConfig.color === 'blue' ? 'border-blue-500 bg-blue-50'
    : badgeConfig.color === 'green' ? 'border-green-500 bg-green-50'
    : 'border-gray-500 bg-gray-50';

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg ${getBadgeColor(badgeConfig.color)} border-2 mb-2`}>
              <span className="text-2xl">{badgeConfig.icon}</span>
              <span className="font-bold">{badgeConfig.name}</span>
            </div>
            <h3 className="font-semibold text-lg">
              {student.name}
            </h3>
            <p className="text-sm text-gray-600">{badgeConfig.description}</p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
            disabled={granting}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {badgeConfig.automated && (
          <p className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">
            Este valor también recibe XP automático. Este reconocimiento agrega XP manual adicional.
          </p>
        )}

        {/* XP Selection (para innovación y resiliencia) */}
        {badgeConfig.legacyType === 'innovacion' && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Nivel de innovación
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handlePresetSelect(5)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  !useCustomXp && xpAmount === 5
                    ? 'border-yellow-500 bg-yellow-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Estándar</div>
                <div className="text-sm text-gray-600">+5 XP</div>
              </button>
              <button
                onClick={() => handlePresetSelect(15)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  !useCustomXp && xpAmount === 15
                    ? 'border-yellow-500 bg-yellow-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Disruptivo</div>
                <div className="text-sm text-gray-600">+15 XP</div>
              </button>
              <button
                onClick={() => setUseCustomXp(true)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  useCustomXp
                    ? accentBorder
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Custom</div>
                <div className="text-sm text-gray-600">Libre</div>
              </button>
            </div>
          </div>
        )}

        {badgeConfig.legacyType === 'resiliencia' && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              Nivel de superación
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                onClick={() => handlePresetSelect(5)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  !useCustomXp && xpAmount === 5
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Básico</div>
                <div className="text-sm text-gray-600">+5 XP</div>
              </button>
              <button
                onClick={() => handlePresetSelect(25)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  !useCustomXp && xpAmount === 25
                    ? 'border-purple-500 bg-purple-50'
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Excepcional</div>
                <div className="text-sm text-gray-600">+25 XP</div>
              </button>
              <button
                onClick={() => setUseCustomXp(true)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  useCustomXp
                    ? accentBorder
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Custom</div>
                <div className="text-sm text-gray-600">Libre</div>
              </button>
            </div>
          </div>
        )}

        {badgeConfig.legacyType &&
          !['innovacion', 'resiliencia'].includes(badgeConfig.legacyType) && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              XP a otorgar
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => handlePresetSelect(badgeConfig.xp_amount)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  !useCustomXp
                    ? accentBorder
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Estándar</div>
                <div className="text-sm text-gray-600">+{badgeConfig.xp_amount} XP</div>
              </button>
              <button
                onClick={() => setUseCustomXp(true)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  useCustomXp
                    ? accentBorder
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Custom</div>
                <div className="text-sm text-gray-600">Libre</div>
              </button>
            </div>
          </div>
        )}

        {!badgeConfig.legacyType && (
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">
              XP para este valor
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {CONFIGURED_VALUE_XP_AMOUNTS.map(amount => (
                <button
                  key={amount}
                  onClick={() => handlePresetSelect(amount)}
                  className={`p-3 rounded-lg border-2 transition-all ${
                    !useCustomXp && xpAmount === amount
                      ? accentBorder
                      : 'border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="font-semibold">+{amount} XP</div>
                </button>
              ))}
              <button
                onClick={() => setUseCustomXp(true)}
                className={`p-3 rounded-lg border-2 transition-all ${
                  useCustomXp
                    ? accentBorder
                    : 'border-gray-200 hover:border-gray-300'
                }`}
              >
                <div className="font-semibold">Custom</div>
                <div className="text-sm text-gray-600">Libre</div>
              </button>
            </div>
          </div>
        )}

        {/* Input de XP personalizado */}
        {useCustomXp && (
          <div className="space-y-1">
            <label className="block text-sm font-medium text-gray-700">
              Cantidad de XP personalizada
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="1"
                max={MAX_MANUAL_XP}
                step="1"
                value={customXpValue}
                onChange={(e) => setCustomXpValue(e.target.value)}
                placeholder="Ej: 30"
                className="w-28 px-3 py-2 border-2 rounded-lg focus:ring-2 focus:ring-blue-500 text-center font-bold text-lg"
                autoFocus
              />
              <span className="text-sm text-gray-600">XP</span>
            </div>
          </div>
        )}

        {/* Comment */}
        <div className="space-y-2">
          <label className="block text-sm font-medium text-gray-700">
            {requiresRecognitionReason
              ? 'Motivo del reconocimiento (obligatorio)'
              : 'Comentario (opcional)'}
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={requiresRecognitionReason
              ? 'Explica brevemente por qué recibe este reconocimiento...'
              : 'Añade un comentario sobre este reconocimiento...'}
            maxLength={500}
            rows={3}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Info de impacto */}
        <div className={`p-3 rounded-lg ${getBadgeColor(badgeConfig.color)}`}>
          <div className="font-semibold mb-1">Impacto:</div>
          <ul className="text-sm space-y-1">
            <li>• +{effectiveXp} XP para {badgeConfig.name}{useCustomXp ? ' (personalizado)' : ''}</li>
            {badgeConfig.affects_ranking ? (
              <li className="font-bold text-green-700">
                • ✅ El XP nuevo suma al Ranking Global y al Ranking del Curso
              </li>
            ) : (
              <li className="text-gray-600">
                • Se registra en el XP de este valor; no suma a los rankings del curso
              </li>
            )}
          </ul>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            onClick={onClose}
            disabled={granting}
            className="flex-1 px-4 py-2 border rounded-lg hover:bg-gray-50 disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            onClick={() => onGrant(effectiveXp, comment || undefined)}
            disabled={
              granting ||
              !effectiveXpIsValid ||
              (requiresRecognitionReason && comment.trim().length < 3)
            }
            className={`flex-1 px-4 py-2 rounded-lg text-white font-medium disabled:opacity-50 ${
              badgeConfig.color === 'blue' ? 'bg-blue-600 hover:bg-blue-700' :
              badgeConfig.color === 'yellow' ? 'bg-yellow-600 hover:bg-yellow-700' :
              badgeConfig.color === 'purple' ? 'bg-purple-600 hover:bg-purple-700' :
              'bg-green-600 hover:bg-green-700'
            }`}
          >
            {granting ? 'Otorgando...' : `Otorgar ${badgeConfig.icon}`}
          </button>
        </div>
      </div>
    </div>
  );
};

// Función helper para colores
const getBadgeColor = (color: string) => {
  const colors: Record<string, string> = {
    blue: 'bg-blue-100 text-blue-700 border-blue-300',
    yellow: 'bg-yellow-100 text-yellow-700 border-yellow-300',
    purple: 'bg-purple-100 text-purple-700 border-purple-300',
    green: 'bg-green-100 text-green-700 border-green-300'
  };
  return colors[color] || 'bg-gray-100 text-gray-700 border-gray-300';
};
