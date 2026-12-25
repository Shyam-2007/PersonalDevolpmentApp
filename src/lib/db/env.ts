function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing setting ${name}. See .env.example.`);
  return value;
}

// Next.js only fills in NEXT_PUBLIC_ settings when the full name is written out.
export const supabaseUrl = () =>
  required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
export const supabaseKey = () =>
  required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
