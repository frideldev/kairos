import React, { useState, useEffect, useCallback } from 'react';
import { Search, Award, TrendingUp, Users, X } from 'lucide-react';
import { InsigniaService, BADGES_CONFIG, type BadgeConfig } from '../services/insignia.service';
import { userService } from '../services/user.service';
import { enrollmentService } from '../services/enrollment.service';
import type { User } from '../types/user.types';
import type { BadgeType, GrantManualXPData } from '../types/soft-skill.types';

interface BadgesPanelProps {
  courseId: string;
  worldId: string;
  currentUserId: string;
}

interface StudentWithBadges extends User {
  badges: Record<BadgeType, number>;
}

interface BadgeGrantModalData {
  student: User;
  badgeType: BadgeType;
}

/**
 * Panel lateral para otorgar insignias
 * Diseño moderno, optimizado para uso en clase
 */
export const BadgesPanel: React.FC<BadgesPanelProps> = ({ courseId, worldId, currentUserId }) => {
  const [students, setStudents] = useState<StudentWithBadges[]>([]);
  const [filteredStudents, setFilteredStudents] = useState<StudentWithBadges[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [selectedBadge, setSelectedBadge] = useState<BadgeType | 'all'>('all');
  const [grantModal, setGrantModal] = useState<BadgeGrantModalData | null>(null);
  const [granting, setGranting] = useState(false);

  const loadStudentsWithBadges = useCallback(async () => {
    try {
      setLoading(true);
      // Obtener solo los estudiantes inscritos en este curso
      const [enrollments, worldStudents] = await Promise.all([
        enrollmentService.getCourseEnrollments(courseId),
        userService.getByRole(worldId, 'estudiante')
      ]);
      const enrolledIds = new Set(enrollments.map(e => e.user_id));
      const courseStudents = worldStudents.filter(s => enrolledIds.has(s.id));

      // Cargar badges de cada estudiante
      const studentsWithBadges = await Promise.all(
        courseStudents.map(async (student) => {
          const badges = await InsigniaService.getAllBadges(student.id, courseId);
          return {
            ...student,
            badges
          };
        })
      );

      setStudents(studentsWithBadges);
    } catch (error) {
      console.error('Error loading students:', error);
    } finally {
      setLoading(false);
    }
  }, [courseId, worldId]);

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

      const data: GrantManualXPData = {
        student_id: grantModal.student.id,
        course_id: courseId,
        world_id: worldId,
        skill_type: grantModal.badgeType,
        xp_amount: xpAmount,
        granted_by: currentUserId,
        comment,
        // Campos específicos según tipo
        innovation_level: grantModal.badgeType === 'innovacion' 
          ? (xpAmount === 15 ? 'disruptivo' : 'estandar')
          : undefined,
        recognition_reason: ['resiliencia', 'proactividad'].includes(grantModal.badgeType)
          ? comment
          : undefined
      };

      await InsigniaService.grantManualBadge(data);

      // Recargar datos
      await loadStudentsWithBadges();

      setGrantModal(null);
    } catch (error) {
      console.error('Error granting badge:', error);
      alert('Error al otorgar insignia');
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
          {Object.values(BADGES_CONFIG).map((badge) => (
            <button
              key={badge.type}
              onClick={() => setSelectedBadge(badge.type)}
              className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                selectedBadge === badge.type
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
      <div className="space-y-2">
        {filteredStudents.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-lg border">
            <p className="text-gray-500">No se encontraron estudiantes</p>
          </div>
        ) : (
          filteredStudents.map((student) => (
            <StudentBadgeCard
              key={student.id}
              student={student}
              onGrantBadge={(badgeType) => setGrantModal({ student, badgeType })}
            />
          ))
        )}
      </div>

      {/* Modal para otorgar badge */}
      {grantModal && (
        <BadgeGrantModal
          student={grantModal.student}
          badgeConfig={BADGES_CONFIG[grantModal.badgeType]}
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
  onGrantBadge: (badgeType: BadgeType) => void;
}

const StudentBadgeCard: React.FC<StudentBadgeCardProps> = ({ student, onGrantBadge }) => {
  const totalBadgeXP = Object.values(student.badges).reduce((sum, xp) => sum + xp, 0);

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
        {Object.entries(BADGES_CONFIG).map(([type, config]) => {
          const badgeType = type as BadgeType;
          const xp = student.badges[badgeType];
          const count = Math.floor(xp / config.xp_amount);

          return (
            <div
              key={type}
              className={`p-2 rounded-lg border ${getBadgeColor(config.color)} flex items-center justify-between`}
            >
              <span className="font-medium text-sm">
                {config.icon} {config.name}
              </span>
              <span className="font-bold">
                {xp} <span className="text-xs">({count}x)</span>
              </span>
            </div>
          );
        })}
      </div>

      {/* Botones de acción rápida */}
      <div className="grid grid-cols-4 gap-2">
        {Object.values(BADGES_CONFIG).map((config) => (
          <button
            key={config.type}
            onClick={() => onGrantBadge(config.type)}
            className={`p-2 rounded-lg text-center font-medium transition-all hover:scale-105 ${
              config.color === 'blue' ? 'bg-blue-500 hover:bg-blue-600' :
              config.color === 'yellow' ? 'bg-yellow-500 hover:bg-yellow-600' :
              config.color === 'purple' ? 'bg-purple-500 hover:bg-purple-600' :
              'bg-green-500 hover:bg-green-600'
            } text-white`}
            title={`Otorgar ${config.name} (+${config.xp_amount} XP)`}
          >
            {config.icon}
          </button>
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
  badgeConfig: BadgeConfig;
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

  const effectiveXp = useCustomXp && customXpValue !== '' && parseInt(customXpValue) > 0
    ? parseInt(customXpValue)
    : xpAmount;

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

        {/* XP Selection (para innovación y resiliencia) */}
        {badgeConfig.type === 'innovacion' && (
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

        {badgeConfig.type === 'resiliencia' && (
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

        {/* Para tipos sin presets (puntualidad, proactividad, responsabilidad) */}
        {!['innovacion', 'resiliencia'].includes(badgeConfig.type) && (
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
                max="9999"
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
            Comentario (opcional)
          </label>
          <textarea
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Añade un comentario sobre este reconocimiento..."
            rows={3}
            className="w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>

        {/* Info de impacto */}
        <div className={`p-3 rounded-lg ${getBadgeColor(badgeConfig.color)}`}>
          <div className="font-semibold mb-1">Impacto:</div>
          <ul className="text-sm space-y-1">
            <li>• +{effectiveXp} XP para esta insignia{useCustomXp ? ' (personalizado)' : ''}</li>
            {badgeConfig.affects_ranking ? (
              <li className="font-bold text-green-700">• ✅ Suma al ranking (xp_total)</li>
            ) : (
              <li className="text-gray-600">• Solo para nivel de maestría</li>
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
            disabled={granting || (useCustomXp && (customXpValue === '' || parseInt(customXpValue) <= 0))}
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
