import { 
  collection, 
  doc, 
  getDocs, 
  query, 
  where, 
  Timestamp,
  runTransaction,
  type Transaction
} from 'firebase/firestore';
import { FEATURE_FLAGS } from '../config/features';
import { db } from '../config/firebase';
import { softSkillsCfService } from './soft-skills-cf.service';
import { getSoftSkillXPDocumentId } from '../utils/course-value-xp';
import type { 
  SoftSkillXP, 
  SoftSkillLog, 
  BadgeType,
  GrantManualXPData
} from '../types/soft-skill.types';
import {
  applyConfiguredValueRankingAward,
  prepareConfiguredValueRankingAward
} from './course-xp.service';
import { mapCourseValueXPByStudent } from '../utils/course-value-xp';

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
    xp_amount: 5
  },
  innovacion: {
    type: 'innovacion',
    name: 'Innovación',
    icon: '💡',
    color: 'yellow',
    description: 'Soluciones creativas y disruptivas',
    xp_amount: 15
  },
  resiliencia: {
    type: 'resiliencia',
    name: 'Resiliencia',
    icon: '🦾',
    color: 'purple',
    description: 'Superación de obstáculos',
    xp_amount: 25
  },
  proactividad: {
    type: 'proactividad',
    name: 'Pro-actividad',
    icon: '⚡',
    color: 'green',
    description: 'Iniciativa y participación activa',
    xp_amount: 5
  },
  responsabilidad: {
    type: 'responsabilidad',
    name: 'Responsabilidad',
    icon: '🎯',
    color: 'orange',
    description: 'Entrega de misiones a tiempo',
    xp_amount: 5
  }
};

/**
 * Servicio para otorgar XP a valores del curso.
 */
export class InsigniaService {
  private static XP_COLLECTION = 'soft_skills_xp';
  private static LOG_COLLECTION = 'soft_skills_log';

  /**
   * Obtener o crear registro de XP de una badge
   */
  private static async getOrCreateXPRecord(
    transaction: Transaction,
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
      const xpRef = querySnapshot.docs[0]?.ref ?? doc(
        db,
        this.XP_COLLECTION,
        getSoftSkillXPDocumentId(studentId, courseId, badgeType)
      );
      const xpSnapshot = await transaction.get(xpRef);
      if (xpSnapshot.exists()) {
        return {
          id: xpSnapshot.id,
          ...xpSnapshot.data()
        } as SoftSkillXP;
      }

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
      transaction.set(xpRef, newRecord);

      return {
        id: xpRef.id,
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
   * Otorgar XP manual a una insignia heredada.
   */
  static async grantManualBadge(data: GrantManualXPData): Promise<void> {
    if (FEATURE_FLAGS.USE_CF_SOFT_SKILLS) {
      await softSkillsCfService.grantBadgeInsignia(data);
      return;
    }

    try {
      const badgeConfig = BADGES_CONFIG[data.skill_type];
      const logRef = doc(collection(db, this.LOG_COLLECTION));

      await runTransaction(db, async (transaction) => {
        const rankingAward = await prepareConfiguredValueRankingAward(
          transaction,
          data.student_id,
          data.course_id,
          data.skill_type,
          data.xp_amount,
          logRef.id,
          data.granted_by
        );

        // 1. Obtener o crear registro de badge
        const xpRecord = await this.getOrCreateXPRecord(
          transaction,
          data.student_id,
          data.course_id,
          data.world_id,
          data.skill_type
        );

        // 2. Calcular nuevo XP total del badge
        const newTotalXP = xpRecord.total_xp + data.xp_amount;
        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);

        // 3. Actualizar según tipo de badge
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

        // Crear log de auditoría (filtrar campos undefined)
        const context: SoftSkillLog['context'] = {};
        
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
          xp_record_id: xpRecord.id,
          xp_earned: data.xp_amount,
          granted_by: data.granted_by,
          granted_at: Timestamp.now(),
          context: context,
          created_at: Timestamp.now()
        };

        transaction.set(logRef, logData);
        applyConfiguredValueRankingAward(
          transaction,
          rankingAward,
          data.xp_amount
        );
      });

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
      const snapshot = await getDocs(query(
        collection(db, this.XP_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId),
        where('skill_type', '==', badgeType)
      ));
      return snapshot.docs.reduce((total, record) => {
        const xp = record.data().total_xp;
        if (typeof xp !== 'number' || !Number.isFinite(xp) || xp < 0) {
          throw new Error(`El acumulado de ${badgeType} no es válido.`);
        }
        return total + xp;
      }, 0);
    } catch (error) {
      console.error('Error getting badge XP:', error);
      return 0;
    }
  }

  /**
   * Obtener todos los badges de un estudiante
   */
  static async getAllCourseValueXP(
    studentId: string,
    courseId: string
  ): Promise<Record<string, number>> {
    try {
      const q = query(
        collection(db, this.XP_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId)
      );

      const querySnapshot = await getDocs(q);
      const xpByValue = mapCourseValueXPByStudent(
        querySnapshot.docs.map(record => record.data() as SoftSkillXP),
        [studentId]
      ).get(studentId);
      return Object.fromEntries(xpByValue ?? []);
    } catch (error) {
      console.error('Error getting course value XP:', error);
      throw new Error('No se pudo obtener el XP de los valores del curso.');
    }
  }
}
