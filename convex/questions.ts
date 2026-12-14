export type Question = {
  id: string;
  ko: string;
  en: string;
  kind: "choice" | "text";
  options?: { value: string; label: string; labelKo?: string }[];
  example?: string;
};

export type ProfilePage = { ko: string; en: string; note: string; noteKo: string; questions: Question[] };

const MBTI = [
  "ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ",
];

export const PROFILE_PAGES: ProfilePage[] = [
  {
    ko: "가볍게",
    en: "Warm-up",
    note: "Easy ones first. These become the vaguest clue.",
    noteKo: "쉬운 것부터! 제일 애매한 힌트가 돼요.",
    questions: [
      {
        id: "mbti",
        ko: "MBTI",
        en: "Your MBTI",
        kind: "choice",
        options: [...MBTI.map((m) => ({ value: m, label: m })), { value: "?", label: "Not sure", labelKo: "몰라요" }],
      },
      {
        id: "chrono",
        ko: "아침형? 저녁형?",
        en: "Morning person or night owl?",
        kind: "choice",
        options: [
          { value: "morning", label: "Morning", labelKo: "아침형" },
          { value: "night", label: "Night owl", labelKo: "저녁형" },
          { value: "sleepy", label: "Always sleepy", labelKo: "항상 졸림" },
        ],
      },
      {
        id: "birthMonth",
        ko: "태어난 달",
        en: "Birth month",
        kind: "choice",
        options: Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}월` })),
      },
      { id: "food", ko: "제일 좋아하는 음식", en: "Favourite food", kind: "text", example: "엄마표 김치찌개" },
    ],
  },
  {
    ko: "조금 더",
    en: "A bit more",
    note: "The middle clue. Little habits are perfect here.",
    noteKo: "두 번째 힌트예요. 작은 습관이 딱 좋아요.",
    questions: [
      { id: "habit", ko: "나만의 이상한 습관", en: "A weird habit of yours", kind: "text", example: "I name my plants" },
      {
        id: "search",
        ko: "최근에 검색한 것",
        en: "The last thing you searched",
        kind: "text",
        example: "how long can a cat hold a grudge",
      },
      { id: "snack", ko: "편의점 최애 조합", en: "Go-to 편의점 snack combo", kind: "text", example: "바나나우유 + 삼각김밥" },
    ],
  },
  {
    ko: "찐 TMI",
    en: "Real TMI",
    note: "The final clue. Keep it fun: only things you don't mind your 조 knowing.",
    noteKo: "마지막 힌트예요. 조원들이 알아도 괜찮은 재밌는 것만!",
    questions: [
      { id: "nickname", ko: "어릴 때 별명", en: "A childhood nickname", kind: "text", example: "만두 (little dumpling)" },
      {
        id: "secret",
        ko: "가족만 아는 나의 비밀",
        en: "Something only your family knows about you",
        kind: "text",
        example: "I still sleep with my baby blanket",
      },
    ],
  },
];

export const QUESTIONS = PROFILE_PAGES.flatMap((p) => p.questions);
export const MAX_ANSWER = 80;

export function isComplete(answers: Record<string, string>): boolean {
  return QUESTIONS.every((q) => (answers[q.id] ?? "").trim().length > 0);
}
