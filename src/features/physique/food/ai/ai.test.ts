import { afterEach, expect, test, vi } from "vitest";
import { matchDish } from "../search";
import { askGemini } from "./gemini";
import { askOllama } from "./ollama";
import { readAnswer } from "./read-answer";

vi.mock("server-only", () => ({}));
afterEach(() => vi.unstubAllEnvs());
const photo = { base64: "AAAA", mimeType: "image/jpeg" as const };
const answer = '{"foods":[{"name":"Dal","estimatedGrams":200,"confidence":"high"}]}';
/** Stands in for the network, so no test ever asks a real AI. */
const fake = (body: unknown, status = 200) => vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));

test("the answer is read, and foods that make no sense are dropped", () => {
  expect(readAnswer(`\`\`\`json\n${answer}\n\`\`\``)).toEqual([{ name: "Dal", estimatedGrams: 200, confidence: "high" }]);
  expect(readAnswer(JSON.stringify({ foods: [
    { name: " White \n rice ", estimatedGrams: 90_000, confidence: "certain", kcal: 1 }, { name: "Air", estimatedGrams: 0, confidence: "low" },
    { name: "", estimatedGrams: 5 }, { name: "Text weight", estimatedGrams: "100" }, null,
  ] }))).toEqual([{ name: "White rice", estimatedGrams: 5000, confidence: "low" }]);
  expect(readAnswer('{"foods":[]}')).toEqual([]);
  expect(() => readAnswer("I see dal")).toThrow();
  expect(() => readAnswer('{"dishes":[]}')).toThrow();
});

test("Gemini gets the photo, the note and the key in a header, never in the address", async () => {
  vi.stubEnv("GEMINI_API_KEY", "made-up-key");
  const ask = fake({ candidates: [{ content: { parts: [{ text: "thinking", thought: true }, { text: answer }] } }] });
  expect(await askGemini(photo, "cooked in ghee", ask)).toBe(answer);
  const [address, options] = ask.mock.calls[0];
  expect(String(address)).not.toContain("made-up-key");
  expect(new Headers(options!.headers).get("x-goog-api-key")).toBe("made-up-key");
  const sent = JSON.parse(String(options!.body));
  expect(sent.contents[0].parts[0]).toEqual({ inlineData: { mimeType: "image/jpeg", data: "AAAA" } });
  expect(sent.contents[0].parts[1].text).toContain("cooked in ghee");
});

test("Gemini without a key asks nobody, and errors never hold the key", async () => {
  vi.stubEnv("GEMINI_API_KEY", "");
  const ask = fake({});
  await expect(askGemini(photo, "", ask)).rejects.toThrow("not set");
  expect(ask).not.toHaveBeenCalled();
  vi.stubEnv("GEMINI_API_KEY", "made-up-key");
  await expect(askGemini(photo, "", fake({}, 429))).rejects.toThrow("Gemini answered 429.");
  await expect(askGemini(photo, "", fake({ candidates: [] }))).rejects.toThrow("no answer");
});

test("when Gemini is busy or does not answer, a second model is asked once", async () => {
  vi.stubEnv("GEMINI_API_KEY", "made-up-key");
  const good = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: answer }] } }] }));
  const models = (ask: ReturnType<typeof fake>) => ask.mock.calls.map(([address]) => String(address).match(/models\/(.+):/)![1]);
  const busy = fake({}).mockResolvedValueOnce(new Response("{}", { status: 503 })).mockResolvedValueOnce(good());
  expect(await askGemini(photo, "", busy)).toBe(answer);
  expect(new Set(models(busy)).size).toBe(2);
  const slow = fake({}).mockRejectedValueOnce(new DOMException("Too slow", "TimeoutError")).mockResolvedValueOnce(good());
  expect(await askGemini(photo, "", slow)).toBe(answer);
  const wrongKey = fake({}, 403);
  await expect(askGemini(photo, "", wrongKey)).rejects.toThrow("Gemini answered 403.");
  expect(wrongKey).toHaveBeenCalledTimes(1);
});

test("Ollama is asked at its own address", async () => {
  vi.stubEnv("OLLAMA_URL", "http://127.0.0.1:9999");
  const ask = fake({ message: { content: answer } });
  expect(await askOllama(photo, "", ask)).toBe(answer);
  expect(String(ask.mock.calls[0][0])).toBe("http://127.0.0.1:9999/api/chat");
  expect(JSON.parse(String(ask.mock.calls[0][1]!.body))).toMatchObject({ stream: false, messages: [{ images: ["AAAA"] }] });
  await expect(askOllama(photo, "", fake({}, 500))).rejects.toThrow("500");
});

test("a dish is matched only when the food list has every word", () => {
  const list = ["Grilled chicken", "Salmon, cooked", "White rice, cooked", "Dal"].map((name) => ({ name, source: "standard", owner_id: null }));
  expect(matchDish(list, "a bowl of dal").match).toBeNull();
  expect(matchDish(list, "dal").match?.name).toBe("Dal");
  expect(matchDish(list, "white rice").match?.name).toBe("White rice, cooked");
  const salmon = matchDish(list, "grilled salmon");
  expect(salmon.match).toBeNull();
  expect(salmon.others.map((f) => f.name).sort()).toEqual(["Grilled chicken", "Salmon, cooked"]);
  expect(matchDish([{ name: "Licorice", source: "standard", owner_id: null }], "rice")).toEqual({ match: null, others: [] });
  expect(matchDish(list, "pizza")).toEqual({ match: null, others: [] });
});
