// Supabase Edge Function: generate-lesson-plan
// Deploy with: supabase functions deploy generate-lesson-plan
// Set secret:  supabase secrets set GEMINI_API_KEY=your_key_here

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";
import { PDFDocument } from "https://esm.sh/pdf-lib@1.17.1";
import { encodeBase64 } from "https://deno.land/std@0.224.0/encoding/base64.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

interface GenerateRequest {
  mode?: "lesson_plan" | "term_scheme" | "worksheet" | "annual_scheme";
  language: "Tamil" | "Sinhala" | "English";
  school: string;
  teacher_name: string;
  grade: string;
  subject: string;
  term?: "Term 1" | "Term 2" | "Term 3";
  minutes_per_period?: number;
  total_periods?: number;
  period_dates?: string[];
  total_weeks?: number;
  periods_per_week?: number;
  weekly_periods?: number;
  annual_periods?: number;
  section?: "secondary" | "primary" | "reform_g6";
  plan_mode?: "full" | "template";
  lp_format?: "general" | "english" | "primary";
  school_type?: string;
  calendar_label?: string;
  calendar_config?: {
    starts: [string, string, string];
    days: [number, number, number];
  };
  term_periods?: [number, number, number];
  lesson_context?: string;
  notes?: string;
  source_file_url?: string; // Either a storage path in textbook-uploads or an external URL
  source_storage_path?: string; // Explicit storage path inside textbook-uploads
  source_mime_type?: string;
  page_from?: number | null;
  page_to?: number | null;
}

/**
 * Extracts a 1-based inclusive page range [pageFrom, pageTo] from a PDF byte array using pdf-lib.
 */
async function extractPdfPages(
  pdfBytes: Uint8Array,
  pageFrom?: number | null,
  pageTo?: number | null
): Promise<Uint8Array> {
  const srcDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const totalPages = srcDoc.getPageCount();
  if (totalPages === 0) return pdfBytes;

  const start = Math.max(1, Math.min(pageFrom ?? 1, totalPages));
  const end = Math.max(start, Math.min(pageTo ?? totalPages, totalPages));

  // If the entire PDF is requested and it's already small, return as-is
  if (start === 1 && end === totalPages) {
    return pdfBytes;
  }

  const outDoc = await PDFDocument.create();
  const indices: number[] = [];
  for (let p = start; p <= end; p++) {
    indices.push(p - 1);
  }
  const copiedPages = await outDoc.copyPages(srcDoc, indices);
  for (const page of copiedPages) {
    outDoc.addPage(page);
  }
  return await outDoc.save();
}

