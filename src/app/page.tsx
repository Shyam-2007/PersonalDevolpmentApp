import { redirect } from "next/navigation";
import { createClient } from "@/lib/db/server";

// Setup test page. The real Home replaces it.
export default async function SetupTestPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/login");
  return (
    <main className="mx-auto max-w-sm p-4">
      <h1 className="text-[28px] font-semibold">Setup works</h1>
      <div className="mt-4 rounded-[28px] bg-[#bfe0c2] p-5 text-[#1c1d1c]">
        <p className="text-[17px] font-medium">Signed in</p>
        <p className="text-[15px]">{data.user.email}</p>
        <p className="mt-2 text-[13px] text-[#3d403c]">
          The practice database confirmed this account.
        </p>
      </div>
    </main>
  );
}
