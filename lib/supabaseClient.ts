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
export const EMPLOYEE_FACES_BUCKET = "employee-faces";

async function uploadImageToBucket(
  bucket: string,
  objectPath: string,
  fileOrBlob: File | Blob
): Promise<{ publicUrl: string | null; error: string | null }> {
  if (!supabase) {
    return {
      publicUrl: null,
      error: "Supabase URL not configured in .env.local",
    };
  }

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, fileOrBlob, {
      cacheControl: "3600",
      upsert: true,
      contentType: fileOrBlob.type || "image/png",
    });

  if (uploadError) {
    return { publicUrl: null, error: uploadError.message };
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);

  return { publicUrl: data.publicUrl, error: null };
}

/**
 * Uploads an image File or Blob to the `car-scans` Supabase Storage bucket
 * and returns its public URL, or null when Supabase is not yet configured.
 */
export async function uploadImageToCarScans(
  fileOrBlob: File | Blob,
  folder: "bookings" | "attendance",
  fileName: string
): Promise<{ publicUrl: string | null; error: string | null }> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return uploadImageToBucket(
    CAR_SCANS_BUCKET,
    `${folder}/${Date.now()}-${safeName}`,
    fileOrBlob
  );
}

/**
 * Uploads a registered employee face photo to the `employee-faces` bucket.
 */
export async function uploadImageToEmployeeFaces(
  fileOrBlob: File | Blob,
  fileName: string
): Promise<{ publicUrl: string | null; error: string | null }> {
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
  return uploadImageToBucket(
    EMPLOYEE_FACES_BUCKET,
    `profiles/${Date.now()}-${safeName}`,
    fileOrBlob
  );
}
