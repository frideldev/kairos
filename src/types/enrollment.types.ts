import { Timestamp } from 'firebase/firestore';

export interface Enrollment {
  id: string;
  user_id: string;
  course_id: string;
  enrolled_at: Timestamp;
  is_active: boolean;
}

export interface CreateEnrollmentData {
  user_id: string;
  course_id: string;
  is_active?: boolean;
}

export interface EnrollmentWithDetails extends Enrollment {
  user_name?: string;
  user_email?: string;
  course_name?: string;
}
