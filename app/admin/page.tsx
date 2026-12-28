import type { Metadata } from "next";
import { isAdmin } from "../../lib/admin";
import { adminPageSize, listAdminLanterns } from "../../lib/admin-list";
import Lanterns from "./Lanterns";
import Login from "./Login";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "해돋이 소원 관리자", robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!await isAdmin()) return <Login />;
  const rows = await listAdminLanterns();
  return (
    <main className="admin">
      <h1>띄운 풍등</h1>
      <p>숨긴 풍등은 하늘과 목록, 개수에서 빠지고 여기에서 다시 복구할 수 있어요. 숨겨진 풍등의 작성자는 수정하거나 다시 띄울 수 없어요.</p>
      {rows ? <Lanterns initial={rows} pageSize={adminPageSize} /> : <p className="admin-error">풍등을 불러오지 못했어요.</p>}
    </main>
  );
}
