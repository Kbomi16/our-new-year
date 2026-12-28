import type { Metadata } from "next";
import { isAdmin } from "../../lib/admin";
import { adminPageSize, listAdminWishes } from "../../lib/admin-list";
import { site } from "../../lib/site";
import Login from "./Login";
import Wishes from "./Wishes";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: `${site.name} 관리자`, robots: { index: false, follow: false } };

export default async function AdminPage() {
  if (!await isAdmin()) return <Login />;
  const rows = await listAdminWishes();
  return (
    <main className="admin">
      <h1>남긴 소원</h1>
      <p>숨긴 소원은 하늘과 목록, 개수에서 빠지고 여기에서 다시 복구할 수 있어요. 숨겨진 소원의 작성자는 수정하거나 다시 남길 수 없어요.</p>
      {rows ? <Wishes initial={rows} pageSize={adminPageSize} /> : <p className="admin-error">소원을 불러오지 못했어요.</p>}
    </main>
  );
}
