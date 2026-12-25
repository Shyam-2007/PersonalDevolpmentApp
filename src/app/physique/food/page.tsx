import { getNow } from "@/lib/dates/now";
import { foodAiProvider } from "@/features/physique/food/ai";
import { dayToShow } from "@/features/physique/food/day";
import { FoodScreen } from "@/features/physique/food/food-screen";
import { mealAt } from "@/features/physique/food/nutrition";
import { readFoodLogs } from "@/features/physique/food/queries";
import { readTarget } from "@/lib/physique/day";

export default async function FoodPage({ searchParams }: PageProps<"/physique/food">) {
  const [{ date }, { today, minutes }] = await Promise.all([searchParams, getNow()]);
  const day = dayToShow(date, today);
  const [logs, target, foodAi] = await Promise.all([readFoodLogs(day), readTarget(day), foodAiProvider()]);
  return <FoodScreen key={day} day={day} today={today} logs={logs} target={target} defaultMeal={mealAt(minutes)} foodAi={foodAi} />;
}
