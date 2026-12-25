import "server-only";
import { answerSchema, instructions, TIMEOUT_MS, type AskProvider } from "./types";

/** Has to be a model that can see pictures. Get it once with: ollama pull llama3.2-vision */
const MODEL = "llama3.2-vision";

/** Ollama on Shyam's own Mac. The photo stays on that Mac, so this works only when the app runs there too. */
export const askOllama: AskProvider = async (photo, note, ask = fetch) => {
  const base = process.env.OLLAMA_URL || "http://127.0.0.1:11434";
  const response = await ask(new URL("/api/chat", base), {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL, stream: false, format: answerSchema, options: { temperature: 0 },
      messages: [{ role: "user", content: instructions(note), images: [photo.base64] }],
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", redirect: "error",
  });
  if (!response.ok) throw new Error(`Ollama answered ${response.status}.`);
  const body = await response.json() as { message?: { content?: string } };
  if (!body.message?.content) throw new Error("Ollama gave no answer.");
  return body.message.content;
};
