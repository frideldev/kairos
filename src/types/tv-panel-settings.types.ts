export const TV_PANEL_SECTIONS = [
  'teams',
  'ranking',
  'activity',
  'challenges',
  'qr'
] as const;

export type TvPanelSection = typeof TV_PANEL_SECTIONS[number];
export type TvNamePrivacy = 'full' | 'first_initial' | 'initials';

export interface TvPanelSettings {
  privacy_mode: TvNamePrivacy;
  visible_sections: Record<TvPanelSection, boolean>;
}

export const DEFAULT_TV_PANEL_SETTINGS: TvPanelSettings = {
  privacy_mode: 'first_initial',
  visible_sections: {
    teams: true,
    ranking: true,
    activity: true,
    challenges: true,
    qr: true
  }
};
