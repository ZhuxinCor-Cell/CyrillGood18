import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

async function destroyCloudinaryAsset(cloudName: string, apiKey: string, apiSecret: string, publicId: string, resourceType: "video" | "image") {
  const form = new FormData();
  form.set("public_id", publicId);
  form.set("invalidate", "true");
  const credentials = btoa(`${apiKey}:${apiSecret}`);
  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`, {
    method: "POST", headers: { Authorization: `Basic ${credentials}` }, body: form,
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !["ok", "not found"].includes(result?.result)) {
    throw new Error(result?.error?.message || `Cloudinary ${resourceType} delete failed`);
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const cloudName = Deno.env.get("CLOUDINARY_CLOUD_NAME");
    const cloudApiKey = Deno.env.get("CLOUDINARY_API_KEY");
    const cloudApiSecret = Deno.env.get("CLOUDINARY_API_SECRET");
    if (!supabaseUrl || !anonKey || !cloudName || !cloudApiKey || !cloudApiSecret) {
      return json({ error: "Server secrets belum lengkap. Periksa konfigurasi Supabase dan Cloudinary." }, 500);
    }

    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) return json({ error: "Silakan login terlebih dahulu." }, 401);

    // User JWT is forwarded so RLS and the explicit owner check both apply.
    const supabase = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) return json({ error: "Sesi login tidak valid atau sudah kedaluwarsa." }, 401);

    const body = await req.json().catch(() => ({}));
    const videoId = typeof body.videoId === "string" ? body.videoId : "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(videoId)) {
      return json({ error: "ID video tidak valid." }, 400);
    }

    const { data: video, error: lookupError } = await supabase
      .from("videos")
      .select("id,user_id,cloudinary_public_id,cloudinary_thumbnail_public_id")
      .eq("id", videoId).maybeSingle();
    if (lookupError) return json({ error: lookupError.message }, 400);
    if (!video) return json({ error: "Video tidak ditemukan atau bukan milik akun ini." }, 404);
    if (video.user_id !== authData.user.id) return json({ error: "Kamu hanya bisa menghapus video milik sendiri." }, 403);

    // Delete media before the row. A retry is safe: Cloudinary 'not found' is treated as already deleted.
    if (video.cloudinary_public_id) {
      await destroyCloudinaryAsset(cloudName, cloudApiKey, cloudApiSecret, video.cloudinary_public_id, "video");
    }
    if (video.cloudinary_thumbnail_public_id) {
      await destroyCloudinaryAsset(cloudName, cloudApiKey, cloudApiSecret, video.cloudinary_thumbnail_public_id, "image");
    }

    const { error: deleteError } = await supabase.from("videos").delete().eq("id", videoId).eq("user_id", authData.user.id);
    if (deleteError) return json({ error: deleteError.message }, 400);
    return json({ success: true, deletedVideoId: videoId });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : "Terjadi kesalahan tak terduga." }, 500);
  }
});
