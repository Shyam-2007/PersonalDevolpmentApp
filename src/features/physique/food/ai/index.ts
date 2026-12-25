import "server-only";
import { cookies } from "next/headers";
import { askGemini } from "./gemini";
import { askOllama } from "./ollama";
import { readAnswer } from "./read-answer";
import type { AskProvider, ProviderName, SeenFood } from "./types";

/** To add a provider: write one file like gemini.ts and add it here. */
const providers: Record<ProviderName, AskProvider> = { gemini: askGemini, ollama: askOllama };

/** A made-up answer for browser tests. It never exists in production, and with it no real service is asked. */
async function testAnswer(): Promise<{ provider: ProviderName | null; answer: string | null } | null> {
  if (process.env.NODE_ENV === "production") return null;
  const jar = await cookies();
  const fake = jar.get("test-food-ai")?.value;
  if (fake) return JSON.parse(decodeURIComponent(fake));
  return jar.has("test-now") ? { provider: null, answer: null } : null;
}

/** The provider in FOOD_AI_PROVIDER, or null when food photos are off. */
export async function foodAiProvider(): Promise<ProviderName | null> {
  const test = await testAnswer();
  if (test) return test.provider;
  const name = process.env.FOOD_AI_PROVIDER;
  return name === "gemini" || name === "ollama" ? name : null;
}

/** Names the foods in a photo and guesses their weights. Throws when the AI is off, fails or answers nonsense. */
export async function identifyFood(photo: Uint8Array, note: string): Promise<SeenFood[]> {
  const test = await testAnswer();
  if (test) {
    if (test.answer === null) throw new Error("The pretend AI did not answer.");
    return readAnswer(test.answer);
  }
  const name = await foodAiProvider();
  if (!name) throw new Error("Food photos are off.");
  return readAnswer(await providers[name]({ base64: Buffer.from(photo).toString("base64"), mimeType: "image/jpeg" }, note));
}
