import type {
  LessonLanguage,
  LessonPlanRecord,
  TermSchemeRecord,
  WorksheetContent,
} from "@/types/lesson-plan";

/**
 * Exports any rendered HTML element as a Microsoft Word-compatible (.doc) document
 * with full UTF-8 support for Sri Lankan Tamil, Sinhala, and English scripts.
 */
export function downloadAsWordDocument(
  element: HTMLElement,
  filenameBase: string,
  orientation: "landscape" | "portrait" = "landscape"
) {
  const pageSize =
    orientation === "landscape" ? "29.7cm 21.0cm" : "21.0cm 29.7cm";

  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${filenameBase}</title>
  <style>
    @page Section1 {
      size: ${pageSize};
      mso-page-orientation: ${orientation};
      margin: 1.2cm;
    }
    div.Section1 { page: Section1; }
    body {
      font-family: "Nirmala UI", "Noto Sans Tamil", "Noto Sans Sinhala", Arial, sans-serif;
      font-size: 10.5pt;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th, td {
      border: 1px solid #1e293b;
      padding: 6px 8px;
      vertical-align: top;
    }
    th {
      background-color: #eff6ff;
      color: #1e3a8a;
      font-weight: bold;
      text-align: left;
    }
  </style>
</head>
<body>
  <div class="Section1">
    ${element.innerHTML}
  </div>
</body>
</html>`;

  const blob = new Blob(["\ufeff", html], {
    type: "application/msword;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${filenameBase}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Opens WhatsApp with a clean formatted summary of a Lesson Plan or Notes of Lesson
 * so teachers can share directly with their Sectional Head or Principal.
 */
export function shareLessonPlanViaWhatsApp(
  plan: LessonPlanRecord,
  docLabel: string
) {
  const periods = plan.generated_content?.periods || [];
  const firstPeriod = periods[0];
  const datesStr = (plan.period_dates || []).filter(Boolean).join(", ");

  const lines = [
    `*${docLabel}*`,
    `🏫 ${plan.school}`,
    `👩‍🏫 ${plan.teacher_name}`,
    `📚 ${plan.grade} · ${plan.subject} (${plan.term})`,
    `📖 ${plan.generated_content?.unit_title || plan.subject}`,
    `🗓️ ${datesStr || "—"} (${plan.total_periods} × ${plan.minutes_per_period} mins)`,
  ];

  if (firstPeriod?.competency) {
    lines.push("", `🎯 ${firstPeriod.competency}`);
  }
  if (firstPeriod?.learning_outcomes?.length) {
    lines.push(
      "",
      ...firstPeriod.learning_outcomes.slice(0, 3).map((lo) => `• ${lo}`)
    );
  }

  lines.push("", "— Generated with SL Lesson Plan Studio");

  const encoded = encodeURIComponent(lines.join("\n"));
  window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener,noreferrer");
}

export function shareTermSchemeViaWhatsApp(scheme: TermSchemeRecord) {
  const weeks = scheme.generated_content?.weeks || [];
  const lines = [
    `*${scheme.generated_content?.scheme_title || "Term Scheme of Work"}*`,
    `🏫 ${scheme.school}`,
    `👩‍🏫 ${scheme.teacher_name}`,
    `📚 ${scheme.grade} · ${scheme.subject} (${scheme.term})`,
    `🗓️ ${scheme.total_weeks} Weeks · ${scheme.periods_per_week} Periods/Week`,
    "",
    ...weeks
      .slice(0, 5)
      .map((w) => `Week ${w.week_number}: ${w.unit_topic} (${w.periods}p)`),
    weeks.length > 5 ? `... +${weeks.length - 5} more weeks` : "",
    "",
    "— Generated with SL Lesson Plan Studio",
  ].filter(Boolean);

  const encoded = encodeURIComponent(lines.join("\n"));
  window.open(`https://wa.me/?text=${encoded}`, "_blank", "noopener,noreferrer");
}

/**
 * Generates an instant fallback Worksheet in Demo Mode.
 */
export function buildDemoWorksheet(plan: LessonPlanRecord): WorksheetContent {
  const lang: LessonLanguage = plan.language;
  const topic =
    plan.generated_content?.lesson_topic || plan.subject || "Lesson";

  if (lang === "Tamil") {
    return {
      title: `${plan.grade} ${plan.subject} — மாணவர் பயிற்சித் தாள் (${topic})`,
      instructions:
        "அனைத்து வினாக்களுக்கும் தெளிவாக விடையளிக்கவும். (மொத்தப் புள்ளிகள்: 20)",
      total_marks: 20,
      mcqs: [
        {
          question: `${topic} தொடர்பான சரியான கூற்று எது?`,
          options: [
            "பாடநூலில் குறிப்பிடப்பட்ட அடிப்படைக் கோட்பாடு",
            "தொடர்பற்ற காரணி",
            "மேலே உள்ள எதுவுமில்லை",
            "அனைத்தும் தவறானவை",
          ],
          correct_answer: "பாடநூலில் குறிப்பிடப்பட்ட அடிப்படைக் கோட்பாடு",
        },
        {
          question: `${topic} இல் அவதானிக்கப்படும் முக்கிய பண்பு எது?`,
          options: [
            "முக்கிய கட்டமைப்புப் பண்பு",
            "எதிர்மாறான விளைவு",
            "மாற்றமில்லாத நிலை",
            "கூறுகள் அற்ற நிலை",
          ],
          correct_answer: "முக்கிய கட்டமைப்புப் பண்பு",
        },
        {
          question: `வகுப்பறைப் பரிசோதனையில் ${topic} ஐ உறுதிப்படுத்தப் பயன்படும் முறை எது?`,
          options: [
            "நேரடி அவதானிப்பு மற்றும் பதிவு",
            "ஊகம் செய்தல்",
            "தரவுகளைத் தவிர்த்தல்",
            "சோதனை செய்யாமை",
          ],
          correct_answer: "நேரடி அவதானிப்பு மற்றும் பதிவு",
        },
        {
          question: `அன்றாட வாழ்க்கையில் ${topic} இன் பயன்பாட்டிற்கு ஒரு உதாரணம்:`,
          options: [
            "நடைமுறைப் பயன்பாடு",
            "பயன்பாடு இல்லை",
            "செயற்கை தடை",
            "எதுவுமில்லை",
          ],
          correct_answer: "நடைமுறைப் பயன்பாடு",
        },
        {
          question: `${topic} தொடர்பான கணிப்பீட்டில் முக்கியமானது எது?`,
          options: [
            "சரியான விளக்கமும் உதாரணமும்",
            "சுருக்கமான ஊகம்",
            "படம் வரையாமை",
            "விடை எழுதாமை",
          ],
          correct_answer: "சரியான விளக்கமும் உதாரணமும்",
        },
      ],
      structured_questions: [
        {
          question: `${topic} என்பதன் பொருளைத் தெளிவாக வரைவிலக்கணப்படுத்துக.`,
          marks: 5,
          model_answer: `${topic} தொடர்பான NIE பாடநூல் வரைவிலக்கணத்தைத் துல்லியமாக எழுதி ஒரு உதாரணம் தருதல்.`,
        },
        {
          question: `${topic} இன் மூன்று முக்கிய பண்புகளைப் பட்டியலிடுக.`,
          marks: 5,
          model_answer:
            "பாடநூலில் உள்ள மூன்று பிரதான பண்புகளைத் தெளிவாகக் குறிப்பிடுதல்.",
        },
        {
          question: `அன்றாட வாழ்க்கையில் ${topic} எவ்வாறு பயன்படுகிறது என்பதை இரு உதாரணங்களுடன் விளக்குக.`,
          marks: 5,
          model_answer:
            "இலங்கைச் சூழலுக்குப் பொருத்தமான இரு நடைமுறை உதாரணங்களுடன் சுருக்கமாக விளக்குதல்.",
        },
      ],
    };
  }

  if (lang === "Sinhala") {
    return {
      title: `${plan.grade} ${plan.subject} — ශිෂ්‍ය වැඩ පත්‍රිකාව (${topic})`,
      instructions:
        "සියලුම ප්‍රශ්නවලට පැහැදිලිව පිළිතුරු සපයන්න. (මුළු ලකුණු: 20)",
      total_marks: 20,
      mcqs: [
        {
          question: `${topic} පිළිබඳ නිවැරදි ප්‍රකාශය කුමක්ද?`,
          options: [
            "පෙළපොතේ දැක්වෙන මූලික සංකල්පය",
            "අදාළ නොවන සාධකය",
            "ඉහත කිසිවක් නොවේ",
            "සියල්ල වැරදිය",
          ],
          correct_answer: "පෙළපොතේ දැක්වෙන මූලික සංකල්පය",
        },
        {
          question: `${topic} හි ප්‍රධාන ලක්ෂණය කුමක්ද?`,
          options: [
            "මූලික ව්‍යුහාත්මක ලක්ෂණය",
            "විරුද්ධ ප්‍රතිඵලය",
            "වෙනස් නොවන තත්ත්වය",
            "කිසිවක් නැත",
          ],
          correct_answer: "මූලික ව්‍යුහාත්මක ලක්ෂණය",
        },
      ],
      structured_questions: [
        {
          question: `${topic} යනු කුමක්දැයි පැහැදිලිව අර්ථ දක්වන්න.`,
          marks: 5,
          model_answer: `${topic} පිළිබඳ NIE පෙළපොතේ නිවැරදි අර්ථ දැක්වීම හා උදාහරණයක් ලිවීම.`,
        },
        {
          question: `එදිනෙදා ජීවිතයේදී ${topic} භාවිතා වන ආකාර දෙකක් සඳහන් කරන්න.`,
          marks: 5,
          model_answer: "ප්‍රායෝගික උදාහරණ දෙකක් පැහැදිලිව විස්තර කිරීම.",
        },
      ],
    };
  }

  return {
    title: `${plan.grade} ${plan.subject} — Student Worksheet (${topic})`,
    instructions:
      "Answer all questions clearly in the spaces provided. (Total Marks: 20)",
    total_marks: 20,
    mcqs: [
      {
        question: `Which statement best describes the core concept of ${topic}?`,
        options: [
          "The fundamental principle defined in the NIE syllabus",
          "An unrelated secondary factor",
          "None of the above",
          "All options are incorrect",
        ],
        correct_answer: "The fundamental principle defined in the NIE syllabus",
      },
      {
        question: `Which method is best used to observe ${topic} in the classroom?`,
        options: [
          "Structured group observation and recording",
          "Guessing without evidence",
          "Skipping textbook activities",
          "None of the above",
        ],
        correct_answer: "Structured group observation and recording",
      },
    ],
    structured_questions: [
      {
        question: `Define ${topic} clearly and give one example from everyday life.`,
        marks: 5,
        model_answer: `Accurate NIE definition of ${topic} supported by one relatable Sri Lankan example.`,
      },
      {
        question: `List three key characteristics of ${topic}.`,
        marks: 5,
        model_answer: "Any three accurate characteristics covered in class.",
      },
    ],
  };
}
