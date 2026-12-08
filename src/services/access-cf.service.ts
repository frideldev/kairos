import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';

type ManageAccessCallableRequest =
  | {
      action: 'createInvitation';
      email: string;
      role: 'docente' | 'estudiante';
      worldId?: string;
      courseId?: string;
      expiresInDays?: number;
    }
  | { action: 'revokeInvitation'; invitationId: string }
  | { action: 'acceptInvitation'; token: string; name?: string }
  | { action: 'approveDocente'; docenteId: string }
  | { action: 'rejectDocente'; docenteId: string; reason: string }
  | { action: 'syncUserClaims'; targetUid?: string };

export interface CreateInvitationCfResponse {
  invitationId: string;
  token: string;
  worldId: string;
  courseId?: string;
  expiresAtMs: number;
}

const callManageAccess = httpsCallable<ManageAccessCallableRequest, unknown>(
  functions,
  'manageAccess'
);

export const accessCfService = {
  async createInvitation(params: {
    email: string;
    role: 'docente' | 'estudiante';
    worldId?: string;
    courseId?: string;
    expiresInDays?: number;
  }): Promise<CreateInvitationCfResponse> {
    const response = await callManageAccess({
      action: 'createInvitation',
      ...params
    });
    return response.data as CreateInvitationCfResponse;
  },

  async revokeInvitation(invitationId: string): Promise<void> {
    await callManageAccess({
      action: 'revokeInvitation',
      invitationId
    });
  },

  async acceptInvitation(token: string, name?: string): Promise<void> {
    await callManageAccess({
      action: 'acceptInvitation',
      token,
      ...(name?.trim() ? { name: name.trim() } : {})
    });
  },

  async approveDocente(docenteId: string): Promise<void> {
    await callManageAccess({
      action: 'approveDocente',
      docenteId
    });
  },

  async rejectDocente(docenteId: string, reason: string): Promise<void> {
    await callManageAccess({
      action: 'rejectDocente',
      docenteId,
      reason
    });
  },

  async syncUserClaims(targetUid?: string): Promise<void> {
    await callManageAccess({
      action: 'syncUserClaims',
      ...(targetUid ? { targetUid } : {})
    });
  }
};
