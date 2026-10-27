import {
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  where,
  QueryConstraint
} from 'firebase/firestore';
import { coursesCollection, serverTimestamp } from '../config/firebase';
import type { Course, CreateCourseData, UpdateCourseData } from '../types/course.types';
import { courseMembershipService } from './course-membership.service';
import { normalizeCourseModules } from '../constants/courseModules';

export const courseService = {
  // Create
  async create(data: CreateCourseData): Promise<string> {
    const courseData = {
      ...data,
      modules: normalizeCourseModules(data.modules),
      is_active: data.is_active ?? true,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    };
    const docRef = await addDoc(coursesCollection, courseData);
    return docRef.id;
  },

  // Read
  async getById(id: string): Promise<Course | null> {
    const docRef = doc(coursesCollection, id);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const course = { id: docSnap.id, ...docSnap.data() } as Course;
      return { ...course, modules: normalizeCourseModules(course.modules) };
    }
    return null;
  },

  async getEnrolledByUserId(userId: string): Promise<Course[]> {
    const memberships = await courseMembershipService.getActiveForUser(userId);
    const courseIds = [...new Set(memberships.map(membership => membership.course_id))];
    const courses = await Promise.all(courseIds.map(courseId => this.getById(courseId)));
    return courses
      .filter((course): course is Course => course !== null && course.is_active)
      .sort((left, right) => left.name.localeCompare(right.name));
  },

  async getAll(constraints: QueryConstraint[] = []): Promise<Course[]> {
    const q = query(coursesCollection, ...constraints);
    const querySnapshot = await getDocs(q);
    return querySnapshot.docs.map(doc => {
      const course = { id: doc.id, ...doc.data() } as Course;
      return { ...course, modules: normalizeCourseModules(course.modules) };
    });
  },

  async getByWorldId(worldId: string): Promise<Course[]> {
    // Obtener cursos sin ordenar para evitar índices compuestos
    const courses = await this.getAll([
      where('world_id', '==', worldId),
      where('is_active', '==', true)
    ]);
    // Ordenar en memoria
    return courses.sort((a, b) => a.name.localeCompare(b.name));
  },

  async getByDocenteId(docenteId: string): Promise<Course[]> {
    const courses = await this.getAll([
      where('docente_id', '==', docenteId),
      where('is_active', '==', true)
    ]);
    return courses.sort((a, b) => a.name.localeCompare(b.name));
  },

  // Update
  async update(id: string, data: UpdateCourseData): Promise<void> {
    const docRef = doc(coursesCollection, id);
    await updateDoc(docRef, {
      ...data,
      updated_at: serverTimestamp()
    });
  },

  // Soft delete
  async softDelete(id: string): Promise<void> {
    await this.update(id, { is_active: false });
  },

  // Hard delete
  async delete(id: string): Promise<void> {
    const docRef = doc(coursesCollection, id);
    await deleteDoc(docRef);
  },

  // Enrollment methods
  async enrollStudent(userId: string, courseId: string): Promise<void> {
    const { enrollmentService } = await import('./enrollment.service');
    await enrollmentService.enroll({ user_id: userId, course_id: courseId });
  },

  async unenrollStudent(userId: string, courseId: string): Promise<void> {
    const { enrollmentService } = await import('./enrollment.service');
    await enrollmentService.unenroll(userId, courseId);
  },

  async isStudentEnrolled(userId: string, courseId: string): Promise<boolean> {
    const { enrollmentService } = await import('./enrollment.service');
    return enrollmentService.isEnrolled(userId, courseId);
  },

  async getEnrolledStudentIds(courseId: string): Promise<string[]> {
    const { enrollmentService } = await import('./enrollment.service');
    const enrollments = await enrollmentService.getCourseEnrollments(courseId);
    return enrollments.map(e => e.user_id);
  },

  async getStudentCourseIds(userId: string): Promise<string[]> {
    const { enrollmentService } = await import('./enrollment.service');
    return enrollmentService.getUserCourseIds(userId);
  }
};
