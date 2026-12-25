import { describe, expect, it } from "vitest";
import list from "../../../../docs/data/foods.json";
import { rankFoods, searchWords } from "./search";

const foods = (list as unknown[][]).map((r) => ({ name: r[0] as string, source: r[7] === "s" ? "standard" : "indb", owner_id: null as string | null }));
const names = (query: string, from = foods) => rankFoods(from, query).map((f) => f.name);

describe("food search", () => {
  it("finds words in any order, and only foods with all of them", () => {
    expect(names("rice brown")[0]).toBe("Brown rice, cooked");
    expect(names("brown rice")).toEqual(names("rice brown").toSorted((a, b) => names("brown rice").indexOf(a) - names("brown rice").indexOf(b)));
    expect(names("chicken biryani").every((n) => /chicken/i.test(n) && /biryani/i.test(n))).toBe(true);
    expect(names("chicken zzz")).toEqual([]);
  });
  it.each([
    ["idli", "Idli"], ["sambar", "Sambar"], ["whole milk", "Whole milk"], ["whey", "Protein powder, whey"], ["eggs", "Egg, whole, boiled"], ["boiled egg", "Egg, whole, boiled"],
    ["banana", "Banana"], ["butter", "Butter"], ["peanut butter", "Peanut butter"], ["PANEER", "Paneer"], ["potatoes", "Potato, boiled"], ["2% milk", "2% milk"],
  ])("puts the plain food first for %s", (query, first) => expect(names(query)[0]).toBe(first));
  it("matches the start of a word before the middle of one", () => {
    const some = ["Pineapple", "Apple"].map((name) => ({ name, source: "standard", owner_id: null }));
    expect(names("appl", some)).toEqual(["Apple", "Pineapple"]);
  });
  it("puts own foods before equal shared ones", () => {
    const own = { name: "Banana", source: "own", owner_id: "me" };
    expect(rankFoods([...foods, own], "banana")[0]).toBe(own);
  });
  it("keeps only letters and digits, and gives nothing for an empty search", () => {
    expect(searchWords(" 100%_ (Milk),* milk ")).toEqual(["100", "milk"]);
    expect(names("  %* ")).toEqual([]);
  });
});
