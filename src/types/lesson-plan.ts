export type LessonLanguage = "Tamil" | "Sinhala" | "English";
export type LanguageCode = "ta" | "si" | "en";
export type SchoolTerm = "Term 1" | "Term 2" | "Term 3";
export type UserRole = "teacher" | "admin";
export type SchoolSection = "secondary" | "primary" | "reform_g6";
export type PlanMode = "full" | "template";
export type LessonPlanFormat = "general" | "english" | "primary";
export type DownloadStatus = "none" | "pending" | "approved" | "rejected";

export interface DownloadGateSettings {
  require_approval: boolean;
  template_price_lkr: number;
  full_price_lkr: number;
  contact_phone?: string;
}

export interface Profile {
  id: string;
  email?: string;
  full_name: string;
  school_name: string;
  default_language: LanguageCode;
  school_logo_url?: string | null;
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

export interface WorksheetMcq {
  question: string;
  options: string[];
  correct_answer: string;
}

export interface WorksheetStructured {
  question: string;
  marks: number;
  model_answer: string;
}

export interface WorksheetContent {
  title: string;
  instructions: string;
  total_marks: number;
  mcqs: WorksheetMcq[];
  structured_questions: WorksheetStructured[];
}

export interface GeneratedLessonContent {
  unit_title: string;
  lesson_topic: string;
  general_notes?: string;
  periods: PeriodPlan[];
  worksheet?: WorksheetContent;
}

export interface TermSchemeWeek {
  week_number: number;
  unit_topic: string;
  competency: string;
  competency_level: string;
  periods: number;
  teaching_aids: string;
  remarks?: string;
}

export interface TermSchemeContent {
  scheme_title: string;
  weeks: TermSchemeWeek[];
}

export interface TermSchemeRecord {
  id: string;
  user_id?: string;
  language: LessonLanguage;
  school: string;
  teacher_name: string;
  grade: string;
  subject: string;
  term: SchoolTerm;
  total_weeks: number;
  periods_per_week: number;
  notes?: string | null;
  generated_content: TermSchemeContent;
  created_at: string;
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
  section?: SchoolSection;
  plan_mode?: PlanMode;
  lp_format?: LessonPlanFormat;
  price_lkr?: number;
  download_status?: DownloadStatus;
  generated_content: GeneratedLessonContent;
  created_at: string;
  updated_at?: string;
}

export interface AnnualSchemeTermBlock {
  term_number: 1 | 2 | 3;
  term_label: string;
  start_date: string;
  school_days: number;
  allocated_periods: number;
  items: Array<{
    week_range: string;
    code: string;
    unit_or_module: string;
    competency_or_outcome: string;
    periods: number;
    teaching_aids: string;
    remarks?: string;
  }>;
}

export interface AnnualSchemeContent {
  scheme_title: string;
  calendar_label: string;
  section_label: string;
  terms: AnnualSchemeTermBlock[];
}

export interface AnnualSchemeRecord {
  id: string;
  user_id?: string;
  language: LessonLanguage;
  section: SchoolSection;
  school_type: string;
  school: string;
  teacher_name: string;
  grade: string;
  subject: string;
  weekly_periods: number;
  annual_periods: number;
  plan_mode: PlanMode;
  price_lkr: number;
  download_status: DownloadStatus;
  calendar_config: {
    starts: [string, string, string];
    days: [number, number, number];
  };
  generated_content: AnnualSchemeContent;
  created_at: string;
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
  section: SchoolSection;
  plan_mode: PlanMode;
  lp_format: LessonPlanFormat;
  source_mode: "none" | "url" | "camera" | "upload";
  source_url: string;
  page_from: string;
  page_to: string;
}
