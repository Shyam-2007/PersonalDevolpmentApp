import { describe, expect, it, vi } from "vitest";
import { parseBarcode } from "./barcode";
import { lookUpProduct, readProduct } from "./open-food-facts";

vi.mock("server-only", () => ({}));

describe("parseBarcode", () => {
  it("accepts real lengths with a right last digit", () => {
    expect(parseBarcode("4006381333931")).toBe("4006381333931");
    expect(parseBarcode(" 4006381-333931 ")).toBe("4006381333931");
    expect(parseBarcode("96385074")).toBe("96385074");
  });
  it("gives a US code the same number however it is written", () => {
    for (const same of ["036000291452", "0036000291452", "00036000291452"]) expect(parseBarcode(same)).toBe("0036000291452");
  });
  it("opens up short US codes", () => {
    expect(parseBarcode("04252614", { shortUs: true })).toBe("0042100005264");
    expect(parseBarcode("04252614")).toBe("0042100005264");
  });
  it.each(["", "123", "4006381333932", "40063813339", "abc4006381333931", "../../etc", "00000000", "4006381333931?x=1"])("refuses %j", (text) => expect(parseBarcode(text)).toBeNull());
  it("refuses things that are not text", () => expect(parseBarcode(4006381333931)).toBeNull());
});

const code = "4006381333931";
const body = (product: object) => ({ status: 1, code, product: { code, product_name: "Oat bar", ...product } });
const nutriments = { "energy-kcal_100g": 412.345, proteins_100g: "9.5", carbohydrates_100g: 60, fat_100g: 14 };

describe("readProduct", () => {
  it("reads a full product", () => {
    expect(readProduct(body({ brands: "Made Up Foods, Other", serving_quantity: "40", serving_quantity_unit: "g", nutriments }), code)).toEqual({
      status: "found", product: { barcode: code, name: "Oat bar, Made Up Foods", unit: "serving", unitGrams: 40, kcal: 412.35, protein: 9.5, carbs: 60, fat: 14 },
    });
  });
  it("leaves out numbers that are missing or impossible", () => {
    expect(readProduct(body({ product_name: "x\u0000\n y".padEnd(500, "z"), nutriments: { energy_100g: 418.4, proteins_100g: 900, fat_100g: -1, carbohydrates_100g: "lots" } }), code))
      .toMatchObject({ product: { unit: "100 g", unitGrams: 100, kcal: 100, protein: null, carbs: null, fat: null } });
  });
  it("does not accept another product, or a body that is not one", () => {
    expect(readProduct(body({ code: "96385074" }), code)).toEqual({ status: "not_found" });
    for (const wrong of [null, [], "text", {}, { status: 0 }, { status: 1, product: [] }]) expect(readProduct(wrong, code)).toEqual({ status: "not_found" });
  });
});

describe("lookUpProduct", () => {
  const answer = (text: string, status = 200) => vi.fn<typeof fetch>(async () => new Response(text, { status }));
  it("sends only the number, a plain app name and a time limit", async () => {
    const ask = answer(JSON.stringify(body({ nutriments })));
    expect((await lookUpProduct(code, ask)).status).toBe("found");
    const [url, options] = ask.mock.calls[0];
    expect(new URL(String(url)).pathname).toBe(`/api/v2/product/${code}`);
    expect(options?.headers).toEqual({ "User-Agent": "PersonalFoodLog/1.0", Accept: "application/json" });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });
  it("never asks about a wrong barcode", async () => {
    const ask = answer("{}");
    expect(await lookUpProduct("../secret", ask)).toEqual({ status: "not_found" });
    expect(ask).not.toHaveBeenCalled();
  });
  it("tells missing products from a service that does not answer", async () => {
    expect(await lookUpProduct(code, answer("", 404))).toEqual({ status: "not_found" });
    expect(await lookUpProduct(code, answer("", 503))).toEqual({ status: "unavailable" });
    expect(await lookUpProduct(code, answer("<html>"))).toEqual({ status: "unavailable" });
    expect(await lookUpProduct(code, answer(" ".repeat(300_000)))).toEqual({ status: "unavailable" });
    expect(await lookUpProduct(code, vi.fn<typeof fetch>(async () => { throw new DOMException("slow", "TimeoutError"); }))).toEqual({ status: "unavailable" });
  });
});
