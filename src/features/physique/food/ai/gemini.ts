import "server-only";
import { answerSchema, instructions, TIMEOUT_MS, type AskProvider } from "./types";

const MODEL = "gemini-3.8-flash";

/** Google's Gemini. Needs GEMINI_API_KEY. On the free tier Google may use the photo to improve its products. */
export const askGemini: AskProvider = async (photo, note, ask = fetch) => {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");
  const response = await ask(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
    method: "POST",
    // The key goes in a header, never in the address, so it cannot end up in a log of addresses.
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ inlineData: { mimeType: photo.mimeType, data: photo.base64 } }, { text: instructions(note) }] }],
      generationConfig: { responseMimeType: "application/json", responseJsonSchema: answerSchema },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", redirect: "error",
  });
  if (!response.ok) throw new Error(`Gemini answered ${response.status}.`);
  const body = await response.json() as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
  const text = body.candidates?.[0]?.content?.parts?.filter((p) => !p.thought).map((p) => p.text ?? "").join("");
  if (!text) throw new Error("Gemini gave no answer.");
  return text;
};
