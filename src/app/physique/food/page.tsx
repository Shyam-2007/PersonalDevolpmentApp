import { getNow } from "@/lib/dates/now";
import { dayToShow } from "@/features/physique/food/day";
import { FoodScreen } from "@/features/physique/food/food-screen";
import { mealAt } from "@/features/physique/food/nutrition";
import { readFoodLogs, readTarget } from "@/features/physique/food/queries";

export default async function FoodPage({ searchParams }: PageProps<"/physique/food">) {
  const [{ date }, { today, minutes }] = await Promise.all([searchParams, getNow()]);
  const day = dayToShow(date, today);
  const [logs, target] = await Promise.all([readFoodLogs(day), readTarget(day)]);
  return <FoodScreen key={day} day={day} today={today} logs={logs} target={target} defaultMeal={mealAt(minutes)} />;
}
