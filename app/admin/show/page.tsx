import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isAdmin } from "../../../lib/admin";
import { previewMode, previewSearch } from "../../../lib/admin-preview";
import { site } from "../../../lib/site";
import AdminShow from "./AdminShow";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${site.name} 연출 미리보기`, robots: { index: false, follow: false } };

function configured() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && key);
}

export default async function AdminShowPage({ searchParams }: { searchParams: Promise<{ mode?: string; testTime?: string }> }) {
  if (!await isAdmin()) redirect("/admin");
  const params = await searchParams;
  const mode = previewMode(params.mode ?? null);
  if (!params.testTime) redirect(`/admin/show?mode=${mode}&${previewSearch(mode)}`);
  return <AdminShow configured={configured()} mode={mode} />;
}
