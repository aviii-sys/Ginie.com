/**
 * File uploads. Paths follow the storage policies in the migrations:
 *   job-images   (public)  <user_id>/<file>
 *   avatars      (public)  <user_id>/avatar.<ext>
 *   aadhaar-docs (private) <user_id>/aadhaar-front|back.<ext>
 *   chat-images  (private) <job_id>/<user_id>/<file>   read with short-lived signed URLs
 */
import { supabase } from "@/integrations/supabase/client";
import { GinieError, toGinieError } from "./api/errors";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function assertImage(file: File) {
  if (!file.type.startsWith("image/")) throw new GinieError("Please choose an image file.");
  if (file.size > MAX_IMAGE_BYTES) throw new GinieError("Images must be 5 MB or smaller.");
}

/** Safe, policy-compatible file name: letters, digits, dot, dash, underscore only. */
export function uniqueFileName(file: File, stem?: string): string {
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "jpg";
  const base = stem ?? `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `${base}.${ext}`;
}

export async function uploadJobImage(userId: string, file: File): Promise<string> {
  assertImage(file);
  const path = `${userId}/${uniqueFileName(file)}`;
  const { error } = await supabase.storage.from("job-images").upload(path, file, { contentType: file.type });
  if (error) throw toGinieError(error);
  return supabase.storage.from("job-images").getPublicUrl(path).data.publicUrl;
}

export async function uploadAvatar(userId: string, file: File): Promise<string> {
  assertImage(file);
  const path = `${userId}/${uniqueFileName(file, "avatar")}`;
  const { error } = await supabase.storage.from("avatars").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw toGinieError(error);
  // Cache-bust so the new photo shows straight away.
  return `${supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl}?v=${Date.now()}`;
}

export async function uploadAadhaarImage(userId: string, file: File, side: "front" | "back"): Promise<string> {
  assertImage(file);
  const path = `${userId}/${uniqueFileName(file, `aadhaar-${side}`)}`;
  const { error } = await supabase.storage.from("aadhaar-docs").upload(path, file, { upsert: true, contentType: file.type });
  if (error) throw toGinieError(error);
  return path;
}

/** Returns the storage path to save on the message (not a URL). */
export async function uploadChatImage(jobId: string, userId: string, file: File): Promise<string> {
  assertImage(file);
  const path = `${jobId}/${userId}/${uniqueFileName(file)}`;
  const { error } = await supabase.storage.from("chat-images").upload(path, file, { contentType: file.type });
  if (error) throw toGinieError(error);
  return path;
}

const signedCache = new Map<string, { url: string; expires: number }>();

/**
 * Chat images saved before the move to the private bucket are full public
 * URLs; newer ones are paths in chat-images and need a signed URL.
 */
export async function resolveChatImage(value: string): Promise<string | null> {
  if (/^https?:\/\//.test(value)) return value;
  const cached = signedCache.get(value);
  if (cached && cached.expires > Date.now()) return cached.url;
  const { data, error } = await supabase.storage.from("chat-images").createSignedUrl(value, 60 * 10);
  if (error || !data) return null;
  signedCache.set(value, { url: data.signedUrl, expires: Date.now() + 9 * 60 * 1000 });
  return data.signedUrl;
}
