import "server-only";
import { parseBarcode } from "./barcode";
import { tidy, type Nutrition } from "./nutrition";

/** What a barcode lookup found. A number is null when the product page leaves it out. */
export type Product = {
  barcode: string; name: string; unit: string; unitGrams: number;
} & { [K in keyof Nutrition]: number | null };
export type Lookup = { status: "found"; product: Product } | { status: "not_found" } | { status: "unavailable" };

const TIMEOUT_MS = 8000;
const MAX_LENGTH = 200_000;
const fields = "code,product_name,brands,serving_quantity,serving_quantity_unit,nutriments";

const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/\p{C}/gu, " ").replace(/\s+/g, " ").trim().slice(0, max).trim() : "";
function number(value: unknown, max: number): number | null {
  const n = typeof value === "string" && value.trim() ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}

/** Keeps only values that make sense. Anyone can edit Open Food Facts, so nothing in it is trusted. */
export function readProduct(body: unknown, barcode: string): Lookup {
  const root = record(body);
  if (root.status === 0) return { status: "not_found" };
  const product = record(root.product);
  if (parseBarcode(product.code ?? root.code) !== barcode) return { status: "not_found" };
  const name = text(product.product_name, 120);
  const brand = text(typeof product.brands === "string" ? product.brands.split(",")[0] : "", 60);
  const n = record(product.nutriments);
  const kilojoules = number(n["energy_100g"], 4000);
  const kcal = number(n["energy-kcal_100g"], 950) ?? (kilojoules === null ? null : number(kilojoules / 4.184, 950));
  const round = (value: number | null) => (value === null ? null : tidy(value, 2));
  const serving = number(product.serving_quantity, 2000);
  const hasServing = serving !== null && serving > 0 && /^(g|ml)?$/i.test(text(product.serving_quantity_unit, 10));
  return {
    status: "found",
    product: {
      barcode,
      name: name && brand && !name.toLowerCase().includes(brand.toLowerCase()) ? `${name}, ${brand}` : name || brand,
      unit: hasServing ? "serving" : "100 g",
      unitGrams: hasServing ? tidy(serving, 2) : 100,
      kcal: round(kcal),
      protein: round(number(n["proteins_100g"], 100)),
      carbs: round(number(n["carbohydrates_100g"], 100)),
      fat: round(number(n["fat_100g"], 100)),
    },
  };
}

/** Asks Open Food Facts about one checked barcode. Sends nothing but the number. Tests pass their own `ask`. */
export async function lookUpProduct(barcode: string, ask: typeof fetch = fetch): Promise<Lookup> {
  if (parseBarcode(barcode) !== barcode) return { status: "not_found" };
  try {
    const response = await ask(`https://world.openfoodfacts.org/api/v2/product/${barcode}?fields=${fields}`, {
      headers: { "User-Agent": "PersonalFoodLog/1.0", Accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store", credentials: "omit",
    });
    if (response.status === 404) return { status: "not_found" };
    if (!response.ok) return { status: "unavailable" };
    const body = await response.text();
    return body.length > MAX_LENGTH ? { status: "unavailable" } : readProduct(JSON.parse(body), barcode);
  } catch {
    return { status: "unavailable" };
  }
}
