import { ActiveWorkout } from "@/features/physique/workout/active-workout";
import { loadWorkoutPage } from "@/features/physique/workout/data";
import { StartScreen } from "@/features/physique/workout/start-screen";

export default async function WorkoutPage() {
  const data = await loadWorkoutPage();
  if ("start" in data) return <StartScreen {...data.start} />;
  const { workout } = data.active;
  // A new key for each workout, so nothing from the last one stays on the screen.
  return <ActiveWorkout key={`${workout.id} ${workout.startedAt}`} {...data.active} />;
}
