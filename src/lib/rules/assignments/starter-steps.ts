/** First guesses for new assignments. Change the words and minutes here. The first match wins. */
const starterSteps = [
  { word: "homework", steps: [{ title: "First few questions", minutes: 25 }, { title: "Finish the questions", minutes: 35 }] },
  { word: "quiz", steps: [{ title: "Review the chapter", minutes: 25 }, { title: "Take the quiz", minutes: 30 }] },
  { word: "discussion", steps: [{ title: "Read the prompt and take notes", minutes: 15 }, { title: "Write the post", minutes: 30 }] },
];
const anythingElse = [{ title: "Start it", minutes: 25 }, { title: "Finish it", minutes: 35 }];

export type StarterStep = { title: string; minutes: number };

export function starterStepsFor(title: string): StarterStep[] {
  const lower = title.toLowerCase();
  return starterSteps.find((s) => lower.includes(s.word))?.steps ?? anythingElse;
}
