import {
  collection,
  doc,
  getDocs,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { CourseValueSetting, CourseValueSettingDraft } from '../types/course-value.types';
import { valueCatalogService } from './value-catalog.service';

const RESERVED_RESPONSIBILITY_ID = 'responsabilidad';
// Each setting rule reads the course and catalog, so keep commits below Firestore's access-call limit.
const COURSE_VALUE_SETTINGS_PER_BATCH = 2;

function validateSetting(setting: CourseValueSettingDraft): void {
  if (!setting.value_id.trim()) {
    throw new Error('Cada valor del curso debe tener un identificador estable.');
  }
  if (!setting.name_snapshot.trim() || !setting.description_snapshot.trim()) {
    throw new Error('Cada valor del curso debe conservar nombre y descripción.');
  }
  if (!Number.isFinite(setting.weight) || setting.weight <= 0) {
    throw new Error(`El peso de ${setting.name_snapshot} debe ser positivo.`);
  }
  if (!Number.isFinite(setting.target) || setting.target <= 0) {
    throw new Error(`La meta de ${setting.name_snapshot} debe ser positiva.`);
  }
  if (!Number.isInteger(setting.sort_order) || setting.sort_order < 0) {
    throw new Error('El orden de los valores no es válido.');
  }
}

export const courseValueService = {
  async getForCourse(courseId: string): Promise<CourseValueSetting[]> {
    const snapshot = await getDocs(collection(db, 'courses', courseId, 'value_settings'));
    return snapshot.docs
      .map(setting => ({
        id: setting.id,
        ...setting.data()
      }) as CourseValueSetting)
      .sort((left, right) => left.sort_order - right.sort_order);
  },

  async saveForCourse(
    courseId: string,
    settings: CourseValueSettingDraft[],
    userId: string,
    qrAttendanceEnabled: boolean,
    streakValueId: string,
    rankingValueId = ''
  ): Promise<void> {
    const seenIds = new Set<string>();
    for (const setting of settings) {
      validateSetting(setting);
      if (seenIds.has(setting.value_id)) {
        throw new Error('No se puede repetir un valor en la configuración del curso.');
      }
      seenIds.add(setting.value_id);
    }

    const responsibility = settings.find(
      setting => setting.value_id === RESERVED_RESPONSIBILITY_ID
    );
    if (!responsibility?.is_active) {
      throw new Error('Responsabilidad debe permanecer activa en todos los cursos.');
    }
    if (!settings.some(setting =>
      setting.value_id === streakValueId && setting.is_active
    )) {
      throw new Error('El valor que alimenta la racha debe estar activo en el curso.');
    }
    if (
      rankingValueId &&
      (
        rankingValueId === 'proactividad' ||
        !settings.some(setting =>
          setting.value_id === rankingValueId && setting.is_active
        )
      )
    ) {
      throw new Error('El valor que suma al ranking debe estar activo y no puede ser Proactividad.');
    }
    const punctuality = settings.find(setting => setting.value_id === 'puntualidad');
    if (
      qrAttendanceEnabled &&
      (!punctuality || !punctuality.is_active)
    ) {
      throw new Error('Puntualidad debe estar configurada cuando el módulo QR está activo.');
    }

    const [existingSettings, catalog] = await Promise.all([
      this.getForCourse(courseId),
      valueCatalogService.getAll()
    ]);
    const existingById = new Map(
      existingSettings.map(setting => [setting.value_id, setting])
    );
    const activeCatalogIds = new Set(
      catalog.filter(entry => entry.is_active).map(entry => entry.id)
    );
    const inactiveCatalogIds = new Set(
      catalog.filter(entry => !entry.is_active).map(entry => entry.id)
    );

    for (const setting of settings) {
      const existing = existingById.get(setting.value_id);
      if (!activeCatalogIds.has(setting.value_id) && !existing) {
        throw new Error(`${setting.name_snapshot} ya no está disponible en el catálogo.`);
      }
      if (inactiveCatalogIds.has(setting.value_id) && existing && !existing.is_active &&
          setting.is_active) {
        throw new Error(`${setting.name_snapshot} fue archivado por Admin y no se puede reactivar.`);
      }
      if (
        setting.value_id === 'puntualidad' &&
        setting.is_active !== qrAttendanceEnabled
      ) {
        throw new Error('Puntualidad debe seguir la disponibilidad del módulo QR.');
      }
    }

    const now = Timestamp.now();
    const toStoredSetting = (setting: CourseValueSettingDraft) => {
      const existing = existingById.get(setting.value_id);
      return {
        value_id: setting.value_id,
        name_snapshot: setting.name_snapshot,
        description_snapshot: setting.description_snapshot,
        is_active: setting.is_active,
        weight: setting.weight,
        target: setting.target,
        sort_order: setting.sort_order,
        course_id: courseId,
        created_by: existing?.created_by ?? userId,
        created_at: existing?.created_at ?? now,
        updated_by: userId,
        updated_at: now
      };
    };

    const selectedSetting = settings.find(setting =>
      setting.value_id === streakValueId
    );
    if (!selectedSetting) {
      throw new Error('No se encontró el valor configurado para la racha.');
    }
    await setDoc(
      doc(db, 'courses', courseId, 'value_settings', streakValueId),
      toStoredSetting(selectedSetting)
    );
    if (rankingValueId && rankingValueId !== streakValueId) {
      const selectedRankingSetting = settings.find(setting =>
        setting.value_id === rankingValueId
      );
      if (!selectedRankingSetting) {
        throw new Error('No se encontró el valor configurado para el ranking.');
      }
      await setDoc(
        doc(db, 'courses', courseId, 'value_settings', rankingValueId),
        toStoredSetting(selectedRankingSetting)
      );
    }
    await updateDoc(doc(db, 'courses', courseId), {
      streak_value_id: streakValueId,
      ranking_value_id: rankingValueId,
      updated_at: now
    });

    const otherSettings = settings.filter(setting =>
      setting.value_id !== streakValueId
    );
    for (
      let index = 0;
      index < otherSettings.length;
      index += COURSE_VALUE_SETTINGS_PER_BATCH
    ) {
      const batch = writeBatch(db);
      const settingsBatch = otherSettings.slice(
        index,
        index + COURSE_VALUE_SETTINGS_PER_BATCH
      );
      for (const setting of settingsBatch) {
        batch.set(
          doc(db, 'courses', courseId, 'value_settings', setting.value_id),
          toStoredSetting(setting)
        );
      }
      await batch.commit();
    }
  }
};
