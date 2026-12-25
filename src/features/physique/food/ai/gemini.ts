import "server-only";
import { answerSchema, instructions, TIMEOUT_MS, type AskProvider } from "./types";

/** Fast models come first. The next one is asked only when Google is too busy, too slow or over its limit. */
const MODELS = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite"];
const busy = (status: number) => status === 429 || status >= 500;

/** Google's Gemini. Needs GEMINI_API_KEY. On the free tier Google may use the photo to improve its products. */
export const askGemini: AskProvider = async (photo, note, ask = fetch) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  const body = JSON.stringify({
    contents: [{ role: "user", parts: [{ inlineData: { mimeType: photo.mimeType, data: photo.base64 } }, { text: instructions(note) }] }],
    generationConfig: { responseMimeType: "application/json", responseJsonSchema: answerSchema },
  });
  const askModel = (model: string) => ask(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    // The key goes in a header, never in the address, so it cannot end up in a log of addresses.
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body, signal: AbortSignal.timeout(TIMEOUT_MS / MODELS.length), cache: "no-store", redirect: "error",
  });
  const first = await askModel(MODELS[0]).catch(() => null);
  const response = first && !busy(first.status) ? first : await askModel(MODELS[1]);
  if (!response.ok) throw new Error(`Gemini answered ${response.status}.`);
  const answer = await response.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = answer.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  if (!text) throw new Error("Gemini gave no answer.");
  return text;
};
