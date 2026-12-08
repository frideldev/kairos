import type {
  GamingPluginDefinition,
  GamingPluginStatus
} from '../types/gaming-plugin.types';

const COMPETITIVE_AUDIT_TRANSITIONS: Record<GamingPluginStatus, GamingPluginStatus[]> = {
  draft: ['open', 'cancelled'],
  open: ['in_review', 'closed', 'cancelled'],
  in_review: ['objected', 'resolved', 'cancelled'],
  objected: ['resolved', 'cancelled'],
  resolved: ['closed'],
  closed: [],
  cancelled: []
};

export const GAMING_PLUGIN_CATALOG: GamingPluginDefinition[] = [
  {
    id: 'competitive-audit',
    name: 'Auditoría Competitiva',
    version: '1.0.0',
    schemaVersion: 1,
    description: 'Dinámica de revisión entre Teams con resolución docente.',
    capabilities: ['team_review', 'teacher_resolution'],
    parameterFields: [],
    transitions: COMPETITIVE_AUDIT_TRANSITIONS,
    validateParameters(value): value is Record<string, unknown> {
      return value !== null &&
        typeof value === 'object' &&
        !Array.isArray(value) &&
        Object.keys(value).length === 0;
    }
  }
];

export function getGamingPluginDefinition(pluginId: string): GamingPluginDefinition | null {
  return GAMING_PLUGIN_CATALOG.find(plugin => plugin.id === pluginId) ?? null;
}