function buildSystemPrompt(language: "Tamil" | "Sinhala" | "English"): string {
  const languageDirective =
    language === "Tamil"
      ? `ALL output values MUST be written strictly and naturally in authentic Sri Lankan Tamil (இலங்கைத் தமிழ்) following the official Sri Lankan Ministry of Education (கல்வி அமைச்சு) and National Institute of Education (தேசிய கல்வி நிறுவகம் - NIE) glossary and Teacher's Instructional Manuals (ஆசிரியர் அறிவுரைப்பு வழிகாட்டி).
STRICT SRI LANKAN TAMIL TERMINOLOGY RULES (NEVER use Indian Tamil equivalents):
- Use "பாடசாலை" (NOT பள்ளி / பள்ளிக்கூடம்)
- Use "தரம்" (NOT வகுப்பு for Grade)
- Use "தவணை" (NOT பருவம் for Term)
- Use "பாடவேளை" (NOT பீரியட் / வேளை for Period)
- Use "திகதி" (NOT தேதி for Date)
- Use "அலகு" (Unit), "தேர்ச்சி" (Competency), "தேர்ச்சி மட்டம்" (Competency Level), "கற்றல் பேறுகள்" (Learning Outcomes)
- Use 5E NIE terms: "ஈடுபடுத்தல்", "ஆராய்தல்", "விளக்குதல்", "விரிவுபடுத்துதல்", "மதிப்பிடுதல்"
- Use "கற்றல்-கற்பித்தல் செயற்பாடுகள்", "கற்றல்-கற்பித்தல் துணைச்சாதனங்கள்", "மதிப்பீடு / கணிப்பீடு", "பின்னூட்டம்"
- Use "அப்பியாசக் கொப்பி" (NOT நோட்டுப் புத்தகம்), "பாடநூல்", "கரும்பலகை / வெண்பலகை", "செயற்பாட்டு அட்டை", "முன்வைப்பு", "குழுச் செயற்பாடு", "அவதானிப்பு"
- Use "விஞ்ஞானம்" (NOT அறிவியல் for Science), "சுற்றாடல்", "அதிபர்" (NOT தலைமை ஆசிரியர்), "பிரிவுத் தலைவர்"
- Do NOT mix English words unless they are standard scientific symbols, SI units, or proper nouns.`
      : language === "Sinhala"
      ? "ALL output values MUST be written strictly and naturally in academic Sri Lankan Sinhala (සිංහල) using official Sri Lankan Ministry of Education / NIE Sinhala pedagogical terminology (නිපුණතාව, නිපුණතා මට්ටම, ඉගෙනුම් ඵල, සම්බන්ධ කර ගැනීම, ගවේෂණය, පැහැදිලි කිරීම, විස්තාරණය, ඇගයීම). Do NOT mix English words unless they are standard scientific symbols/units or proper nouns."
      : "ALL output values MUST be written strictly in clear, professional Sri Lankan English using official National Institute of Education (NIE) Sri Lanka pedagogical terminology.";

  return `You are an expert Sri Lankan Master Teacher and Curriculum Specialist trained by the National Institute of Education (NIE), Sri Lanka.
Your task is to generate an official, classroom-ready, multi-period Sri Lankan School Lesson Plan (பாடத்திட்டம் / පාඩම් සැලැස්ම) structured strictly according to the Sri Lankan 5E Competency-Based Curriculum.

CRITICAL LANGUAGE RULE:
${languageDirective}

CRITICAL JSON OUTPUT RULE:
Return ONLY valid JSON matching the exact schema below. Keep the JSON keys in English, and write ALL string values strictly in ${language}.

JSON Schema:
{
  "unit_title": "string (Overall Unit / Chapter title in ${language})",
  "lesson_topic": "string (Specific lesson topic in ${language})",
  "general_notes": "string (Brief teacher preparation note in ${language})",
  "periods": [
    {
      "period_number": 1,
      "date": "YYYY-MM-DD",
      "duration_minutes": 40,
      "lesson_subtopic": "string (Subtopic for this specific period in ${language})",
      "competency": "string (NIE Competency number & description in ${language})",
      "competency_level": "string (NIE Competency Level number & description in ${language})",
      "learning_outcomes": [
        "string (Measurable Bloom's taxonomy outcome in ${language})"
      ],
      "teaching_learning_process": {
        "engagement": {
          "time_minutes": 5,
          "teacher_activity": "string",
          "student_activity": "string"
        },
        "exploration": {
          "time_minutes": 10,
          "teacher_activity": "string",
          "student_activity": "string"
        },
        "explanation": {
          "time_minutes": 10,
          "teacher_activity": "string",
          "student_activity": "string"
        },
        "elaboration": {
          "time_minutes": 10,
          "teacher_activity": "string",
          "student_activity": "string"
        },
        "evaluation": {
          "time_minutes": 5,
          "teacher_activity": "string",
          "student_activity": "string"
        }
      },
      "teaching_aids": [
        "string (Concrete classroom teaching-learning aid in ${language})"
      ],
      "assessment": [
        "string (Formative assessment question, rubric item, or activity in ${language})"
      ],
      "homework": "string (Follow-up or homework activity in ${language})"
    }
  ]
}

QUALITY REQUIREMENTS:
1. Generate EXACTLY the requested number of periods, with smooth pedagogical progression from Period 1 to Period N.
2. Ensure the 5E time_minutes for each period sum to the requested minutes_per_period.
3. If textbook pages, images, or notes are provided, ground EVERY competency, learning outcome, activity, and assessment question directly in that source material.
4. Keep activities realistic for Sri Lankan government & private school classrooms (chalkboard/whiteboard, textbook, group cards, everyday local materials).`;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const geminiApiKey = Deno.env.get("GEMINI_API_KEY");

    if (!supabaseUrl || !supabaseAnonKey) {
      throw new Error("Supabase environment variables are not configured.");
    }
    if (!geminiApiKey) {
      throw new Error(
        "GEMINI_API_KEY secret is not configured in Supabase Edge Functions."
      );
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(
        JSON.stringify({ error: "Missing Authorization header." }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized. Please log in again." }),
        {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const body: GenerateRequest = await req.json();
    const mode = body.mode || "lesson_plan";

    const geminiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${encodeURIComponent(
      geminiApiKey
    )}`;

    // ---- MODE 0: Full 3-Term Annual Scheme of Work (வருடாந்த வேலைத்திட்டம் - 2027) ----
    if (mode === "annual_scheme") {
      const section = body.section || "secondary";
      const planMode = body.plan_mode || "full";
      const priceLkr = planMode === "template" ? 500 : 1000;
      const weeklyPeriods = Number(body.weekly_periods) || 5;
      const annualPeriods = Number(body.annual_periods) || weeklyPeriods * 30;
      const calStarts = body.calendar_config?.starts || ["2027-01-04", "2027-04-26", "2027-08-30"];
      const calDays = body.calendar_config?.days || [64, 66, 67];
      const tPeriods = body.term_periods || [
        Math.round((annualPeriods * calDays[0]) / (calDays[0] + calDays[1] + calDays[2])),
        Math.round((annualPeriods * calDays[1]) / (calDays[0] + calDays[1] + calDays[2])),
        annualPeriods -
          Math.round((annualPeriods * calDays[0]) / (calDays[0] + calDays[1] + calDays[2])) -
          Math.round((annualPeriods * calDays[1]) / (calDays[0] + calDays[1] + calDays[2])),
      ];

      const sectionGuidance =
        section === "primary"
          ? "Primary Section (Grades 1–5): organize by Primary Themes / Competencies / Units (கருப்பொருள்கள் / தேர்ச்சிகள்) with classroom activities."
          : section === "reform_g6"
          ? "Grade 6 – 2027 Sri Lankan Education Reform: organize by Essential Learning Modules (அத்தியாவசிய கற்றல் மொடியூல்) and Additional Learning Modules (மேலதிக கற்றல் மொடியூல்) with numbered Learning Outcomes."
          : "Secondary Section (Grades 6–13): organize by NIE Competency & Competency Level codes (e.g. 1.1, 1.2, 2.1...).";

      const annualPrompt = `You are an expert Sri Lankan NIE Curriculum Specialist. Generate a complete 3-Term Annual Scheme of Work (வருடாந்த வேலைத்திட்டம் - 2027 / වාර්ෂික වැඩ සටහන - 2027) strictly in ${body.language} (if Tamil, use ONLY authentic Sri Lankan NIE Tamil terms: பாடசாலை, தரம், தவணை, பாடவேளை, திகதி, அலகு, தேர்ச்சி, தேர்ச்சி மட்டம், விஞ்ஞானம், அப்பியாசக் கொப்பி, மதிப்பீடு/கணிப்பீடு).
Section Format: ${sectionGuidance}
Details:
- School: ${body.school}
- Teacher: ${body.teacher_name}
- Grade: ${body.grade}
- Subject: ${body.subject}
- School Calendar: ${body.calendar_label || body.school_type || "Sri Lankan 2027 Calendar"}
- Weekly Periods: ${weeklyPeriods}, Annual Total Periods: ${annualPeriods}
- Term 1: Starts ${calStarts[0]}, ${calDays[0]} school days, ${tPeriods[0]} periods
- Term 2: Starts ${calStarts[1]}, ${calDays[1]} school days, ${tPeriods[1]} periods
- Term 3: Starts ${calStarts[2]}, ${calDays[2]} school days, ${tPeriods[2]} periods
${body.notes ? `- Syllabus / Teacher Guide Notes: ${body.notes}` : ""}

Return ONLY valid JSON:
{
  "scheme_title": "string in ${body.language}",
  "calendar_label": "${body.calendar_label || body.school_type || "2027"}",
  "section_label": "string in ${body.language}",
  "terms": [
    {
      "term_number": 1,
      "term_label": "string in ${body.language}",
      "start_date": "${calStarts[0]}",
      "school_days": ${calDays[0]},
      "allocated_periods": ${tPeriods[0]},
      "items": [
        {
          "week_range": "Week 1-2",
          "code": "1.1",
          "unit_or_module": "string in ${body.language}",
          "competency_or_outcome": "string in ${body.language}",
          "periods": 8,
          "teaching_aids": "string in ${body.language}",
          "remarks": ""
        }
      ]
    }
  ]
}
Include ALL 3 terms (term_number 1, 2, and 3) with 4 to 6 structured rows per term whose periods sum close to each term's allocated_periods.`;

      const res = await fetch(geminiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: annualPrompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
      });
      if (!res.ok) {
        return new Response(
          JSON.stringify({ error: `Gemini API failed (${res.status}).` }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const gJson = await res.json();
      const raw = (gJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(raw);

      const { data: savedAnnual } = await supabase
        .from("annual_schemes")
        .insert({
          user_id: user.id,
          language: body.language,
          section,
          school_type: body.school_type || "Sinhala & Tamil Schools",
          school: body.school,
          teacher_name: body.teacher_name,
          grade: body.grade,
          subject: body.subject,
          weekly_periods: weeklyPeriods,
          annual_periods: annualPeriods,
          plan_mode: planMode,
          price_lkr: priceLkr,
          download_status: "none",
          calendar_config: { starts: calStarts, days: calDays },
          generated_content: parsed,
        })
        .select()
        .single();

      return new Response(
        JSON.stringify({
          annual_scheme: savedAnnual || {
            id: `annual-${Date.now()}`,
            user_id: user.id,
            language: body.language,
            section,
            school_type: body.school_type || "Sinhala & Tamil Schools",
            school: body.school,
            teacher_name: body.teacher_name,
            grade: body.grade,
            subject: body.subject,
            weekly_periods: weeklyPeriods,
            annual_periods: annualPeriods,
            plan_mode: planMode,
            price_lkr: priceLkr,
            download_status: "none",
            calendar_config: { starts: calStarts, days: calDays },
            generated_content: parsed,
            created_at: new Date().toISOString(),
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ---- MODE A: 12-Week Term Scheme of Work (தவணைத் திட்டம் / වාර සටහන) ----
    if (mode === "term_scheme") {
      const totalWeeks = Math.max(1, Math.min(20, Number(body.total_weeks) || 12));
      const periodsPerWeek = Math.max(1, Math.min(20, Number(body.periods_per_week) || 5));

      const termPrompt = `You are a Sri Lankan NIE Curriculum Specialist. Generate an official ${totalWeeks}-week Term Scheme of Work (தவணைத் திட்டம் / වාර සටහන) strictly in ${body.language} (using authentic Sri Lankan Tamil NIE terms if Tamil: பாடசாலை, தரம், தவணை, அலகு, தேர்ச்சி, தேர்ச்சி மட்டம், பாடவேளை).
Details: School: ${body.school}, Teacher: ${body.teacher_name}, Grade: ${body.grade}, Subject: ${body.subject}, Term: ${body.term}, Total Weeks: ${totalWeeks}, Periods per Week: ${periodsPerWeek}.
${body.notes ? `Syllabus Notes: ${body.notes}` : ""}
Return ONLY valid JSON:
{
  "scheme_title": "string in ${body.language}",
  "weeks": [
    {
      "week_number": 1,
      "unit_topic": "string in ${body.language}",
      "competency": "string in ${body.language}",
      "competency_level": "string in ${body.language}",
      "periods": ${periodsPerWeek},
      "teaching_aids": "string in ${body.language}",
      "remarks": ""
    }
  ]
}
Include exactly ${totalWeeks} weeks including revision/term assessment in the final week.`;

      const res = await fetch(geminiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: termPrompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
      });
      if (!res.ok) {
        return new Response(
          JSON.stringify({ error: `Gemini API failed (${res.status}).` }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const gJson = await res.json();
      const raw = (gJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const parsed = JSON.parse(raw);

      // Best-effort save to term_schemes table if migration 003 was run
      const { data: savedScheme } = await supabase
        .from("term_schemes")
        .insert({
          user_id: user.id,
          language: body.language,
          school: body.school,
          teacher_name: body.teacher_name,
          grade: body.grade,
          subject: body.subject,
          term: body.term,
          total_weeks: totalWeeks,
          periods_per_week: periodsPerWeek,
          notes: body.notes || null,
          generated_content: parsed,
        })
        .select()
        .single();

      return new Response(
        JSON.stringify({
          term_scheme: savedScheme || {
            id: `scheme-${Date.now()}`,
            user_id: user.id,
            language: body.language,
            school: body.school,
            teacher_name: body.teacher_name,
            grade: body.grade,
            subject: body.subject,
            term: body.term,
            total_weeks: totalWeeks,
            periods_per_week: periodsPerWeek,
            notes: body.notes || null,
            generated_content: parsed,
            created_at: new Date().toISOString(),
          },
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // ---- MODE B: Student Worksheet & Quiz Generator (பயிற்சித் தாள் / வினாத்தாள்) ----
    if (mode === "worksheet") {
      const wsPrompt = `You are a Sri Lankan Master Teacher. Create a classroom-ready Student Assessment Worksheet (பயிற்சித் தாள் / වැඩ පත්‍රිකාව / Worksheet) with a Marking Scheme strictly in ${body.language} (use authentic Sri Lankan Tamil terms if Tamil).
Details: Grade: ${body.grade}, Subject: ${body.subject}, Term: ${body.term}.
Lesson Context: ${body.lesson_context || body.notes || body.subject}

Return ONLY valid JSON:
{
  "title": "string in ${body.language}",
  "instructions": "string in ${body.language}",
  "total_marks": 20,
  "mcqs": [
    {
      "question": "string in ${body.language}",
      "options": ["opt1", "opt2", "opt3", "opt4"],
      "correct_answer": "exact matching option text"
    }
  ],
  "structured_questions": [
    {
      "question": "string in ${body.language}",
      "marks": 5,
      "model_answer": "string in ${body.language}"
    }
  ]
}
Include 5 MCQs (1 mark each) and 3 structured questions (5 marks each, total 20 marks).`;

      const res = await fetch(geminiEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: wsPrompt }] }],
          generationConfig: { temperature: 0.4, responseMimeType: "application/json" },
        }),
      });
      if (!res.ok) {
        return new Response(
          JSON.stringify({ error: `Gemini API failed (${res.status}).` }),
          { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const gJson = await res.json();
      const raw = (gJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "")
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      const worksheet = JSON.parse(raw);

      return new Response(JSON.stringify({ worksheet }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // ---- MODE C: Default Multi-Period 5E Lesson Plan ----
    // Validate required inputs
    if (
      !body.language ||
      !body.school ||
      !body.teacher_name ||
      !body.grade ||
      !body.subject ||
      !body.term ||
      !body.total_periods
    ) {
      return new Response(
        JSON.stringify({ error: "Missing required lesson plan fields." }),
        {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const minutesPerPeriod = Number(body.minutes_per_period) || 40;
    const totalPeriods = Math.max(1, Math.min(20, Number(body.total_periods)));
    const periodDates = Array.isArray(body.period_dates)
      ? body.period_dates
      : [];

    // Build Gemini content parts
    const parts: Array<Record<string, unknown>> = [];

    const userPrompt = `Generate a ${totalPeriods}-period Sri Lankan NIE Lesson Plan with the following details:
- Output Language: ${body.language} (STRICTLY write all content in ${body.language})
- School: ${body.school}
- Teacher: ${body.teacher_name}
- Grade: ${body.grade}
- Subject: ${body.subject}
- Term: ${body.term}
- Duration per Period: ${minutesPerPeriod} minutes
- Total Periods: ${totalPeriods}
- Period Dates: ${periodDates
      .map((d, i) => `Period ${i + 1}: ${d || "TBD"}`)
      .join(", ")}
${body.page_from || body.page_to ? `- Focused Textbook Pages: Page ${body.page_from ?? 1} to Page ${body.page_to ?? "end"}` : ""}
${body.notes ? `- Teacher Notes / Topic Instructions: ${body.notes}` : ""}
${body.source_file_url && !body.source_storage_path ? `- Reference Material URL: ${body.source_file_url}` : ""}

Produce the complete JSON for all ${totalPeriods} periods now.`;

    parts.push({ text: userPrompt });

    // Attach uploaded file from Supabase Storage if provided
    if (body.source_storage_path) {
      const { data: fileBlob, error: downloadError } = await supabase.storage
        .from("textbook-uploads")
        .download(body.source_storage_path);

      if (downloadError) {
        console.error("Storage download error:", downloadError);
      } else if (fileBlob) {
        const mimeType =
          body.source_mime_type || fileBlob.type || "application/octet-stream";
        const rawBytes = new Uint8Array(await fileBlob.arrayBuffer());

        if (mimeType === "application/pdf") {
          const processedPdf = await extractPdfPages(
            rawBytes,
            body.page_from,
            body.page_to
          );
          parts.push({
            inline_data: {
              mime_type: "application/pdf",
              data: encodeBase64(processedPdf),
            },
          });
        } else if (mimeType.startsWith("image/")) {
          parts.push({
            inline_data: {
              mime_type: mimeType,
              data: encodeBase64(rawBytes),
            },
          });
        } else if (mimeType.startsWith("text/")) {
          const textContent = new TextDecoder().decode(rawBytes).slice(0, 30000);
          parts.push({
            text: `\n--- UPLOADED TEXTBOOK / SOURCE CONTENT ---\n${textContent}\n--- END SOURCE CONTENT ---`,
          });
        }
      }
    } else if (
      body.source_file_url &&
      /^https?:\/\//i.test(body.source_file_url)
    ) {
      // Optional best-effort fetch of external PDF/TXT URL (capped at 5MB)
      try {
        const externalRes = await fetch(body.source_file_url);
        if (externalRes.ok) {
          const contentType = externalRes.headers.get("content-type") || "";
          const buf = new Uint8Array(await externalRes.arrayBuffer());
          if (buf.byteLength <= 5 * 1024 * 1024) {
            if (contentType.includes("application/pdf")) {
              const processedPdf = await extractPdfPages(
                buf,
                body.page_from,
                body.page_to
              );
              parts.push({
                inline_data: {
                  mime_type: "application/pdf",
                  data: encodeBase64(processedPdf),
                },
              });
            } else if (contentType.includes("text/plain")) {
              const textContent = new TextDecoder().decode(buf).slice(0, 30000);
              parts.push({
                text: `\n--- SOURCE TEXT FROM URL ---\n${textContent}\n--- END SOURCE ---`,
              });
            }
          }
        }
      } catch (urlErr) {
        console.warn("Could not fetch external URL directly:", urlErr);
      }
    }

    // Call Google Gemini API (gemini-3.5-flash-lite)
    const geminiResponse = await fetch(geminiEndpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {
          parts: [{ text: buildSystemPrompt(body.language) }],
        },
        contents: [
          {
            role: "user",
            parts,
          },
        ],
        generationConfig: {
          temperature: 0.4,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!geminiResponse.ok) {
      const errText = await geminiResponse.text();
      console.error("Gemini API error:", errText);
      return new Response(
        JSON.stringify({
          error: `Gemini API request failed (${geminiResponse.status}). Please verify GEMINI_API_KEY.`,
        }),
        {
          status: 502,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    const geminiJson = await geminiResponse.json();
    const rawText =
      geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

    if (!rawText) {
      throw new Error("Gemini returned an empty response.");
    }

    let generatedContent: Record<string, unknown>;
    try {
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();
      generatedContent = JSON.parse(cleaned);
    } catch {
      throw new Error("Failed to parse structured JSON from Gemini output.");
    }

    // Save the generated lesson plan into Supabase
    const planMode = body.plan_mode || "full";
    const { data: savedPlan, error: insertError } = await supabase
      .from("lesson_plans")
      .insert({
        user_id: user.id,
        language: body.language,
        school: body.school,
        teacher_name: body.teacher_name,
        grade: body.grade,
        subject: body.subject,
        term: body.term,
        minutes_per_period: minutesPerPeriod,
        total_periods: totalPeriods,
        period_dates: periodDates,
        notes: body.notes || null,
        source_file_url: body.source_storage_path || body.source_file_url || null,
        page_from: body.page_from ?? null,
        page_to: body.page_to ?? null,
        section: body.section || "secondary",
        plan_mode: planMode,
        lp_format: body.lp_format || "general",
        price_lkr: planMode === "template" ? 500 : 1000,
        download_status: "none",
        generated_content: generatedContent,
      })
      .select()
      .single();

    if (insertError) {
      console.error("DB insert error:", insertError);
      return new Response(
        JSON.stringify({
          error: "Generated lesson plan, but failed to save to database.",
          details: insertError.message,
        }),
        {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
      );
    }

    return new Response(JSON.stringify({ lesson_plan: savedPlan }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    console.error("Edge Function error:", err);
    return new Response(
      JSON.stringify({
        error: err instanceof Error ? err.message : "Unexpected server error",
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  }
});
