import type { Story } from "./writer";
import type { Drawn } from "./images";

const ANIMALS = [
  { ko: "여우", en: "Fox", ears: "pointy" },
  { ko: "고양이", en: "Cat", ears: "pointy" },
  { ko: "곰", en: "Bear", ears: "round" },
  { ko: "토끼", en: "Bunny", ears: "long" },
  { ko: "개구리", en: "Frog", ears: "eyes" },
] as const;
const BODY = ["#ffe14d", "#7cc6ff", "#ff9db0", "#9be15d", "#c7a6ff", "#ffb37a"];
const MASK = ["#ff5a3c", "#1a6fd1", "#161616", "#c22a10"];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function fakeStory(answers: Record<string, string>, seed: string): Story {
  const h = hash(seed);
  const animal = ANIMALS[h % ANIMALS.length];
  const food = answers.food || "라면";
  const chrono = answers.chrono === "morning" ? "the sun comes up" : answers.chrono === "night" ? "the moon is out" : "it's nap time";
  return {
    characterName: `${food} 좋아하는 ${animal.ko}`,
    characterNameEn: `${food}-Loving ${animal.en}`,
    clue1: `I come alive when ${chrono}, and ${food} is my magic fuel.`,
    clue2: `My secret ritual: ${answers.habit || "something mysterious"}.`,
    clue3: `Long ago they called me "${answers.nickname || "???"}".`,
    askQuestion: `What's the story behind "${answers.nickname || "your nickname"}"?`,
    imagePrompt: `${animal.en.toLowerCase()} adventurer`,
    safety: "ok",
  };
}

export function fakeDraw(seed: string): Drawn {
  const h = hash(seed);
  const animal = ANIMALS[h % ANIMALS.length];
  const body = BODY[(h >>> 3) % BODY.length];
  const cloak = BODY[(h >>> 7) % BODY.length];
  const mask = MASK[(h >>> 11) % MASK.length];
  const ears = {
    pointy: `<path d="M36 28 L30 4 L52 20Z" fill="${body}"/><path d="M84 28 L90 4 L68 20Z" fill="${body}"/>`,
    round: `<circle cx="36" cy="24" r="10" fill="${body}"/><circle cx="84" cy="24" r="10" fill="${body}"/>`,
    long: `<ellipse cx="46" cy="10" rx="7" ry="18" fill="${body}"/><ellipse cx="74" cy="10" rx="7" ry="18" fill="${body}"/>`,
    eyes: `<circle cx="44" cy="24" r="11" fill="${body}"/><circle cx="76" cy="24" r="11" fill="${body}"/>`,
  }[animal.ears];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-6 -14 132 134" width="512" height="512">
<rect x="-6" y="-14" width="132" height="134" fill="#fffdf6"/>
<g stroke="#161616" stroke-width="3" stroke-linejoin="round">
<path d="M30 112 Q32 74 60 72 Q88 74 90 112Z" fill="${cloak}"/>
${ears}
<circle cx="60" cy="48" r="30" fill="${body}"/>
<path d="M30 44 Q60 30 90 44 Q88 60 72 58 Q66 52 60 54 Q54 52 48 58 Q32 60 30 44Z" fill="${mask}"/>
</g>
<circle cx="46" cy="48" r="5" fill="#fff"/><circle cx="74" cy="48" r="5" fill="#fff"/>
<circle cx="46" cy="48" r="2.5" fill="#161616"/><circle cx="74" cy="48" r="2.5" fill="#161616"/>
<path d="M52 66 Q60 72 68 66" stroke="#161616" stroke-width="3" fill="none" stroke-linecap="round"/>
<circle cx="38" cy="62" r="4" fill="#ff9db0"/><circle cx="82" cy="62" r="4" fill="#ff9db0"/>
</svg>`;
  return { bytes: new TextEncoder().encode(svg), mime: "image/svg+xml" };
}
