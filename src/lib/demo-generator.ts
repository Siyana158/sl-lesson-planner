import type {
  GeneratedLessonContent,
  LessonLanguage,
  LessonPlanFormInput,
  LessonPlanRecord,
  PeriodPlan,
} from "@/types/lesson-plan";

function distribute5ETimes(totalMinutes: number): [number, number, number, number, number] {
  const eng = Math.max(3, Math.round(totalMinutes * 0.125));
  const exp = Math.max(5, Math.round(totalMinutes * 0.25));
  const expl = Math.max(5, Math.round(totalMinutes * 0.25));
  const elab = Math.max(5, Math.round(totalMinutes * 0.225));
  const evalTime = Math.max(3, totalMinutes - (eng + exp + expl + elab));
  return [eng, exp, expl, elab, evalTime];
}

function buildPeriod(
  lang: LessonLanguage,
  index: number,
  date: string,
  duration: number,
  subject: string,
  grade: string,
  notes: string
): PeriodPlan {
  const [t1, t2, t3, t4, t5] = distribute5ETimes(duration);
  const topicHint = notes.trim() || subject;

  if (lang === "Tamil") {
    return {
      period_number: index + 1,
      date,
      duration_minutes: duration,
      lesson_subtopic: `${topicHint} — பகுதி ${index + 1}`,
      competency: `தேர்ச்சி ${index + 1}.0: ${grade} ${subject} பாடத்தின் அடிப்படைக் கோட்பாடுகளை அன்றாட வாழ்க்கையுடன் தொடர்புபடுத்தி ஆராய்தல்.`,
      competency_level: `தேர்ச்சி மட்டம் ${index + 1}.${index + 1}: ${topicHint} தொடர்பான முக்கிய கருத்துக்களை இனங்கண்டு விளக்குதல்.`,
      learning_outcomes: [
        `${topicHint} தொடர்பான அடிப்படைக் கூறுகளைச் சரியாகப் பெயரிடுவர்.`,
        `குழுச் செயற்பாட்டின் ஊடாக ${topicHint} இன் பயன்பாடுகளை உதாரணங்களுடன் விளக்குவர்.`,
        `பாடநூல் பயிற்சிகளைத் துல்லியமாகத் தீர்ப்பர்.`,
      ],
      teaching_learning_process: {
        engagement: {
          time_minutes: t1,
          teacher_activity: `மாணவர்களின் முன்னறிவைத் தூண்டும் வகையில் ${topicHint} தொடர்பான அன்றாட உதாரணங்களைக் காட்டி வினாக்கள் தொடுத்தல்.`,
          student_activity: `ஆசிரியரின் வினாக்களுக்குப் பதிலளித்து தமது அனுபவங்களைப் பகிர்ந்து கொள்ளல்.`,
        },
        exploration: {
          time_minutes: t2,
          teacher_activity: `மாணவர்களைச் சிறு குழுக்களாகப் பிரித்து, பாடநூல் மற்றும் செயற்பாட்டு அட்டைகளை வழங்கி அவதானிக்குமாறு வழிகாட்டல்.`,
          student_activity: `குழுவாக இணைந்து பாடநூல் தகவல்களை ஆராய்ந்து முக்கிய குறிப்புகளைப் பதிவு செய்தல்.`,
        },
        explanation: {
          time_minutes: t3,
          teacher_activity: `குழுக்களின் முன்வைப்புகளைத் தொகுத்து, கரும்பலகையில் முக்கிய கோட்பாடுகளைத் தெளிவாக விளக்குதல்.`,
          student_activity: `குழுவின் சார்பாகக் கண்டறிந்தவற்றை முன்வைத்தல் மற்றும் ஐயங்களைக் கேட்டுத் தெளிவுபெறல்.`,
        },
        elaboration: {
          time_minutes: t4,
          teacher_activity: `புதிய சூழ்நிலைகளில் ${topicHint} எவ்வாறு பயன்படுகிறது என்பதை மேலதிக பயிற்சி வினாக்கள் மூலம் விரிவுபடுத்தல்.`,
          student_activity: `வழங்கப்பட்ட பயிற்சிகளைத் தனித்தனியாகவும் இணைந்தும் செய்து விடைகளை ஒப்பிடல்.`,
        },
        evaluation: {
          time_minutes: t5,
          teacher_activity: `சுருக்கமான வாய்மொழி மற்றும் எழுத்து வினாக்கள் மூலம் கற்றல் பேறுகள் அடையப்பட்டனவா என்பதை மதிப்பிடுதல்.`,
          student_activity: `மதிப்பீட்டு வினாக்களுக்கு விடையளித்துப் பின்னூட்டம் பெறல்.`,
        },
      },
      teaching_aids: [
        `${grade} அரசுப் பாடநூல்`,
        "கரும்பலகை / வெண்பலகை மற்றும் வண்ணக் கோல்கள்",
        "செயற்பாட்டு அட்டைகள் மற்றும் விளக்கப் படம்",
      ],
      assessment: [
        `${topicHint} இன் இரண்டு முக்கிய பண்புகளைக் குறிப்பிடுக.`,
        "குழுச் செயற்பாட்டு அட்டவணையைப் பூர்த்தி செய்தல்.",
        "பாட இறுதிச் சிறு பயிற்சியில் குறைந்தது 80% சரியான விடைகள் பெறுதல்.",
      ],
      homework: `பாடநூலில் உள்ள பயிற்சி ${index + 1} ஐ அப்பியாசக் கொப்பியில் எழுதி வரல்.`,
    };
  }

  if (lang === "Sinhala") {
    return {
      period_number: index + 1,
      date,
      duration_minutes: duration,
      lesson_subtopic: `${topicHint} — කොටස ${index + 1}`,
      competency: `නිපුණතාව ${index + 1}.0: ${grade} ${subject} විෂයයේ මූලික සංකල්ප එදිනෙදා ජීවිතයට සම්බන්ධ කර ගවේෂණය කරයි.`,
      competency_level: `නිපුණතා මට්ටම ${index + 1}.${index + 1}: ${topicHint} පිළිබඳ ප්‍රධාන ලක්ෂණ හඳුනාගෙන පැහැදිලි කරයි.`,
      learning_outcomes: [
        `${topicHint} පිළිබඳ මූලික සංකල්ප නිවැරදිව නම් කරයි.`,
        `කණ්ඩායම් ක්‍රියාකාරකම් මගින් ${topicHint} හි ප්‍රායෝගික භාවිතයන් උදාහරණ සහිතව විස්තර කරයි.`,
        `පෙළපොතේ අභ්‍යාස නිවැරදිව විසඳයි.`,
      ],
      teaching_learning_process: {
        engagement: {
          time_minutes: t1,
          teacher_activity: `සිසුන්ගේ පූර්ව දැනුම අවදි කිරීම සඳහා ${topicHint} සම්බන්ධ එදිනෙදා උදාහරණ ඉදිරිපත් කර ප්‍රශ්න ඇසීම.`,
          student_activity: `ගුරුවරයාගේ ප්‍රශ්නවලට පිළිතුරු දෙමින් තම අත්දැකීම් බෙදා ගැනීම.`,
        },
        exploration: {
          time_minutes: t2,
          teacher_activity: `සිසුන් කුඩා කණ්ඩායම්වලට බෙදා පෙළපොත සහ ක්‍රියාකාරකම් පත්‍රිකා ලබා දී නිරීක්ෂණයට මග පෙන්වීම.`,
          student_activity: `කණ්ඩායම් වශයෙන් තොරතුරු ගවේෂණය කර ප්‍රධාන කරුණු සටහන් කර ගැනීම.`,
        },
        explanation: {
          time_minutes: t3,
          teacher_activity: `කණ්ඩායම් ඉදිරිපත් කිරීම් සාරාංශ කර කළු ලෑල්ලේ ප්‍රධාන සංකල්ප පැහැදිලිව විස්තර කිරීම.`,
          student_activity: `තම කණ්ඩායමේ සොයාගැනීම් ඉදිරිපත් කිරීම සහ ගැටලු නිරාකරණය කර ගැනීම.`,
        },
        elaboration: {
          time_minutes: t4,
          teacher_activity: `නව අවස්ථාවලදී ${topicHint} යෙදෙන ආකාරය අමතර අභ්‍යාස මගින් විස්තාරණය කිරීම.`,
          student_activity: `ලබා දී ඇති අභ්‍යාස තනිව හා යුගල වශයෙන් සම්පූර්ණ කිරීම.`,
        },
        evaluation: {
          time_minutes: t5,
          teacher_activity: `කෙටි වාචික හා ලිඛිත ප්‍රශ්න මගින් ඉගෙනුම් ඵල සාක්ෂාත් වී ඇත්දැයි ඇගයීම.`,
          student_activity: `ඇගයීම් ප්‍රශ්නවලට පිළිතුරු ලබා දී ප්‍රතිපෝෂණ ලබා ගැනීම.`,
        },
      },
      teaching_aids: [
        `${grade} රජයේ පෙළපොත`,
        "කළු ලෑල්ල / සුදු ලෑල්ල සහ වර්ණ හුණු",
        "ක්‍රියාකාරකම් පත්‍රිකා සහ රූපසටහන්",
      ],
      assessment: [
        `${topicHint} හි ප්‍රධාන ලක්ෂණ දෙකක් සඳහන් කරන්න.`,
        "කණ්ඩායම් ක්‍රියාකාරකම් වගුව නිවැරදිව සම්පූර්ණ කිරීම.",
        "පාඩම අවසානයේ කෙටි ප්‍රශ්නාවලියට පිළිතුරු සැපයීම.",
      ],
      homework: `පෙළපොතේ ${index + 1} වන අභ්‍යාසය අභ්‍යාස පොතේ ලියාගෙන ඒම.`,
    };
  }

  return {
    period_number: index + 1,
    date,
    duration_minutes: duration,
    lesson_subtopic: `${topicHint} — Part ${index + 1}`,
    competency: `Competency ${index + 1}.0: Investigates and applies core concepts of ${subject} (${grade}) in everyday life contexts.`,
    competency_level: `Competency Level ${index + 1}.${index + 1}: Identifies, explains, and demonstrates key principles of ${topicHint}.`,
    learning_outcomes: [
      `Accurately define and identify the core elements of ${topicHint}.`,
      `Explain practical applications of ${topicHint} using real-world Sri Lankan classroom examples.`,
      `Solve structured textbook exercises collaboratively and independently.`,
    ],
    teaching_learning_process: {
      engagement: {
        time_minutes: t1,
        teacher_activity: `Present a relatable everyday scenario linked to ${topicHint} and ask probing questions to activate prior knowledge.`,
        student_activity: `Respond to guiding questions, share observations, and connect prior experiences to the new topic.`,
      },
      exploration: {
        time_minutes: t2,
        teacher_activity: `Divide students into small groups with textbook references and activity cards; circulate to facilitate inquiry.`,
        student_activity: `Work collaboratively to examine textbook examples, record key observations, and discuss patterns.`,
      },
      explanation: {
        time_minutes: t3,
        teacher_activity: `Synthesize group findings on the whiteboard and clarify official NIE terminology and underlying concepts.`,
        student_activity: `Present group findings to the class, take structured notes, and ask clarifying questions.`,
      },
      elaboration: {
        time_minutes: t4,
        teacher_activity: `Introduce a slightly unfamiliar application problem related to ${topicHint} to deepen conceptual transfer.`,
        student_activity: `Apply the learned concepts to complete guided practice exercises in pairs.`,
      },
      evaluation: {
        time_minutes: t5,
        teacher_activity: `Conduct a quick oral/written formative check to verify achievement of all stated learning outcomes.`,
        student_activity: `Answer exit questions individually and reflect on feedback provided by the teacher.`,
      },
    },
    teaching_aids: [
      `${grade} Government Textbook`,
      "Whiteboard / Chalkboard & Colored Markers",
      "Group Activity Cards & Visual Chart",
    ],
    assessment: [
      `State two key characteristics of ${topicHint}.`,
      "Observation checklist during group exploration and presentation.",
      "Completion of 3 short formative questions in the exercise book.",
    ],
    homework: `Complete Exercise ${index + 1} from the ${grade} ${subject} textbook in your exercise book.`,
  };
}

