import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';
import type {
  GamingPluginInstanceDraft,
  GamingPluginStatus
} from '../types/gaming-plugin.types';

type ManageGamingPluginsCallableRequest =
  | { action: 'setCatalogEnabled'; pluginId: string; isEnabled: boolean }
  | { action: 'setCoursePluginEnabled'; courseId: string; pluginId: string; isEnabled: boolean }
  | { action: 'createInstance'; courseId: string; pluginId: string; draft: GamingPluginInstanceDraft }
  | { action: 'updateDraft'; instanceId: string; draft: GamingPluginInstanceDraft }
  | { action: 'transitionInstance'; instanceId: string; nextStatus: GamingPluginStatus }
  | { action: 'submitWork'; instanceId: string; teamId: string; text: string; evidence: string }
  | { action: 'acceptSubmission'; instanceId: string; teamId: string }
  | { action: 'objectSubmission'; instanceId: string; teamId: string; reason: string; evidence: string }
  | {
      action: 'respondToObjection';
      instanceId: string;
      teamId: string;
      decision: 'accepted' | 'disputed';
      response: string;
      evidence: string;
    }
  | {
      action: 'resolveObjection';
      instanceId: string;
      teamId: string;
      resolution: 'founded' | 'unfounded';
      note: string;
    }
  | { action: 'recordReward'; instanceId: string; auditedTeamId: string };

const callManageGamingPlugins = httpsCallable<ManageGamingPluginsCallableRequest, unknown>(
  functions,
  'manageGamingPlugins'
);

export const gamingPluginsCfService = {
  async setCatalogEnabled(pluginId: string, isEnabled: boolean): Promise<void> {
    await callManageGamingPlugins({ action: 'setCatalogEnabled', pluginId, isEnabled });
  },

  async setCoursePluginEnabled(
    courseId: string,
    pluginId: string,
    isEnabled: boolean
  ): Promise<void> {
    await callManageGamingPlugins({
      action: 'setCoursePluginEnabled',
      courseId,
      pluginId,
      isEnabled
    });
  },

  async createInstance(
    courseId: string,
    pluginId: string,
    draft: GamingPluginInstanceDraft
  ): Promise<string> {
    const response = await callManageGamingPlugins({
      action: 'createInstance',
      courseId,
      pluginId,
      draft
    });
    return (response.data as { instanceId: string }).instanceId;
  },

  async updateDraft(instanceId: string, draft: GamingPluginInstanceDraft): Promise<void> {
    await callManageGamingPlugins({ action: 'updateDraft', instanceId, draft });
  },

  async transitionInstance(instanceId: string, nextStatus: GamingPluginStatus): Promise<void> {
    await callManageGamingPlugins({ action: 'transitionInstance', instanceId, nextStatus });
  },

  async submitWork(instanceId: string, teamId: string, text: string, evidence: string): Promise<void> {
    await callManageGamingPlugins({ action: 'submitWork', instanceId, teamId, text, evidence });
  },

  async acceptSubmission(instanceId: string, teamId: string): Promise<void> {
    await callManageGamingPlugins({ action: 'acceptSubmission', instanceId, teamId });
  },

  async objectSubmission(
    instanceId: string,
    teamId: string,
    reason: string,
    evidence: string
  ): Promise<void> {
    await callManageGamingPlugins({ action: 'objectSubmission', instanceId, teamId, reason, evidence });
  },

  async respondToObjection(
    instanceId: string,
    teamId: string,
    decision: 'accepted' | 'disputed',
    response: string,
    evidence: string
  ): Promise<void> {
    await callManageGamingPlugins({
      action: 'respondToObjection',
      instanceId,
      teamId,
      decision,
      response,
      evidence
    });
  },

  async resolveObjection(
    instanceId: string,
    teamId: string,
    resolution: 'founded' | 'unfounded',
    note: string
  ): Promise<void> {
    await callManageGamingPlugins({
      action: 'resolveObjection',
      instanceId,
      teamId,
      resolution,
      note
    });
  },

  async recordReward(instanceId: string, auditedTeamId: string): Promise<void> {
    await callManageGamingPlugins({ action: 'recordReward', instanceId, auditedTeamId });
  }
};
