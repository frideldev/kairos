import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { localDateStr } from '../utils/dateLocal';
import {
  calculateThermometerWindow,
  DEFAULT_PROACTIVITY_WEIGHTS,
  validateThermometerZoneThresholds
} from '../utils/entrepreneurship-thermometer';
import type {
  ProactivityWeights,
  ThermometerWindowSummary,
  ThermometerXpLog,
  ThermometerZoneThresholds
} from '../utils/entrepreneurship-thermometer';

const LOG_COLLECTION = 'soft_skills_log';
const SETTINGS_COLLECTION = 'entrepreneurship_thermometer_tables';
const SETTINGS_ID = 'zones';

function getWindowStart(asOfDate: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(asOfDate);
  if (!match) throw new Error(`Fecha inválida: ${asOfDate}`);
  const [, year, month, day] = match;
  const end = new Date(Number(year), Number(month) - 1, Number(day));
  if (localDateStr(end) !== asOfDate) throw new Error(`Fecha inválida: ${asOfDate}`);
  end.setDate(end.getDate() - 6);
  return new Date(end.getFullYear(), end.getMonth(), end.getDate());
}

function toThermometerLog(data: Record<string, unknown>): ThermometerXpLog {
  const grantedAt = data.granted_at;
  if (!(grantedAt instanceof Timestamp)) {
    throw new Error('Un registro XP no tiene fecha de otorgamiento válida.');
  }
  if (typeof data.skill_type !== 'string' || typeof data.xp_earned !== 'number') {
    throw new Error('Un registro XP no tiene tipo o puntuación válidos.');
  }
  return {
    date: localDateStr(grantedAt.toDate()),
    skill_type: data.skill_type,
    xp_earned: data.xp_earned
  };
}

function hasValidThresholds(value: unknown): value is ThermometerZoneThresholds {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return typeof candidate.tibia_min_xp === 'number' &&
    typeof candidate.caliente_min_xp === 'number' &&
    typeof candidate.meraki_min_xp === 'number';
}

async function getZoneThresholds(): Promise<ThermometerZoneThresholds | undefined> {
  const snapshot = await getDoc(doc(db, SETTINGS_COLLECTION, SETTINGS_ID));
  if (!snapshot.exists()) return undefined;
  const thresholds = snapshot.data().zone_thresholds;
  if (!hasValidThresholds(thresholds)) {
    throw new Error('La configuración de zonas del Termómetro no es válida.');
  }
  return validateThermometerZoneThresholds(thresholds);
}

async function buildSummary(
  logs: ThermometerXpLog[],
  asOfDate: string,
  weights: ProactivityWeights,
  thresholds: ThermometerZoneThresholds | undefined
): Promise<ThermometerWindowSummary> {
  return calculateThermometerWindow(logs, asOfDate, weights, thresholds);
}

export const entrepreneurshipThermometerService = {
  async getZoneConfiguration(): Promise<ThermometerZoneThresholds | null> {
    return (await getZoneThresholds()) ?? null;
  },

  async saveZoneConfiguration(
    thresholds: ThermometerZoneThresholds,
    userId: string
  ): Promise<void> {
    if (!userId) throw new Error('No se pudo identificar al administrador autenticado.');
    const zoneThresholds = validateThermometerZoneThresholds(thresholds);
    await setDoc(doc(db, SETTINGS_COLLECTION, SETTINGS_ID), {
      zone_thresholds: zoneThresholds,
      updated_by: userId,
      updated_at: serverTimestamp()
    });
  },

  async getForStudent(
    courseId: string,
    studentId: string,
    weights: ProactivityWeights = DEFAULT_PROACTIVITY_WEIGHTS,
    asOfDate = localDateStr()
  ): Promise<ThermometerWindowSummary> {
    if (!courseId || !studentId) {
      throw new Error('Se requiere curso y estudiante para calcular el Termómetro.');
    }
    const logsQuery = query(
      collection(db, LOG_COLLECTION),
      where('student_id', '==', studentId),
      where('course_id', '==', courseId),
      where('granted_at', '>=', Timestamp.fromDate(getWindowStart(asOfDate))),
      orderBy('granted_at', 'desc')
    );
    const [logsSnapshot, thresholds] = await Promise.all([
      getDocs(logsQuery),
      getZoneThresholds()
    ]);
    return buildSummary(
      logsSnapshot.docs.map(log => toThermometerLog(log.data())),
      asOfDate,
      weights,
      thresholds
    );
  },

  async getForCourse(
    courseId: string,
    studentIds: string[],
    weights: ProactivityWeights = DEFAULT_PROACTIVITY_WEIGHTS,
    asOfDate = localDateStr()
  ): Promise<Map<string, ThermometerWindowSummary>> {
    if (!courseId) throw new Error('Se requiere el curso para calcular el Termómetro.');
    if (studentIds.length === 0) return new Map();
    const logsQuery = query(
      collection(db, LOG_COLLECTION),
      where('course_id', '==', courseId),
      where('granted_at', '>=', Timestamp.fromDate(getWindowStart(asOfDate))),
      orderBy('granted_at', 'desc')
    );
    const [logsSnapshot, thresholds] = await Promise.all([
      getDocs(logsQuery),
      getZoneThresholds()
    ]);
    const selectedStudents = new Set(studentIds);
    const logsByStudent = new Map<string, ThermometerXpLog[]>();
    logsSnapshot.docs.forEach(snapshot => {
      const data = snapshot.data();
      const studentId = data.student_id;
      if (typeof studentId !== 'string' || !selectedStudents.has(studentId)) return;
      const logs = logsByStudent.get(studentId) ?? [];
      logs.push(toThermometerLog(data));
      logsByStudent.set(studentId, logs);
    });

    return new Map(await Promise.all(studentIds.map(async studentId => [
      studentId,
      await buildSummary(
        logsByStudent.get(studentId) ?? [],
        asOfDate,
        weights,
        thresholds
      )
    ] as const)));
  }
};
