import { httpsCallable } from 'firebase/functions';
import { Timestamp } from 'firebase/firestore';
import { functions } from '../config/firebase-functions';
import type {
  AttendanceAdjustmentAction,
  AttendanceRecord,
  ClassSession
} from '../types/class-session.types';

interface CreateSessionCfPayload {
  action: 'createSession';
  courseId: string;
  session_number: number;
  title: string;
  description?: string;
  qr_valid_duration: number;
  total_students: number;
  scheduled_start_time_ms?: number;
  punctuality_deadline_ms?: number;
  session_duration?: number;
  stage_id?: string | null;
}

interface CreateSessionCfResponse {
  session: {
    id: string;
    course_id: string;
    docente_id: string;
    world_id: string;
    session_number: number;
    title: string;
    description?: string;
    qr_token: string;
    session_code: string;
    qr_valid_duration: number;
    scheduled_start_time_ms?: number;
    punctuality_deadline_ms?: number;
    session_duration?: number;
    stage_id: string | null;
    created_at_ms: number;
    started_at_ms: number;
    ended_at_ms: number | null;
    status: 'scheduled' | 'active' | 'ended';
    total_students: number;
    punctual_count: number;
    late_count: number;
    absent_count: number;
  };
}

interface RotateQrCfResponse {
  sessionId: string;
  qr_token: string;
  updated_at_ms: number;
}

interface RecordAttendanceCfResponse {
  success: boolean;
  is_punctual: boolean;
  xp_earned: number;
  message: string;
  attendance?: {
    id: string;
    session_id: string;
    student_id: string;
    course_id: string;
    world_id: string;
    is_punctual: boolean;
    xp_earned: number;
    status: 'active' | 'voided';
    scanned_at_ms: number;
    created_at_ms: number;
  };
}

interface AdjustAttendanceCfResponse {
  success: boolean;
  attendanceId: string;
  adjustmentAction: AttendanceAdjustmentAction;
  xpDelta: number;
}

type ManageAttendanceCallableRequest =
  | CreateSessionCfPayload
  | { action: 'rotateQr'; sessionId: string }
  | { action: 'recordAttendance'; qrToken?: string; sessionCode?: string }
  | {
      action: 'adjustAttendance';
      attendanceId: string;
      adjustmentAction: AttendanceAdjustmentAction;
      reason: string;
    };

const callManageAttendance = httpsCallable<ManageAttendanceCallableRequest, unknown>(
  functions,
  'manageAttendance'
);

export const attendanceCfService = {
  async createSession(
    courseId: string,
    sessionData: {
      session_number: number;
      title: string;
      description?: string;
      qr_valid_duration: number;
      total_students: number;
      scheduled_start_time?: Timestamp;
      punctuality_deadline?: Timestamp;
      session_duration?: number;
      stage_id?: string | null;
    }
  ): Promise<ClassSession> {
    const response = await callManageAttendance({
      action: 'createSession',
      courseId,
      session_number: sessionData.session_number,
      title: sessionData.title,
      description: sessionData.description,
      qr_valid_duration: sessionData.qr_valid_duration,
      total_students: sessionData.total_students,
      scheduled_start_time_ms: sessionData.scheduled_start_time?.toMillis(),
      punctuality_deadline_ms: sessionData.punctuality_deadline?.toMillis(),
      session_duration: sessionData.session_duration,
      stage_id: sessionData.stage_id ?? null
    });

    const raw = (response.data as CreateSessionCfResponse).session;
    return {
      id: raw.id,
      course_id: raw.course_id,
      docente_id: raw.docente_id,
      world_id: raw.world_id,
      session_number: raw.session_number,
      title: raw.title,
      ...(raw.description !== undefined ? { description: raw.description } : {}),
      qr_token: raw.qr_token,
      session_code: raw.session_code,
      qr_valid_duration: raw.qr_valid_duration,
      ...(raw.scheduled_start_time_ms !== undefined
        ? { scheduled_start_time: Timestamp.fromMillis(raw.scheduled_start_time_ms) }
        : {}),
      ...(raw.punctuality_deadline_ms !== undefined
        ? { punctuality_deadline: Timestamp.fromMillis(raw.punctuality_deadline_ms) }
        : {}),
      ...(raw.session_duration !== undefined ? { session_duration: raw.session_duration } : {}),
      stage_id: raw.stage_id,
      created_at: Timestamp.fromMillis(raw.created_at_ms),
      started_at: Timestamp.fromMillis(raw.started_at_ms),
      ended_at: raw.ended_at_ms !== null ? Timestamp.fromMillis(raw.ended_at_ms) : null,
      status: raw.status,
      total_students: raw.total_students,
      punctual_count: raw.punctual_count,
      late_count: raw.late_count,
      absent_count: raw.absent_count
    };
  },

  async rotateQr(sessionId: string): Promise<string> {
    const response = await callManageAttendance({
      action: 'rotateQr',
      sessionId
    });
    return (response.data as RotateQrCfResponse).qr_token;
  },

  async recordAttendance(params: {
    qrToken?: string;
    sessionCode?: string;
  }): Promise<{
    success: boolean;
    is_punctual: boolean;
    xp_earned: number;
    message: string;
    attendance?: AttendanceRecord;
    debugInfo?: Record<string, unknown> | null;
  }> {
    const response = await callManageAttendance({
      action: 'recordAttendance',
      ...params
    });
    const data = response.data as RecordAttendanceCfResponse;
    return {
      success: data.success,
      is_punctual: data.is_punctual,
      xp_earned: data.xp_earned,
      message: data.message,
      ...(data.attendance
        ? {
            attendance: {
              id: data.attendance.id,
              session_id: data.attendance.session_id,
              student_id: data.attendance.student_id,
              course_id: data.attendance.course_id,
              world_id: data.attendance.world_id,
              is_punctual: data.attendance.is_punctual,
              xp_earned: data.attendance.xp_earned,
              status: data.attendance.status,
              scanned_at: Timestamp.fromMillis(data.attendance.scanned_at_ms),
              created_at: Timestamp.fromMillis(data.attendance.created_at_ms)
            }
          }
        : {}),
      debugInfo: null
    };
  },

  async adjustAttendance(
    attendanceId: string,
    adjustmentAction: AttendanceAdjustmentAction,
    reason: string
  ): Promise<AdjustAttendanceCfResponse> {
    const response = await callManageAttendance({
      action: 'adjustAttendance',
      attendanceId,
      adjustmentAction,
      reason
    });
    return response.data as AdjustAttendanceCfResponse;
  }
};
