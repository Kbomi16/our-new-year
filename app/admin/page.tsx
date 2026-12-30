import type { Metadata } from "next";
import { isAdmin } from "../../lib/admin";
import { adminPageSize, listAdminWishes } from "../../lib/admin-list";
import { previewHref, previewScenes } from "../../lib/admin-preview";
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
      <section className="admin-show">
        <h2>새해 연출 미리 보기</h2>
        <p>1월 1일 이후에도 밤, 카운트다운, 폭죽, 해돋이, 낮을 몇 번이든 다시 볼 수 있어요. 실제 방문 기록은 바뀌지 않아요.</p>
        <div className="admin-show-grid">
          {previewScenes.map(scene => (
            <a key={scene.mode} className={`scene-${scene.mode}`} href={previewHref(scene.mode)}>
              <strong>{scene.label}</strong>
              <span>{scene.hint}</span>
            </a>
          ))}
        </div>
      </section>
      {rows ? <Wishes initial={rows} pageSize={adminPageSize} /> : <p className="admin-error">소원을 불러오지 못했어요.</p>}
    </main>
  );
}
