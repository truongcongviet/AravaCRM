import { createClient } from "@supabase/supabase-js";

// Browser client: signed-in users talk to the database directly and the
// row-level-security policies decide what each of them can read or change.
export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);
