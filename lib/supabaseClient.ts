import { createClient, SupabaseClient } from "@supabase/supabase-js";

const cleanEnv = (val?: string) =>
  (val ?? "").trim().replace(/^['"]|['"]$/g, "");

const supabaseUrl = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(
  /\/+$/,
  ""
);
const supabaseAnonKey = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

export const isSupabaseConfigured =
  supabaseUrl.startsWith("https://") && supabaseAnonKey.length > 0;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl.trim(), supabaseAnonKey.trim(), {
      realtime: {
        params: {
          eventsPerSecond: 10,
        },
      },
    })
  : null;

export const CAR_SCANS_BUCKET = "car-scans";

/**
 * Uploads an image File or Blob to the `car-scans` Supabase Storage bucket
 * and returns its public URL, or null when Supabase is not yet configured.
 */
export async function uploadImageToCarScans(
  fileOrBlob: File | Blob,
  folder: "bookings" | "attendance",
  fileName: string
): Promise<{ publicUrl: string | null; error: string | null }> {
  if (!supabase) {
    return {
      publicUrl: null,
      error: "Supabase URL not configured in .env.local",
    };
  }

  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const objectPath = `${folder}/${Date.now()}-${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(CAR_SCANS_BUCKET)
    .upload(objectPath, fileOrBlob, {
      cacheControl: "3600",
      upsert: true,
      contentType: fileOrBlob.type || "image/png",
    });

  if (uploadError) {
    return { publicUrl: null, error: uploadError.message };
  }

  const { data } = supabase.storage
    .from(CAR_SCANS_BUCKET)
    .getPublicUrl(objectPath);

  return { publicUrl: data.publicUrl, error: null };
}