export function generateDemoLessonPlan(
  form: LessonPlanFormInput,
  userId = "demo-teacher"
): LessonPlanRecord {
  const periods: PeriodPlan[] = Array.from(
    { length: form.total_periods },
    (_, i) =>
      buildPeriod(
        form.language,
        i,
        form.period_dates[i] || new Date().toISOString().slice(0, 10),
        form.minutes_per_period,
        form.subject,
        form.grade,
        form.notes
      )
  );

  const unitTitle =
    form.language === "Tamil"
      ? `${form.grade} — ${form.subject}`
      : form.language === "Sinhala"
      ? `${form.grade} — ${form.subject}`
      : `${form.grade} — ${form.subject}`;

  const generated_content: GeneratedLessonContent = {
    unit_title: unitTitle,
    lesson_topic: form.notes.trim() || `${form.subject} (${form.term})`,
    general_notes:
      form.language === "Tamil"
        ? "மாதிரி பாடத்திட்டம் (Demo Mode). Supabase + Gemini API இணைத்ததும் உங்கள் பாடநூல் PDF/படங்களிலிருந்து AI நேரடியாக உருவாக்கும்."
        : form.language === "Sinhala"
        ? "ආදර්ශ පාඩම් සැලැස්ම (Demo Mode). Supabase + Gemini API සම්බන්ධ කළ පසු ඔබේ පෙළපොත අනුව AI මගින් ස්වයංක්‍රීයව සාදනු ඇත."
        : "Generated in Demo Preview Mode. Connect Supabase & Gemini API to generate custom AI lesson plans from your uploaded textbooks.",
    periods,
  };

  return {
    id: `demo-${Date.now()}`,
    user_id: userId,
    language: form.language,
    school: form.school,
    teacher_name: form.teacher_name,
    grade: form.grade,
    subject: form.subject,
    term: form.term,
    minutes_per_period: form.minutes_per_period,
    total_periods: form.total_periods,
    period_dates: form.period_dates,
    notes: form.notes || null,
    source_file_url: form.source_url || null,
    page_from: form.page_from ? Number(form.page_from) : null,
    page_to: form.page_to ? Number(form.page_to) : null,
    section: form.section || "secondary",
    plan_mode: form.plan_mode || "full",
    lp_format: form.lp_format || "general",
    price_lkr: form.plan_mode === "template" ? 500 : 1000,
    download_status: "none",
    generated_content,
    created_at: new Date().toISOString(),
  };
}
