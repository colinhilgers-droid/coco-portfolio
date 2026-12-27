import { supabase } from "../../../lib/supabase";

// Supabase pauses free projects that are not used for a week. Vercel opens this
// address four times a day (see vercel.json): it only reads the public photos.
export const dynamic = "force-dynamic";

export async function GET() {
  const { data, error } = await supabase
    .from("photos")
    .select("id")
    .eq("is_published", true)
    .limit(1);

  const awake = !error && (data?.length ?? 0) > 0;
  if (error) console.error("keep-alive:", error.message);
  return Response.json({ awake }, { status: error ? 500 : 200 });
}
