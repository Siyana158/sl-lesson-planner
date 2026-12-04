export type LessonLanguage = "Tamil" | "Sinhala" | "English";
export type LanguageCode = "ta" | "si" | "en";
export type SchoolTerm = "Term 1" | "Term 2" | "Term 3";
export type UserRole = "teacher" | "admin";

export interface Profile {
  id: string;
  email?: string;
  full_name: string;
  school_name: string;
  default_language: LanguageCode;
  role?: UserRole;
  is_active?: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface FiveEStep {
  time_minutes: number;
  teacher_activity: string;
  student_activity: string;
}

export interface TeachingLearningProcess {
  engagement: FiveEStep;
  exploration: FiveEStep;
  explanation: FiveEStep;
  elaboration: FiveEStep;
  evaluation: FiveEStep;
}

export interface PeriodPlan {
  period_number: number;
  date: string;
  duration_minutes: number;
  lesson_subtopic: string;
  competency: string;
  competency_level: string;
  learning_outcomes: string[];
  teaching_learning_process: TeachingLearningProcess;
  teaching_aids: string[];
  assessment: string[];
  homework: string;
  remarks?: string;
}

export interface GeneratedLessonContent {
  unit_title: string;
  lesson_topic: string;
  general_notes?: string;
  periods: PeriodPlan[];
}

export interface LessonPlanRecord {
  id: string;
  user_id: string;
  language: LessonLanguage;
  school: string;
  teacher_name: string;
  grade: string;
  subject: string;
  term: SchoolTerm;
  minutes_per_period: number;
  total_periods: number;
  period_dates: string[];
  notes: string | null;
  source_file_url: string | null;
  page_from: number | null;
  page_to: number | null;
  generated_content: GeneratedLessonContent;
  created_at: string;
  updated_at?: string;
}

export interface LessonPlanFormInput {
  language: LessonLanguage;
  school: string;
  teacher_name: string;
  grade: string;
  subject: string;
  term: SchoolTerm;
  minutes_per_period: number;
  total_periods: number;
  period_dates: string[];
  notes: string;
  source_mode: "none" | "url" | "camera" | "upload";
  source_url: string;
  page_from: string;
  page_to: string;
}
