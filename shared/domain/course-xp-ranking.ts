export interface CourseXPRecord {
  student_id: string;
  delta: number;
  source_type: string;
  source_id: string;
}

export interface CourseProgressRecord {
  id: string;
  user_id: string;
  mission_id: string;
  status: string;
  approval_status?: string | null;
  xp_earned?: number;
  mission_xp_awarded?: number;
}

export interface CourseSoftSkillRecord {
  id: string;
  student_id: string;
  skill_type: string;
  xp_earned: number;
}

export interface CourseGamingRewardRecord {
  instance_id: string;
  audited_team_id: string;
  eligible_user_ids: string[];
  xp_delta: number;
}

export function aggregateCourseXPByUser(
  ledger: CourseXPRecord[],
  progress: CourseProgressRecord[],
  softSkills: CourseSoftSkillRecord[],
  gamingRewards: CourseGamingRewardRecord[]
): Map<string, number> {
  const totals = new Map<string, number>();
  const recordedGamingAwards = new Set<string>();
  const recordedTasks = new Set<string>();
  const recordedManualMissionAwards = new Set<string>();
  const recordedProactivity = new Set<string>();
  ledger.forEach(entry => {
    totals.set(entry.student_id, (totals.get(entry.student_id) ?? 0) + entry.delta);
    if (entry.source_type === 'gaming_audit') {
      recordedGamingAwards.add(`${entry.source_id}:${entry.student_id}`);
    } else if (entry.source_type === 'task') {
      recordedTasks.add(entry.source_id);
    } else if (entry.source_type === 'manual_mission') {
      recordedManualMissionAwards.add(`${entry.student_id}:${entry.source_id}`);
    } else if (entry.source_type === 'proactivity') {
      recordedProactivity.add(entry.source_id);
    }
  });
  progress.forEach(record => {
    if (
      record.status === 'completed' &&
      (record.approval_status === 'approved' || record.approval_status == null) &&
      typeof record.xp_earned === 'number' &&
      record.xp_earned > 0 &&
      !recordedTasks.has(record.id)
    ) {
      totals.set(record.user_id, (totals.get(record.user_id) ?? 0) + record.xp_earned);
    }

    const manualAwardKey = `${record.user_id}:${record.mission_id}`;
    if (
      typeof record.mission_xp_awarded === 'number' &&
      record.mission_xp_awarded > 0 &&
      !recordedManualMissionAwards.has(manualAwardKey)
    ) {
      recordedManualMissionAwards.add(manualAwardKey);
      totals.set(
        record.user_id,
        (totals.get(record.user_id) ?? 0) + record.mission_xp_awarded
      );
    }
  });
  softSkills.forEach(record => {
    if (
      record.skill_type === 'proactividad' &&
      record.xp_earned > 0 &&
      !recordedProactivity.has(record.id)
    ) {
      totals.set(
        record.student_id,
        (totals.get(record.student_id) ?? 0) + record.xp_earned
      );
    }
  });
  gamingRewards.forEach(reward => {
    const sourceId = `${reward.instance_id}/${reward.audited_team_id}`;
    reward.eligible_user_ids.forEach(studentId => {
      if (recordedGamingAwards.has(`${sourceId}:${studentId}`)) return;
      totals.set(studentId, (totals.get(studentId) ?? 0) + reward.xp_delta);
    });
  });
  return totals;
}
