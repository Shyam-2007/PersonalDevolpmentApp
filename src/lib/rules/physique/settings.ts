/** Every number the check-in rules use. Most are planning judgements, so change them here and nowhere else. */
export const checkInSettings = {
  /** A check-in covers 14 days and comes round every 14 days. */
  periodDays: 14,
  /** Rule 1: enough logging to judge by. */
  minFoodDays: 10,
  minWeighInsPerWeek: 3,
  /** Rule 2: this many main lifts down by more than this percent means a lighter week. */
  liftsDown: 2,
  liftDropPercent: 5,
  /** Rules 3 to 6: the planned loss, in percent of body weight a week. */
  slowestLoss: 0.25,
  fastestLoss: 0.5,
  /** Rules 5 and 6, inches. */
  waistDrop: 0.25,
  stepKcal: 150,
  minCalories: 2400,
  maxCalories: 2900,
  /** Where "Lean enough" moves calories. */
  maintenanceCalories: 2900,
  /** A lift is stuck when its best result is this many sessions old, counting the session that set it. */
  stuckSessions: 3,
  proteinRange: [170, 190],
  /** The compound lifts in the starter templates, by the exercise list's own ids. */
  mainLifts: [
    "Barbell_Squat", "Leg_Press", "Barbell_Hip_Thrust", "Romanian_Deadlift", "Barbell_Deadlift",
    "Barbell_Bench_Press_-_Medium_Grip", "Barbell_Incline_Bench_Press_-_Medium_Grip", "Incline_Dumbbell_Press", "Machine_Bench_Press",
    "Standing_Military_Press", "Bent_Over_Barbell_Row", "Seated_Cable_Rows", "Wide-Grip_Lat_Pulldown", "Pullups",
  ],
} as const;
