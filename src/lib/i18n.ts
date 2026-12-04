import type { LanguageCode, LessonLanguage, SchoolTerm } from "@/types/lesson-plan";

export interface NieDocumentLabels {
  documentTitle: string;
  subtitle: string;
  school: string;
  teacher: string;
  grade: string;
  subject: string;
  term: string;
  date: string;
  period: string;
  duration: string;
  minutesUnit: string;
  unitTitle: string;
  lessonTopic: string;
  subtopic: string;
  colCompetency: string;
  colCompetencyLevel: string;
  colLearningOutcomes: string;
  colTeachingLearningProcess: string;
  colTeachingAids: string;
  colAssessment: string;
  teacherActivity: string;
  studentActivity: string;
  homework: string;
  teacherSignature: string;
  principalSignature: string;
  sectionalHeadSignature: string;
  fiveE: {
    engagement: string;
    exploration: string;
    explanation: string;
    elaboration: string;
    evaluation: string;
  };
  terms: Record<SchoolTerm, string>;
}

export const NIE_LABELS: Record<LessonLanguage, NieDocumentLabels> = {
  Tamil: {
    documentTitle: "பாடத்திட்டம் (Lesson Plan)",
    subtitle: "இலங்கைப் பாடசாலைகள் — தேசிய கல்வி நிறுவக (NIE) 5E பாடத்திட்ட வடிவம்",
    school: "பாடசாலை",
    teacher: "ஆசிரியர் பெயர்",
    grade: "தரம்",
    subject: "பாடம்",
    term: "தவணை",
    date: "திகதி",
    period: "பாடவேளை",
    duration: "கால அளவு",
    minutesUnit: "நிமிடங்கள்",
    unitTitle: "அலகு",
    lessonTopic: "பாடத் தலைப்பு",
    subtopic: "உப தலைப்பு",
    colCompetency: "தேர்ச்சி",
    colCompetencyLevel: "தேர்ச்சி மட்டம்",
    colLearningOutcomes: "கற்றல் பேறுகள்",
    colTeachingLearningProcess: "கற்றல்-கற்பித்தல் செயற்பாடுகள் (5E)",
    colTeachingAids: "கற்றல்-கற்பித்தல் துணைச்சாதனங்கள்",
    colAssessment: "மதிப்பீடு",
    teacherActivity: "ஆசிரியர் செயற்பாடு",
    studentActivity: "மாணவர் செயற்பாடு",
    homework: "தொடர் செயற்பாடு / வீட்டு வேலை",
    teacherSignature: "ஆசிரியர் கையொப்பம்",
    sectionalHeadSignature: "பிரிவுத் தலைவர் கையொப்பம்",
    principalSignature: "அதிபர் கையொப்பம்",
    fiveE: {
      engagement: "1. ஈடுபடுத்தல் (Engagement)",
      exploration: "2. ஆராய்தல் (Exploration)",
      explanation: "3. விளக்குதல் (Explanation)",
      elaboration: "4. விரிவுபடுத்துதல் (Elaboration)",
      evaluation: "5. மதிப்பிடுதல் (Evaluation)",
    },
    terms: {
      "Term 1": "முதலாம் தவணை (Term 1)",
      "Term 2": "இரண்டாம் தவணை (Term 2)",
      "Term 3": "மூன்றாம் தவணை (Term 3)",
    },
  },
  Sinhala: {
    documentTitle: "පාඩම් සැලැස්ම (Lesson Plan)",
    subtitle: "ශ්‍රී ලංකා පාසල් — ජාතික අධ්‍යාපන ආයතනය (NIE) 5E ආකෘතිය",
    school: "පාසල",
    teacher: "ගුරුවරයාගේ නම",
    grade: "ශ්‍රේණිය",
    subject: "විෂයය",
    term: "වාරය",
    date: "දිනය",
    period: "කාලච්ඡේදය",
    duration: "කාලය",
    minutesUnit: "මිනිත්තු",
    unitTitle: "ඒකකය",
    lessonTopic: "පාඩම් මාතෘකාව",
    subtopic: "උප මාතෘකාව",
    colCompetency: "නිපුණතාව",
    colCompetencyLevel: "නිපුණතා මට්ටම",
    colLearningOutcomes: "ඉගෙනුම් ඵල",
    colTeachingLearningProcess: "ඉගෙනුම්-ඉගැන්වීම් ක්‍රියාවලිය (5E)",
    colTeachingAids: "ඉගෙනුම්-ඉගැන්වීම් ආධාරක",
    colAssessment: "ඇගයීම",
    teacherActivity: "ගුරු ක්‍රියාකාරකම",
    studentActivity: "ශිෂ්‍ය ක්‍රියාකාරකම",
    homework: "පසු විපරම් / ගෙදර වැඩ",
    teacherSignature: "ගුරුවරයාගේ අත්සන",
    sectionalHeadSignature: "අංශ ප්‍රධානී අත්සන",
    principalSignature: "විදුහල්පති අත්සන",
    fiveE: {
      engagement: "1. සම්බන්ධ කර ගැනීම (Engagement)",
      exploration: "2. ගවේෂණය (Exploration)",
      explanation: "3. පැහැදිලි කිරීම (Explanation)",
      elaboration: "4. විස්තාරණය (Elaboration)",
      evaluation: "5. ඇගයීම (Evaluation)",
    },
    terms: {
      "Term 1": "පළමු වාරය (Term 1)",
      "Term 2": "දෙවන වාරය (Term 2)",
      "Term 3": "තෙවන වාරය (Term 3)",
    },
  },
  English: {
    documentTitle: "OFFICIAL LESSON PLAN",
    subtitle: "Sri Lankan School Curriculum — National Institute of Education (NIE) 5E Model",
    school: "School",
    teacher: "Teacher Name",
    grade: "Grade",
    subject: "Subject",
    term: "Term",
    date: "Date",
    period: "Period",
    duration: "Duration",
    minutesUnit: "mins",
    unitTitle: "Unit",
    lessonTopic: "Lesson Topic",
    subtopic: "Subtopic",
    colCompetency: "Competency",
    colCompetencyLevel: "Competency Level",
    colLearningOutcomes: "Learning Outcomes",
    colTeachingLearningProcess: "Teaching-Learning Process (5E Steps)",
    colTeachingAids: "Teaching Aids",
    colAssessment: "Assessment / Evaluation",
    teacherActivity: "Teacher Activity",
    studentActivity: "Student Activity",
    homework: "Follow-up / Homework",
    teacherSignature: "Teacher's Signature",
    sectionalHeadSignature: "Sectional Head's Signature",
    principalSignature: "Principal's Signature",
    fiveE: {
      engagement: "1. Engagement",
      exploration: "2. Exploration",
      explanation: "3. Explanation",
      elaboration: "4. Elaboration",
      evaluation: "5. Evaluation",
    },
    terms: {
      "Term 1": "Term 1",
      "Term 2": "Term 2",
      "Term 3": "Term 3",
    },
  },
};

