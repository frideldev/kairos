import { Timestamp } from 'firebase/firestore';

export interface CourseTeamMembership {
  id: string;
  user_id: string;
  course_id: string;
  syndicate_id: string;
  is_active: boolean;
  created_at?: Timestamp;
  joined_at?: Timestamp;
  updated_at?: Timestamp;
  updated_by?: string;
  last_event_id?: string;
}

export interface ResolvedCourseTeamMembership extends CourseTeamMembership {
  source: 'course' | 'legacy';
}

export type TeamMembershipRequestAction = 'join' | 'change' | 'leave';
export type TeamMembershipRequestStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export interface TeamMembershipRequest {
  id: string;
  user_id: string;
  course_id: string;
  action: TeamMembershipRequestAction;
  syndicate_id: string;
  proposed_member_ids: string[];
  status: TeamMembershipRequestStatus;
  created_at: Timestamp;
  updated_at: Timestamp;
  last_event_id: string;
  reviewed_by?: string;
  reviewed_at?: Timestamp;
  rejection_reason?: string;
}

export interface TeamMembershipEvent {
  id: string;
  user_id: string;
  course_id: string;
  action: 'joined' | 'changed' | 'left' | 'removed';
  from_syndicate_id: string | null;
  to_syndicate_id: string | null;
  actor_id: string;
  created_at: Timestamp;
}

export interface TeamMembershipRequestEvent {
  id: string;
  user_id: string;
  course_id: string;
  request_action: TeamMembershipRequestAction;
  request_status: TeamMembershipRequestStatus;
  syndicate_id: string;
  actor_id: string;
  created_at: Timestamp;
}
