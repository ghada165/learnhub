import { api } from './client';

/** A scheduled video session of a course (Jitsi Meet room). */
export interface LiveClass {
  id: number;
  courseId: number;
  courseTitle: string;
  courseSlug: string;
  title: string;
  description: string | null;
  startsAt: string;
  durationMinutes: number;
  /** The room, given to the course's trainer and learners only */
  joinUrl: string;
  /** From 15 minutes before the start until the end */
  joinable: boolean;
  /** Started and not over */
  live: boolean;
  canEdit: boolean;
}

export const liveClassApi = {
  mine: () => api.get<LiveClass[]>('/live-classes/mine').then((r) => r.data),
  forCourse: (courseId: number) => api.get<LiveClass[]>(`/live-classes/course/${courseId}`).then((r) => r.data),
  schedule: (courseId: number, payload: { title: string; description: string | null; startsAt: string; durationMinutes: number }) =>
    api.post<LiveClass>(`/live-classes/course/${courseId}`, payload).then((r) => r.data),
  cancel: (id: number) => api.delete(`/live-classes/${id}`),
};
