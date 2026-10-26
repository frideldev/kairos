import { 
  collection, 
  doc, 
  getDocs, 
  addDoc,
  query, 
  where, 
  Timestamp,
  runTransaction,
  increment
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { 
  SoftSkillXP, 
  SoftSkillLog, 
  BadgeType,
  GrantManualXPData
} from '../types/soft-skill.types';

/**
 * Configuración de badges/insignias
 */
export interface BadgeConfig {
  type: BadgeType;
  name: string;
  icon: string;
  color: string;
  description: string;
  xp_amount: number;
  affects_ranking: boolean; // ✨ Nueva propiedad clave
}

/**
 * Configuración de todas las insignias
 */
export const BADGES_CONFIG: Record<BadgeType, BadgeConfig> = {
  puntualidad: {
    type: 'puntualidad',
    name: 'Puntualidad',
    icon: '⏰',
    color: 'blue',
    description: 'Asistencia puntual a clases',
    xp_amount: 5,
    affects_ranking: false // ❌ NO suma al ranking
  },
  innovacion: {
    type: 'innovacion',
    name: 'Innovación',
    icon: '💡',
    color: 'yellow',
    description: 'Soluciones creativas y disruptivas',
    xp_amount: 15, // o 5 según nivel
    affects_ranking: false // ❌ NO suma al ranking
  },
  resiliencia: {
    type: 'resiliencia',
    name: 'Resiliencia',
    icon: '🦾',
    color: 'purple',
    description: 'Superación de obstáculos',
    xp_amount: 25,
    affects_ranking: false // ❌ NO suma al ranking
  },
  proactividad: {
    type: 'proactividad',
    name: 'Pro-actividad',
    icon: '⚡',
    color: 'green',
    description: 'Iniciativa y participación activa',
    xp_amount: 5,
    affects_ranking: true // ✅ SÍ suma al ranking
  },
  responsabilidad: {
    type: 'responsabilidad',
    name: 'Responsabilidad',
    icon: '🎯',
    color: 'orange',
    description: 'Entrega de misiones a tiempo',
    xp_amount: 5,
    affects_ranking: false // ❌ NO suma al ranking
  }
};

/**
 * Servicio para gestionar insignias con lógica dual
 * - Soft Skills (Puntualidad, Innovación, Resiliencia): NO afectan xp_total
 * - Pro-actividad: SÍ afecta xp_total (ranking)
 */
export class InsigniaService {
  private static XP_COLLECTION = 'soft_skills_xp';
  private static LOG_COLLECTION = 'soft_skills_log';

  /**
   * Obtener o crear registro de XP de una badge
   */
  private static async getOrCreateXPRecord(
    studentId: string,
    courseId: string,
    worldId: string,
    badgeType: BadgeType
  ): Promise<SoftSkillXP> {
    try {
      // Buscar registro existente
      const q = query(
        collection(db, this.XP_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId),
        where('skill_type', '==', badgeType)
      );

      const querySnapshot = await getDocs(q);

      if (!querySnapshot.empty) {
        const doc = querySnapshot.docs[0];
        return {
          id: doc.id,
          ...doc.data()
        } as SoftSkillXP;
      }

      // Crear nuevo registro
      const newRecord: Omit<SoftSkillXP, 'id'> = {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        skill_type: badgeType,
        total_xp: 0,
        metadata: this.getDefaultMetadata(badgeType),
        created_at: Timestamp.now(),
        updated_at: Timestamp.now()
      };

      const docRef = await addDoc(collection(db, this.XP_COLLECTION), newRecord);

      return {
        id: docRef.id,
        ...newRecord
      };
    } catch (error) {
      console.error('Error getting/creating XP record:', error);
      throw new Error('No se pudo obtener el registro de XP');
    }
  }

  /**
   * Obtener metadata por defecto según el tipo de badge
   */
  private static getDefaultMetadata(badgeType: BadgeType): SoftSkillXP['metadata'] {
    switch (badgeType) {
      case 'puntualidad':
        return {
          total_sessions: 0,
          punctual_count: 0,
          late_count: 0,
          punctuality_rate: 0,
          current_streak: 0
        };
      case 'innovacion':
        return {
          total_evaluations: 0,
          estandar_count: 0,
          disruptivo_count: 0,
          quality_ratio: 0
        };
      case 'resiliencia':
        return {
          total_recognitions: 0,
          avg_xp_per_recognition: 25
        };
      case 'proactividad':
        return {
          total_recognitions: 0,
          avg_xp_per_recognition: 5
        };
      case 'responsabilidad':
        return {
          total_deliveries: 0,
          on_time_count: 0,
          late_delivery_count: 0,
          on_time_rate: 0,
          current_delivery_streak: 0
        };
    }
  }

  /**
   * Otorgar insignia manualmente
   * ✨ LÓGICA DUAL: Solo pro-actividad suma al xp_total
   */
  static async grantManualBadge(data: GrantManualXPData): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        // 1. Obtener o crear registro de badge
        const xpRecord = await this.getOrCreateXPRecord(
          data.student_id,
          data.course_id,
          data.world_id,
          data.skill_type
        );

        // 2. Calcular nuevo XP total del badge
        const newTotalXP = xpRecord.total_xp + data.xp_amount;
        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);

        // 3. Actualizar según tipo de badge
        const badgeConfig = BADGES_CONFIG[data.skill_type];

        if (data.skill_type === 'innovacion') {
          const totalEvaluations = (xpRecord.metadata.total_evaluations || 0) + 1;
          const estandarCount = (xpRecord.metadata.estandar_count || 0) + 
            (data.innovation_level === 'estandar' ? 1 : 0);
          const disruptivoCount = (xpRecord.metadata.disruptivo_count || 0) + 
            (data.innovation_level === 'disruptivo' ? 1 : 0);
          const qualityRatio = Math.round((disruptivoCount / totalEvaluations) * 100);

          transaction.update(xpRef, {
            total_xp: newTotalXP,
            'metadata.total_evaluations': totalEvaluations,
            'metadata.estandar_count': estandarCount,
            'metadata.disruptivo_count': disruptivoCount,
            'metadata.quality_ratio': qualityRatio,
            updated_at: Timestamp.now()
          });
        } else if (data.skill_type === 'resiliencia' || data.skill_type === 'proactividad') {
          const totalRecognitions = (xpRecord.metadata.total_recognitions || 0) + 1;

          transaction.update(xpRef, {
            total_xp: newTotalXP,
            'metadata.total_recognitions': totalRecognitions,
            'metadata.avg_xp_per_recognition': badgeConfig.xp_amount,
            updated_at: Timestamp.now()
          });
        }

        // 4. ✨ CLAVE: Solo pro-actividad actualiza xp_total (ranking)
        if (badgeConfig.affects_ranking) {
          const userRef = doc(db, 'users', data.student_id);
          transaction.update(userRef, {
            xp_total: increment(data.xp_amount)
          });
          console.log(`✅ Pro-actividad: ${data.xp_amount} XP sumado al ranking`);
        } else {
          console.log(`ℹ️ ${badgeConfig.name}: ${data.xp_amount} XP NO sumado al ranking (solo maestría)`);
        }

        // 5. Crear log de auditoría (filtrar campos undefined)
        const context: any = {};
        
        // Solo agregar campos que tengan valor
        if (data.innovation_level) context.innovation_level = data.innovation_level;
        if (data.mission_id) context.mission_id = data.mission_id;
        if (data.task_id) context.task_id = data.task_id;
        if (data.comment) context.comment = data.comment;
        if (data.recognition_reason) context.recognition_reason = data.recognition_reason;

        const logData: Omit<SoftSkillLog, 'id'> = {
          student_id: data.student_id,
          course_id: data.course_id,
          world_id: data.world_id,
          skill_type: data.skill_type,
          xp_earned: data.xp_amount,
          granted_by: data.granted_by,
          granted_at: Timestamp.now(),
          context: context,
          created_at: Timestamp.now()
        };

        const logRef = doc(collection(db, this.LOG_COLLECTION));
        transaction.set(logRef, logData);
      });

      const badgeConfig = BADGES_CONFIG[data.skill_type];
      console.log(`✅ Badge ${badgeConfig.name} otorgado exitosamente`);
    } catch (error) {
      console.error('Error granting badge:', error);
      throw new Error('No se pudo otorgar la insignia');
    }
  }

  /**
   * Obtener historial de badges de un estudiante
   */
  static async getBadgeHistory(
    studentId: string,
    courseId: string,
    badgeType?: BadgeType
  ): Promise<SoftSkillLog[]> {
    try {
      let q = query(
        collection(db, this.LOG_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId)
      );

      if (badgeType) {
        q = query(q, where('skill_type', '==', badgeType));
      }

      const querySnapshot = await getDocs(q);
      
      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as SoftSkillLog));
    } catch (error) {
      console.error('Error getting badge history:', error);
      throw new Error('No se pudo obtener el historial de badges');
    }
  }

  /**
   * Obtener XP total de un badge específico
   */
  static async getBadgeXP(
    studentId: string,
    courseId: string,
    badgeType: BadgeType
  ): Promise<number> {
    try {
      const xpRecord = await this.getOrCreateXPRecord(
        studentId,
        courseId,
        '', // worldId no es crítico aquí
        badgeType
      );
      return xpRecord.total_xp;
    } catch (error) {
      console.error('Error getting badge XP:', error);
      return 0;
    }
  }

  /**
   * Obtener todos los badges de un estudiante
   */
  static async getAllBadges(
    studentId: string,
    courseId: string
  ): Promise<Record<BadgeType, number>> {
    try {
      const q = query(
        collection(db, this.XP_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId)
      );

      const querySnapshot = await getDocs(q);
      
      const badgesXP: Partial<Record<BadgeType, number>> = {};
      
      querySnapshot.docs.forEach(doc => {
        const data = doc.data() as SoftSkillXP;
        badgesXP[data.skill_type] = data.total_xp;
      });

      // Inicializar todos los badges en 0 si no existen
      return {
        puntualidad: badgesXP.puntualidad || 0,
        innovacion: badgesXP.innovacion || 0,
        resiliencia: badgesXP.resiliencia || 0,
        responsabilidad: badgesXP.responsabilidad || 0,
        proactividad: badgesXP.proactividad || 0
      };
    } catch (error) {
      console.error('Error getting all badges:', error);
      throw new Error('No se pudieron obtener los badges');
    }
  }
}
