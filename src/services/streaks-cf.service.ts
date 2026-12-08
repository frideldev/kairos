import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';
import type { CreateAbsenceJustification } from '../types/absence-justification.types';

type ManageStreaksCallableRequest =
  | { action: 'buyShield'; courseId: string }
  | { action: 'activateShield'; courseId: string }
  | {
      action: 'createJustification';
      studentId: string;
      courseId: string;
      absenceDate: string;
      reason: string;
      category: CreateAbsenceJustification['category'];
      protectsStreak: boolean;
      evidenceNote?: string;
    }
  | {
      action: 'revokeJustification';
      justificationId: string;
      revokeReason: string;
    };

const callManageStreaks = httpsCallable<ManageStreaksCallableRequest, unknown>(
  functions,
  'manageStreaks'
);

export const streaksCfService = {
  async buyShield(courseId: string): Promise<{ success: boolean; message: string }> {
    const response = await callManageStreaks({
      action: 'buyShield',
      courseId
    });
    const data = response.data as { success: boolean; message: string };
    return { success: data.success, message: data.message };
  },

  async activateShield(courseId: string): Promise<{ success: boolean; message: string }> {
    const response = await callManageStreaks({
      action: 'activateShield',
      courseId
    });
    const data = response.data as { success: boolean; message: string };
    return { success: data.success, message: data.message };
  },

  async createJustification(data: CreateAbsenceJustification): Promise<string> {
    const response = await callManageStreaks({
      action: 'createJustification',
      studentId: data.student_id,
      courseId: data.course_id,
      absenceDate: data.absence_date,
      reason: data.reason,
      category: data.category,
      protectsStreak: data.protects_streak
    });
    return (response.data as { justificationId: string }).justificationId;
  },

  async revokeJustification(justificationId: string, revokeReason: string): Promise<void> {
    await callManageStreaks({
      action: 'revokeJustification',
      justificationId,
      revokeReason
    });
  }
};
