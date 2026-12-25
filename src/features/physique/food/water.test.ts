import { beforeEach, describe, expect, it, vi } from "vitest";
import { addWater, removeWater } from "./actions";
import { readDayNutrition, readDayWater } from "./queries";

const id = "11111111-1111-4111-8111-111111111111";
/** Stands in for the database: remembers every call and answers with these rows. */
const calls: [string, ...unknown[]][] = [];
let rows: unknown = null;
const db: object = new Proxy({}, { get: (_, name: string) => name === "then"
  ? (done: (r: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done)
  : (...args: unknown[]) => { calls.push([name, ...args]); return db; } });

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// The client is wrapped in an object, because awaiting it directly would run it.
vi.mock("@/lib/db/server", () => ({ requireUser: async () => ({ db, userId: "me" }) }));
vi.mock("@/lib/dates/now", () => ({ getNow: async () => ({ today: "2027-02-12", minutes: 1020, instant: new Date(0) }) }));
beforeEach(() => { calls.length = 0; rows = null; });

describe("water", () => {
  it("adds to today by the server's clock and returns the new id", async () => {
    rows = { id };
    expect(await addWater(8)).toEqual({ ok: true, data: id });
    expect(calls).toContainEqual(["insert", { date: "2027-02-12", ounces: 8 }]);
  });
  it("adds to a past day but never a future one", async () => {
    rows = { id };
    await addWater(12, "2027-02-10");
    expect(calls).toContainEqual(["insert", { date: "2027-02-10", ounces: 12 }]);
    calls.length = 0;
    expect(await addWater(8, "2027-02-13")).toMatchObject({ ok: false });
    expect(calls.some(([name]) => name === "insert")).toBe(false);
  });
  it.each([0, -8, NaN, 500])("refuses %d ounces", async (ounces) => {
    expect(await addWater(ounces)).toMatchObject({ ok: false });
    expect(calls).toEqual([]);
  });
  it("removes one row by id, and refuses anything else", async () => {
    expect(await removeWater(id)).toEqual({ ok: true, data: null });
    expect(calls).toContainEqual(["eq", "id", id]);
    expect(await removeWater("all")).toMatchObject({ ok: false });
  });
  it("reads a day's ounces and nutrition, with zero for an empty day", async () => {
    rows = [];
    expect(await readDayWater()).toBe(0);
    expect(calls).toContainEqual(["eq", "date", "2027-02-12"]);
    rows = [{ ounces: 8 }, { ounces: 12.5 }];
    expect(await readDayWater("2027-02-10")).toBe(20.5);
    rows = [{ kcal: 138, protein: 4.6, carbs: 28.2, fat: 0.3 }, { kcal: 249, protein: 8.7, carbs: 27.2, fat: 11.3 }];
    expect(await readDayNutrition()).toEqual({ kcal: 387, protein: 13.3, carbs: 55.4, fat: 11.6 });
  });
});
