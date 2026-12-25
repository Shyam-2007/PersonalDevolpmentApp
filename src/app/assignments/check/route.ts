import { syncCanvas } from "@/features/assignments/sync";

/**
 * The automatic check when the page opens. It is an address and not a server action,
 * because the browser runs server actions one at a time, and a slow Canvas would hold up ticks.
 */
export async function POST() {
  try {
    return Response.json({ status: (await syncCanvas({ onlyIfDue: true })).status });
  } catch (error) {
    console.error(error);
    return Response.json({ status: "failed" }, { status: 500 });
  }
}
