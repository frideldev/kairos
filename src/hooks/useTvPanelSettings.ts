import { useCallback, useEffect, useState } from 'react';
import { tvPanelSettingsService } from '../services/tv-panel-settings.service';
import {
  DEFAULT_TV_PANEL_SETTINGS,
  type TvPanelSettings
} from '../types/tv-panel-settings.types';

interface SettingsState {
  courseId: string;
  settings: TvPanelSettings;
  loading: boolean;
  saving: boolean;
  error: string | null;
}

export function useTvPanelSettings(courseId: string | undefined, userId: string | undefined) {
  const [state, setState] = useState<SettingsState>({
    courseId: '',
    settings: DEFAULT_TV_PANEL_SETTINGS,
    loading: true,
    saving: false,
    error: null
  });

  useEffect(() => {
    if (!courseId) return;
    return tvPanelSettingsService.subscribe(
      courseId,
      settings => setState({
        courseId,
        settings,
        loading: false,
        saving: false,
        error: null
      }),
      error => {
        console.error('Panel TV: no se pudo leer la configuración', error);
        setState(current => ({
          ...current,
          courseId,
          loading: false,
          error: error.message
        }));
      }
    );
  }, [courseId]);

  const saveSettings = useCallback(async (settings: TvPanelSettings) => {
    if (!courseId || !userId) {
      setState(current => ({
        ...current,
        courseId: courseId ?? '',
        error: 'No se pudo identificar el curso o el docente para guardar la configuración.'
      }));
      return;
    }
    setState(current => ({ ...current, courseId, saving: true, error: null }));
    try {
      await tvPanelSettingsService.save(courseId, userId, settings);
      setState(current => ({
        ...current,
        courseId,
        saving: false
      }));
    } catch (error) {
      console.error('Panel TV: error al guardar la configuración', error);
      setState(current => ({
        ...current,
        courseId,
        saving: false,
        error: error instanceof Error ? error.message : 'No se pudo guardar la configuración.'
      }));
    }
  }, [courseId, userId]);

  const current = state.courseId === courseId ? state : null;
  return {
    settings: current?.settings ?? DEFAULT_TV_PANEL_SETTINGS,
    loading: !current || current.loading,
    saving: current?.saving ?? false,
    error: current?.error ?? null,
    saveSettings
  };
}
