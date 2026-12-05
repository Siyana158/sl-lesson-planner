export type SchoolCalendarType =
  | "Muslim Schools"
  | "Sinhala & Tamil Schools"
  | string;

export interface SchoolCalendarEntry {
  id: string;
  year: number;
  type: SchoolCalendarType;
  labelTa: string;
  labelSi: string;
  labelEn: string;
  starts: [string, string, string];
  days: [number, number, number];
}

export const DEFAULT_SCHOOL_CALENDARS: SchoolCalendarEntry[] = [
  {
    id: "2027-st",
    year: 2027,
    type: "Sinhala & Tamil Schools",
    labelTa: "சிங்கள, தமிழ் மொழிமூலப் பாடசாலைகள் – 2027",
    labelSi: "සිංහල හා දෙමළ පාසල් – 2027",
    labelEn: "Sinhala & Tamil Schools – 2027",
    starts: ["2027-01-04", "2027-04-26", "2027-08-30"],
    days: [64, 66, 67],
  },
  {
    id: "2027-muslim",
    year: 2027,
    type: "Muslim Schools",
    labelTa: "முஸ்லிம் பாடசாலைகள் – 2027",
    labelSi: "මුස්ලිම් පාසල් – 2027",
    labelEn: "Muslim Schools – 2027",
    starts: ["2027-01-04", "2027-05-03", "2027-08-30"],
    days: [51, 79, 67],
  },
  {
    id: "2026-st",
    year: 2026,
    type: "Sinhala & Tamil Schools",
    labelTa: "சிங்கள, தமிழ் மொழிமூலப் பாடசாலைகள் – 2026",
    labelSi: "සිංහල හා දෙමළ පාසල් – 2026",
    labelEn: "Sinhala & Tamil Schools – 2026",
    starts: ["2026-01-05", "2026-04-27", "2026-08-31"],
    days: [65, 65, 67],
  },
  {
    id: "2026-muslim",
    year: 2026,
    type: "Muslim Schools",
    labelTa: "முஸ்லிம் பாடசாலைகள் – 2026",
    labelSi: "මුස්ලිම් පාසල් – 2026",
    labelEn: "Muslim Schools – 2026",
    starts: ["2026-01-05", "2026-05-04", "2026-08-31"],
    days: [52, 78, 67],
  },
];

export function splitPeriodsAcrossTerms(
  annualPeriods: number,
  days: [number, number, number]
): [number, number, number] {
  const totalDays = days[0] + days[1] + days[2] || 197;
  const t1 = Math.max(1, Math.round((annualPeriods * days[0]) / totalDays));
  const t2 = Math.max(1, Math.round((annualPeriods * days[1]) / totalDays));
  const t3 = Math.max(1, annualPeriods - t1 - t2);
  return [t1, t2, t3];
}

export function daysToWeeks(
  days: [number, number, number]
): [number, number, number] {
  return [
    Math.max(1, Math.round(days[0] / 5)),
    Math.max(1, Math.round(days[1] / 5)),
    Math.max(1, Math.round(days[2] / 5)),
  ];
}
