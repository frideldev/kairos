import { 
  collection, 
  doc, 
  getDocs, 
  setDoc,
  addDoc,
  query, 
  where, 
  orderBy,
  increment,
  Timestamp,
  runTransaction
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { 
  SoftSkillXP, 
  SoftSkillLog, 
  SoftSkillType,
  BadgeType,
  SoftSkillSummary,
  GrantManualXPData,
  MasteryLevel
} from '../types/soft-skill.types';
import { MASTERY_LEVELS } from '../types/soft-skill.types';

/**
 * Servicio para gestionar XP de soft skills (puntualidad, innovación, resiliencia)
 */
export class SoftSkillService {
  private static XP_COLLECTION = 'soft_skills_xp';
  private static LOG_COLLECTION = 'soft_skills_log';

  /**
   * Obtener o crear registro de XP de una soft skill
   */
  private static async getOrCreateXPRecord(
    studentId: string,
    courseId: string,
    worldId: string,
    skillType: BadgeType // Cambiado para soportar proactividad también
  ): Promise<SoftSkillXP> {
    try {
      // Buscar registro existente
      const q = query(
        collection(db, this.XP_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId),
        where('skill_type', '==', skillType)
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
        skill_type: skillType,
        total_xp: 0,
        metadata: this.getDefaultMetadata(skillType),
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
   * Obtener metadata por defecto según el tipo de skill
   */
  private static getDefaultMetadata(skillType: BadgeType): SoftSkillXP['metadata'] {
    switch (skillType) {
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
          current_delivery_streak: 0,
          longest_delivery_streak: 0,
          streak_milestones_credited: []
        };
    }
  }

  /**
   * Actualizar XP de responsabilidad (automático al entregar una misión)
   * Se llama desde progress.service cuando se completa o aprueba una tarea.
   * El XP solo se otorga si la entrega fue a tiempo. NO suma a xp_total (ranking).
   */
  static async updateResponsabilidadXP(
    studentId: string,
    courseId: string,
    worldId: string,
    missionId: string,
    isOnTime: boolean,
    _stageId?: string | null
  ): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        const xpRecord = await this.getOrCreateXPRecord(
          studentId,
          courseId,
          worldId,
          'responsabilidad'
        );

        const xpEarned = isOnTime ? 5 : 0;
        const newTotalXP = xpRecord.total_xp + xpEarned;
        const totalDeliveries = (xpRecord.metadata.total_deliveries || 0) + 1;
        const onTimeCount = (xpRecord.metadata.on_time_count || 0) + (isOnTime ? 1 : 0);
        const lateDeliveryCount = (xpRecord.metadata.late_delivery_count || 0) + (isOnTime ? 0 : 1);
        const onTimeRate = Math.round((onTimeCount / totalDeliveries) * 100);

        let currentDeliveryStreak = xpRecord.metadata.current_delivery_streak || 0;
        currentDeliveryStreak = isOnTime ? currentDeliveryStreak + 1 : 0;
        const longestDeliveryStreak = Math.max(
          xpRecord.metadata.longest_delivery_streak || 0,
          currentDeliveryStreak
        );

        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);
        transaction.update(xpRef, {
          total_xp: newTotalXP,
          'metadata.total_deliveries': totalDeliveries,
          'metadata.on_time_count': onTimeCount,
          'metadata.late_delivery_count': lateDeliveryCount,
          'metadata.on_time_rate': onTimeRate,
          'metadata.current_delivery_streak': currentDeliveryStreak,
          'metadata.longest_delivery_streak': longestDeliveryStreak,
          updated_at: Timestamp.now()
        });

        const logData: Omit<SoftSkillLog, 'id'> = {
          student_id: studentId,
          course_id: courseId,
          world_id: worldId,
          skill_type: 'responsabilidad',
          xp_earned: xpEarned,
          granted_by: 'system',
          granted_at: Timestamp.now(),
          context: {
            mission_id: missionId,
            comment: isOnTime ? 'Entrega a tiempo' : 'Entrega tardía'
          },
          created_at: Timestamp.now()
        };

        const logRef = doc(collection(db, this.LOG_COLLECTION));
        transaction.set(logRef, logData);
      });
    } catch (error) {
      console.error('Error updating responsabilidad XP:', error);
      // No lanzar error — no debe bloquear el flujo de entrega de la tarea
    }
  }

  /**
   * Actualizar XP de puntualidad (automático con QR)
   */
  static async updatePuntualidadXP(
    studentId: string,
    courseId: string,
    worldId: string,
    sessionId: string,
    isPunctual: boolean,
    stageId?: string | null
  ): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        // Obtener o crear registro
        const xpRecord = await this.getOrCreateXPRecord(
          studentId,
          courseId,
          worldId,
          'puntualidad'
        );

        // Calcular nuevo XP y estadísticas
        const xpEarned = isPunctual ? 5 : 0;
        const newTotalXP = xpRecord.total_xp + xpEarned;
        const totalSessions = (xpRecord.metadata.total_sessions || 0) + 1;
        const punctualCount = (xpRecord.metadata.punctual_count || 0) + (isPunctual ? 1 : 0);
        const lateCount = (xpRecord.metadata.late_count || 0) + (isPunctual ? 0 : 1);
        const punctualityRate = Math.round((punctualCount / totalSessions) * 100);
        
        // Calcular racha
        let currentStreak = xpRecord.metadata.current_streak || 0;
        if (isPunctual) {
          currentStreak += 1;
        } else {
          currentStreak = 0;
        }

        // Actualizar registro de XP
        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);
        const stageUpdate = stageId
          ? { [`metadata.stage_sessions.${stageId}`]: increment(1) }
          : {};
        transaction.update(xpRef, {
          total_xp: newTotalXP,
          'metadata.total_sessions': totalSessions,
          'metadata.punctual_count': punctualCount,
          'metadata.late_count': lateCount,
          'metadata.punctuality_rate': punctualityRate,
          'metadata.current_streak': currentStreak,
          ...stageUpdate,
          updated_at: Timestamp.now()
        });

        // Crear log
        const logData: Omit<SoftSkillLog, 'id'> = {
          student_id: studentId,
          course_id: courseId,
          world_id: worldId,
          skill_type: 'puntualidad',
          xp_earned: xpEarned,
          granted_by: 'system',
          granted_at: Timestamp.now(),
          context: {
            session_id: sessionId,
            is_punctual: isPunctual,
            scanned_at: Timestamp.now()
          },
          created_at: Timestamp.now()
        };

        const logRef = doc(collection(db, this.LOG_COLLECTION));
        transaction.set(logRef, logData);
      });
    } catch (error) {
      console.error('Error updating puntualidad XP:', error);
      throw new Error('No se pudo actualizar XP de puntualidad');
    }
  }

  /**
   * Actualizar solo estadísticas de puntualidad sin XP (llegó tarde)
   */
  static async updatePuntualidadStats(
    studentId: string,
    courseId: string,
    worldId: string,
    stageId?: string | null
  ): Promise<void> {
    try {
      const xpRecord = await this.getOrCreateXPRecord(
        studentId,
        courseId,
        worldId,
        'puntualidad'
      );

      const totalSessions = (xpRecord.metadata.total_sessions || 0) + 1;
      const lateCount = (xpRecord.metadata.late_count || 0) + 1;
      const punctualCount = xpRecord.metadata.punctual_count || 0;
      const punctualityRate = Math.round((punctualCount / totalSessions) * 100);

      const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);
      const stageUpdate = stageId
        ? { [`metadata.stage_sessions.${stageId}`]: increment(1) }
        : {};
      await setDoc(xpRef, {
        'metadata.total_sessions': totalSessions,
        'metadata.late_count': lateCount,
        'metadata.punctuality_rate': punctualityRate,
        'metadata.current_streak': 0,
        ...stageUpdate,
        updated_at: Timestamp.now()
      }, { merge: true });
    } catch (error) {
      console.error('Error updating puntualidad stats:', error);
    }
  }

  /**
   * Otorgar XP manual (innovación o resiliencia)
   */
  static async grantManualXP(data: GrantManualXPData): Promise<void> {
    try {
      await runTransaction(db, async (transaction) => {
        // Obtener o crear registro
        const xpRecord = await this.getOrCreateXPRecord(
          data.student_id,
          data.course_id,
          data.world_id,
          data.skill_type
        );

        // Calcular nuevo XP y estadísticas
        const newTotalXP = xpRecord.total_xp + data.xp_amount;

        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);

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
        } else if (data.skill_type === 'resiliencia') {
          const totalRecognitions = (xpRecord.metadata.total_recognitions || 0) + 1;

          transaction.update(xpRef, {
            total_xp: newTotalXP,
            'metadata.total_recognitions': totalRecognitions,
            'metadata.avg_xp_per_recognition': 25,
            updated_at: Timestamp.now()
          });
        }

        // Crear log
        const logData: Omit<SoftSkillLog, 'id'> = {
          student_id: data.student_id,
          course_id: data.course_id,
          world_id: data.world_id,
          skill_type: data.skill_type,
          xp_earned: data.xp_amount,
          granted_by: data.granted_by,
          granted_at: Timestamp.now(),
          context: {
            innovation_level: data.innovation_level,
            mission_id: data.mission_id,
            task_id: data.task_id,
            comment: data.comment,
            recognition_reason: data.recognition_reason
          },
          created_at: Timestamp.now()
        };

        const logRef = doc(collection(db, this.LOG_COLLECTION));
        transaction.set(logRef, logData);
      });
    } catch (error) {
      console.error('Error granting manual XP:', error);
      throw new Error('No se pudo otorgar XP manual');
    }
  }

  /**
   * Obtener resumen completo de soft skills de un estudiante
   */
  static async getSoftSkillSummary(
    studentId: string,
    courseId: string,
    worldId: string
  ): Promise<SoftSkillSummary> {
    try {
      // Obtener XP de las 4 skills/badges
      const puntualidadXP = await this.getOrCreateXPRecord(studentId, courseId, worldId, 'puntualidad');
      const innovacionXP = await this.getOrCreateXPRecord(studentId, courseId, worldId, 'innovacion');
      const resilienciaXP = await this.getOrCreateXPRecord(studentId, courseId, worldId, 'resiliencia');
      const proactividadXP = await this.getOrCreateXPRecord(studentId, courseId, worldId, 'proactividad');
      const responsabilidadXP = await this.getOrCreateXPRecord(studentId, courseId, worldId, 'responsabilidad');

      // Calcular total: puntualidad + innovacion + resiliencia + responsabilidad
      // (responsabilidad incluida porque refleja consistencia con la racha)
      const totalXP = puntualidadXP.total_xp + innovacionXP.total_xp + resilienciaXP.total_xp + responsabilidadXP.total_xp;

      // Determinar nivel de maestría
      const masteryLevel = this.calculateMasteryLevel(totalXP);
      const masteryLevelInfo = MASTERY_LEVELS.find(l => l.level === masteryLevel)!;

      // Calcular XP para siguiente nivel
      const xpToNextLevel = this.calculateXPToNextLevel(totalXP, masteryLevel);

      // Calcular nota
      const calculatedGrade = this.calculateGrade(totalXP);

      return {
        student_id: studentId,
        course_id: courseId,
        world_id: worldId,
        puntualidad_xp: puntualidadXP.total_xp,
        innovacion_xp: innovacionXP.total_xp,
        resiliencia_xp: resilienciaXP.total_xp,
        responsabilidad_xp: responsabilidadXP.total_xp,
        proactividad_xp: proactividadXP.total_xp,
        total_xp: totalXP,
        mastery_level: masteryLevel,
        mastery_level_info: masteryLevelInfo,
        xp_to_next_level: xpToNextLevel,
        calculated_grade: calculatedGrade,
        puntualidad_metadata: puntualidadXP.metadata,
        responsabilidad_metadata: responsabilidadXP.metadata
      };
    } catch (error) {
      console.error('Error getting soft skill summary:', error);
      throw new Error('No se pudo obtener el resumen de soft skills');
    }
  }

  /**
   * Calcular nivel de maestría basado en XP total
   */
  private static calculateMasteryLevel(totalXP: number): MasteryLevel {
    for (const level of MASTERY_LEVELS) {
      if (level.max_xp === null && totalXP >= level.min_xp) {
        return level.level;
      }
      if (level.max_xp !== null && totalXP >= level.min_xp && totalXP <= level.max_xp) {
        return level.level;
      }
    }
    return 'entropia';
  }

  /**
   * Calcular XP necesario para siguiente nivel
   */
  private static calculateXPToNextLevel(totalXP: number, currentLevel: MasteryLevel): number | null {
    if (currentLevel === 'leyenda') {
      return null; // Ya está en el nivel máximo
    }

    const currentLevelIndex = MASTERY_LEVELS.findIndex(l => l.level === currentLevel);
    const nextLevel = MASTERY_LEVELS[currentLevelIndex + 1];
    
    return nextLevel.min_xp - totalXP;
  }

  /**
   * Calcular nota basada en XP total
   */
  private static calculateGrade(totalXP: number): number {
    if (totalXP < 300) return Math.min(50, Math.round(totalXP / 6));
    if (totalXP < 450) return 51 + Math.round((totalXP - 300) / 150 * 18);
    if (totalXP < 600) return 70 + Math.round((totalXP - 450) / 150 * 14);
    if (totalXP < 750) return 85 + Math.round((totalXP - 600) / 150 * 10);
    return 100;
  }

  /**
   * Obtener historial de logs de un estudiante
   */
  static async getStudentLogs(
    studentId: string,
    courseId: string,
    skillType?: SoftSkillType
  ): Promise<SoftSkillLog[]> {
    try {
      let q = query(
        collection(db, this.LOG_COLLECTION),
        where('student_id', '==', studentId),
        where('course_id', '==', courseId)
      );

      if (skillType) {
        q = query(q, where('skill_type', '==', skillType));
      }

      q = query(q, orderBy('granted_at', 'desc'));

      const querySnapshot = await getDocs(q);

      return querySnapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      })) as SoftSkillLog[];
    } catch (error) {
      console.error('Error getting student logs:', error);
      throw new Error('No se pudo obtener el historial');
    }
  }

  /**
   * Obtener XP de una soft skill específica
   */
  static async getSkillXP(
    studentId: string,
    courseId: string,
    worldId: string,
    skillType: SoftSkillType
  ): Promise<SoftSkillXP> {
    return await this.getOrCreateXPRecord(studentId, courseId, worldId, skillType);
  }

  /**
   * Otorgar XP de Responsabilidad por hito de racha global alcanzado.
   * Se llama desde StreakService callers cuando se detecta un nuevo milestone.
   * Idempotente: verifica streak_milestones_credited para no duplicar.
   */
  static async awardStreakMilestoneXP(
    studentId: string,
    courseId: string,
    worldId: string,
    milestoneDay: number
  ): Promise<void> {
    /** XP por hito de racha (días consecutivos) */
    const MILESTONE_XP: Record<number, number> = {
      7:   10,
      14:  15,
      30:  25,
      60:  50,
      100: 100,
      200: 200,
      365: 300
    };

    const xpAmount = MILESTONE_XP[milestoneDay];
    if (!xpAmount) return;

    try {
      await runTransaction(db, async (transaction) => {
        const xpRecord = await this.getOrCreateXPRecord(
          studentId, courseId, worldId, 'responsabilidad'
        );

        // Idempotencia: verificar si este hito ya fue acreditado
        const credited: number[] = xpRecord.metadata.streak_milestones_credited ?? [];
        if (credited.includes(milestoneDay)) return;

        const newTotalXP = xpRecord.total_xp + xpAmount;
        const updatedCredited = [...credited, milestoneDay];

        const xpRef = doc(db, this.XP_COLLECTION, xpRecord.id);
        transaction.update(xpRef, {
          total_xp: newTotalXP,
          'metadata.streak_milestones_credited': updatedCredited,
          updated_at: Timestamp.now()
        });

        const logData: Omit<SoftSkillLog, 'id'> = {
          student_id: studentId,
          course_id: courseId,
          world_id: worldId,
          skill_type: 'responsabilidad',
          xp_earned: xpAmount,
          granted_by: 'system',
          granted_at: Timestamp.now(),
          context: {
            streak_milestone: milestoneDay,
            comment: `🏅 Hito de racha: ${milestoneDay} días consecutivos`
          },
          created_at: Timestamp.now()
        };

        const logRef = doc(collection(db, this.LOG_COLLECTION));
        transaction.set(logRef, logData);
      });
    } catch (error) {
      console.error('Error awarding streak milestone XP:', error);
      // No lanzar — nunca debe bloquear el flujo principal
    }
  }
}