export const GRADES = Array.from({ length: 13 }, (_, i) => `Grade ${i + 1}`);

export const TERMS: SchoolTerm[] = ["Term 1", "Term 2", "Term 3"];

export const COMMON_SUBJECTS = [
  "Mathematics",
  "Science",
  "Tamil Language & Literature",
  "Sinhala Language & Literature",
  "English Language",
  "History",
  "Geography",
  "Civic Education",
  "Information & Communication Technology (ICT)",
  "Health & Physical Education",
  "Commerce & Business Studies",
  "Religion (Saivaneri / Buddhism / Islam / Catholicism)",
  "Art / Music / Dancing",
  "Environment Related Activities (ERA)",
  "Agriculture & Food Technology",
  "Physics",
  "Chemistry",
  "Biology",
  "Combined Mathematics",
];

export function languageCodeToName(code: LanguageCode): LessonLanguage {
  if (code === "ta") return "Tamil";
  if (code === "si") return "Sinhala";
  return "English";
}

export function languageNameToCode(name: LessonLanguage): LanguageCode {
  if (name === "Tamil") return "ta";
  if (name === "Sinhala") return "si";
  return "en";
}

export function getLanguageFontClass(language: LessonLanguage): string {
  if (language === "Tamil") return "font-tamil";
  if (language === "Sinhala") return "font-sinhala";
  return "font-sans";
}
