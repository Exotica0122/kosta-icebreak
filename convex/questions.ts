export type Question = {
  id: string;
  ko: string;
  en: string;
  kind: "choice" | "text";
  options?: { value: string; label: string; labelKo?: string }[];
  example?: string;
  /** Shown on the group card at the end of the game. */
  shared?: boolean;
  /** Used only for the picture, never sent to the clue writer. */
  imageOnly?: boolean;
};

export type ProfilePage = { ko: string; en: string; note: string; noteKo: string; questions: Question[] };

const MBTI = [
  "ISTJ", "ISFJ", "INFJ", "INTJ", "ISTP", "ISFP", "INFP", "INTP",
  "ESTP", "ESFP", "ENFP", "ENTP", "ESTJ", "ESFJ", "ENFJ", "ENTJ",
];

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export const PROFILE_PAGES: ProfilePage[] = [
  {
    ko: "가볍게",
    en: "Warm-up",
    note: "Easy ones first. These become the vaguest clue.",
    noteKo: "쉬운 것부터! 제일 애매한 힌트가 돼요.",
    questions: [
      {
        id: "gender",
        ko: "성별",
        en: "Gender",
        kind: "choice",
        imageOnly: true,
        options: [
          { value: "male", label: "Male", labelKo: "남자" },
          { value: "female", label: "Female", labelKo: "여자" },
        ],
      },
      {
        id: "mbti",
        ko: "MBTI",
        en: "Your MBTI",
        kind: "choice",
        shared: true,
        options: [...MBTI.map((m) => ({ value: m, label: m })), { value: "?", label: "Not sure", labelKo: "몰라요" }],
      },
      {
        id: "chrono",
        ko: "아침형? 저녁형?",
        en: "Morning person or night owl?",
        kind: "choice",
        shared: true,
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
        options: MONTHS.map((m, i) => ({ value: String(i + 1), label: m, labelKo: `${i + 1}월` })),
      },
      { id: "food", ko: "제일 좋아하는 음식", en: "Favourite food", kind: "text", example: "spicy noodles" },
    ],
  },
  {
    ko: "조금 더",
    en: "A bit more",
    note: "The middle clue. Hobbies and little habits are perfect here.",
    noteKo: "두 번째 힌트예요. 취미나 작은 습관이 딱 좋아요.",
    questions: [
      { id: "hobby", ko: "취미", en: "A hobby you love", kind: "text", example: "drawing, bouldering, baking", shared: true },
      { id: "habit", ko: "나만의 이상한 습관", en: "A weird habit of yours", kind: "text", example: "I name my plants" },
      {
        id: "superpower",
        ko: "갖고 싶은 초능력",
        en: "A superpower you'd want",
        kind: "text",
        shared: true,
        example: "teleporting straight into bed",
      },
    ],
  },
  {
    ko: "찐 TMI",
    en: "Real TMI",
    note: "The final clue. Keep it fun: only things you don't mind your 조 knowing.",
    noteKo: "마지막 힌트예요. 조원들이 알아도 괜찮은 재밌는 것만!",
    questions: [
      { id: "nickname", ko: "별명", en: "A nickname people call you (or used to)", kind: "text", example: "Bean" },
      {
        id: "secret",
        ko: "사람들이 잘 모르는 나의 모습",
        en: "Something most people don't know about you",
        kind: "text",
        example: "I can solve a Rubik's cube",
      },
    ],
  },
];

export const QUESTIONS = PROFILE_PAGES.flatMap((p) => p.questions);
export const SHARED_QUESTIONS = QUESTIONS.filter((q) => q.shared);
export const MAX_ANSWER = 80;

export function isComplete(answers: Record<string, string>): boolean {
  return QUESTIONS.every((q) => (answers[q.id] ?? "").trim().length > 0);
}
