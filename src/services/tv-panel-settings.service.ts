import {
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type DocumentData,
  type Unsubscribe
} from 'firebase/firestore';
import { db } from '../config/firebase';
import {
  DEFAULT_TV_PANEL_SETTINGS,
  TV_PANEL_SECTIONS,
  type TvNamePrivacy,
  type TvPanelSettings
} from '../types/tv-panel-settings.types';

const settingsRef = (courseId: string) =>
  doc(db, 'courses', courseId, 'tv_panel_settings', 'display');

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseSettings(data: DocumentData): TvPanelSettings {
  const privacy = data.privacy_mode;
  const sections = data.visible_sections;
  if (
    typeof privacy !== 'string' ||
    !['full', 'first_initial', 'initials'].includes(privacy) ||
    !isRecord(sections) ||
    !TV_PANEL_SECTIONS.every(section => typeof sections[section] === 'boolean') ||
    TV_PANEL_SECTIONS.some(section => !(section in sections)) ||
    !TV_PANEL_SECTIONS.some(section => sections[section] === true)
  ) {
    throw new Error('La configuración guardada del Panel TV no es válida.');
  }
  return {
    privacy_mode: privacy as TvNamePrivacy,
    visible_sections: Object.fromEntries(
      TV_PANEL_SECTIONS.map(section => [section, sections[section]])
    ) as TvPanelSettings['visible_sections']
  };
}

export const tvPanelSettingsService = {
  subscribe(
    courseId: string,
    onSettings: (settings: TvPanelSettings) => void,
    onError: (error: Error) => void
  ): Unsubscribe {
    return onSnapshot(settingsRef(courseId), snapshot => {
      try {
        onSettings(snapshot.exists()
          ? parseSettings(snapshot.data())
          : DEFAULT_TV_PANEL_SETTINGS);
      } catch (error) {
        onError(error instanceof Error ? error : new Error('No se pudo leer la configuración del Panel TV.'));
      }
    }, error => onError(error));
  },

  async save(
    courseId: string,
    userId: string,
    settings: TvPanelSettings
  ): Promise<void> {
    const checked = parseSettings({
      privacy_mode: settings.privacy_mode,
      visible_sections: settings.visible_sections
    });
    await setDoc(settingsRef(courseId), {
      course_id: courseId,
      ...checked,
      updated_by: userId,
      updated_at: serverTimestamp()
    });
  }
};
