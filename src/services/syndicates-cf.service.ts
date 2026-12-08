import { httpsCallable } from 'firebase/functions';
import { functions } from '../config/firebase-functions';
import type { CreateSyndicate, UpdateSyndicate } from '../types/syndicate.types';

type ManageSyndicatesCallableRequest =
  | {
      action: 'createSyndicate';
      courseId: string;
      name: string;
      maxMembers: number;
      isActive?: boolean;
    }
  | {
      action: 'updateSyndicate';
      syndicateId: string;
      name?: string;
      maxMembers?: number;
      isActive?: boolean;
    }
  | {
      action: 'requestJoin';
      courseId: string;
      syndicateId: string;
      proposedMemberIds?: string[];
    }
  | { action: 'requestLeave'; courseId: string }
  | { action: 'cancelRequest'; courseId: string }
  | { action: 'approveRequest'; studentId: string; courseId: string }
  | { action: 'rejectRequest'; studentId: string; courseId: string; reason?: string }
  | { action: 'assignStudent'; studentId: string; courseId: string; syndicateId: string }
  | { action: 'removeStudent'; studentId: string; courseId: string; syndicateId: string };

const callManageSyndicates = httpsCallable<ManageSyndicatesCallableRequest, unknown>(
  functions,
  'manageSyndicates'
);

export const syndicatesCfService = {
  async createSyndicate(data: CreateSyndicate): Promise<string> {
    const response = await callManageSyndicates({
      action: 'createSyndicate',
      courseId: data.course_id,
      name: data.name,
      maxMembers: data.max_members,
      ...(data.is_active !== undefined ? { isActive: data.is_active } : {})
    });
    return (response.data as { syndicateId: string }).syndicateId;
  },

  async updateSyndicate(syndicateId: string, data: UpdateSyndicate): Promise<void> {
    await callManageSyndicates({
      action: 'updateSyndicate',
      syndicateId,
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.max_members !== undefined ? { maxMembers: data.max_members } : {}),
      ...(data.is_active !== undefined ? { isActive: data.is_active } : {})
    });
  },

  async requestJoin(
    courseId: string,
    syndicateId: string,
    proposedMemberIds?: string[]
  ): Promise<void> {
    await callManageSyndicates({
      action: 'requestJoin',
      courseId,
      syndicateId,
      ...(proposedMemberIds ? { proposedMemberIds } : {})
    });
  },

  async requestLeave(courseId: string): Promise<void> {
    await callManageSyndicates({
      action: 'requestLeave',
      courseId
    });
  },

  async cancelRequest(courseId: string): Promise<void> {
    await callManageSyndicates({
      action: 'cancelRequest',
      courseId
    });
  },

  async approveRequest(studentId: string, courseId: string): Promise<void> {
    await callManageSyndicates({
      action: 'approveRequest',
      studentId,
      courseId
    });
  },

  async rejectRequest(
    studentId: string,
    courseId: string,
    reason?: string
  ): Promise<void> {
    await callManageSyndicates({
      action: 'rejectRequest',
      studentId,
      courseId,
      ...(reason?.trim() ? { reason: reason.trim() } : {})
    });
  },

  async assignStudent(
    studentId: string,
    courseId: string,
    syndicateId: string
  ): Promise<void> {
    await callManageSyndicates({
      action: 'assignStudent',
      studentId,
      courseId,
      syndicateId
    });
  },

  async removeStudent(
    studentId: string,
    courseId: string,
    syndicateId: string
  ): Promise<void> {
    await callManageSyndicates({
      action: 'removeStudent',
      studentId,
      courseId,
      syndicateId
    });
  }
};
