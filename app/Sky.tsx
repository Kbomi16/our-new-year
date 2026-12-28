"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Share2, Users } from "lucide-react";
import { untilText } from "../lib/format";
import { emptyDraft, type Draft, type Wish } from "../lib/wishes";
import type { MineState } from "../lib/mine";
import { download, makePoster, posterSize } from "../lib/poster";
import { isInAppBrowser, shareText, shareUrl } from "../lib/share";
import { showStep } from "../lib/show";
import { site } from "../lib/site";
import { addWish, loadMine, SkyError, source, updateWish, watchSky } from "../lib/sky";
import { usePresence } from "./usePresence";
import { emptySky, SkyStore } from "../lib/store";
import { visitorId } from "../lib/visitor";
import Countdown from "./Countdown";
import PeopleList from "./PeopleList";
import ShareSheet from "./ShareSheet";
import Sheet from "./Sheet";
import type { SkyHandle } from "./sky/SkyCanvas";
import { useShow } from "./useShow";
import WishSheet from "./WishSheet";
import WriteForm from "./WriteForm";

const SkyView = dynamic(() => import("./sky/SkyView"), { ssr: false });

type Step = "home" | "write";
type Panel = "people" | "share" | null;

const nobody: MineState = { hung: false, deleted: false, editable: false, wish: null };

function number(value: number) {
  return value.toLocaleString("ko-KR");
}

export default function Sky({ allowTest, allowFake, configured }: { allowTest: boolean; allowFake: boolean; configured: boolean }) {
  const [store] = useState(() => new SkyStore(source));
  const [fakeStore, setFakeStore] = useState<SkyStore | null>(null);
  const current = fakeStore ?? store;
  const sky = useSyncExternalStore(current.subscribe, current.get, () => emptySky);

  const [step, setStep] = useState<Step>("home");
  const [panel, setPanel] = useState<Panel>(null);
  const [opened, setOpened] = useState<number | null>(null);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<MineState>(nobody);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState("");
  const [sceneReady, setSceneReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [quality, setQuality] = useState<number>();
  const view = useRef<SkyHandle>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const riseTimer = useRef(0);
  const riseGate = useRef({ panel: null as Panel, step: "home" as Step, showing: false });

  const { phase, count, showAt, testing, left, at, skip } = useShow(allowTest, sceneReady || flat);
  const showing = phase === "show";
  const dawn = phase === "after";
  const mineId = mine.wish?.id;
  const { items, total, ready } = sky;
  const watchers = usePresence(configured && !fakeStore);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const fake = allowFake ? Number(params.get("fake")) : 0;
    let active = true;
    let stop = () => {};
    if (fake > 0) {
      void import("../lib/fake").then(({ fakeSource }) => {
        if (!active) return;
        const next = new SkyStore(fakeSource(Math.min(20_000, Math.floor(fake))));
        setFakeStore(next);
        void next.full();
      });
    } else if (configured) {
      stop = watchSky(store);
      loadMine(visitorId()).then(state => { if (active) setMine(state); }).catch(() => {});
    }
    return () => {
      active = false;
      stop();
    };
  }, [store, allowFake, configured]);

  const sceneLoaded = useCallback(() => {
    // 자동화 테스트에서 느린 렌더러로도 원래 품질을 확인할 때 씁니다.
    const wanted = allowTest ? new URLSearchParams(location.search).get("quality") : null;
    if (wanted && /^[012]$/.test(wanted)) setQuality(Number(wanted));
    setSceneReady(true);
  }, [allowTest]);
  const sceneFailed = useCallback(() => setFlat(true), []);

  // 내 별 말풍선은 매 프레임 위치만 옮기고 React 상태는 바꾸지 않습니다.
  useEffect(() => {
    let frame = 0;
    const place = () => {
      const element = bubble.current;
      if (element) {
        const at = mineId !== undefined && !showing ? view.current?.project(mineId) : null;
        element.style.visibility = at ? "visible" : "hidden";
        if (at) element.style.transform = `translate(${at.x}px, ${at.y}px)`;
      }
      frame = requestAnimationFrame(place);
    };
    frame = requestAnimationFrame(place);
    return () => cancelAnimationFrame(frame);
  }, [mineId, showing]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    riseGate.current = { panel, step, showing };
  }, [panel, step, showing]);

  useEffect(() => () => { window.clearTimeout(riseTimer.current); }, []);

  // 상세 시트가 열려 있는 동안 그 별의 반짝 개수를 다시 맞춥니다.
  useEffect(() => {
    if (opened === null || fakeStore || !configured) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void current.refresh([opened]);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [opened, fakeStore, configured, current]);

  const wish = opened === null ? undefined : items.find(item => item.id === opened)
    ?? (mine.wish?.id === opened ? mine.wish : undefined);
  // 보고 있던 소원이 숨겨지면 시트도 닫습니다.
  if (opened !== null && ready && !items.some(item => item.id === opened)) setOpened(null);
  // 0시 연출이 시작되면 열려 있던 시트를 닫습니다. 작성 중이던 내용은 draft에 그대로 남습니다.
  if (showing && (opened !== null || panel !== null || preview)) {
    setOpened(null);
    setPanel(null);
    setPreview("");
  }
  // 0시 연출 동안에는 작성 화면을 숨기고, 끝나면 적어 둔 내용 그대로 다시 보여 줍니다.
  const writing = step === "write" && !showing;

  const sheetOpen = Boolean(wish || panel || preview || writing);
  const dim = showing ? 1 : sheetOpen ? 0.7 : 1;
  const frame = useCallback(() => ({ ...at(), dim }), [at, dim]);

  const open = useCallback((id: number) => {
    setPanel(null);
    setStep("home");
    setOpened(id);
  }, []);

  function begin() {
    setOpened(null);
    setPanel(null);
    setError("");
    if (editing) setDraft(emptyDraft);
    setEditing(false);
    setStep("write");
  }
  function edit(item: Wish) {
    setOpened(null);
    setError("");
    setEditing(true);
    setDraft({ nickname: item.nickname, memo: item.memo });
    setStep("write");
  }
  function leave() {
    setError("");
    if (editing) {
      setEditing(false);
      setDraft(emptyDraft);
    }
    setStep("home");
  }

  async function submit(data: Draft) {
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      if (fakeStore) throw new SkyError("가상 별을 보는 중에는 저장하지 않아요.", 0);
      if (!configured) throw new SkyError("아직 하늘을 준비하지 못했어요. 잠시 후 다시 시도해 주세요.", 0);
      const revising = editing;
      const saved = revising ? await updateWish(data) : await addWish(data, visitorId());
      store.put(saved);
      setMine({ hung: true, deleted: false, editable: true, wish: saved });
      setDraft(emptyDraft);
      setEditing(false);
      setNotice(revising ? "소원을 수정했어요." : "내 별이 하늘에 떴어요.");
      setStep("home");
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (revising || flat || calm || !view.current) {
        setOpened(saved.id);
      } else {
        view.current.rise(saved.id);
        view.current.face(saved.id);
        window.clearTimeout(riseTimer.current);
        riseTimer.current = window.setTimeout(() => {
          const gate = riseGate.current;
          if (gate.panel === null && gate.step === "home" && !gate.showing) setOpened(saved.id);
        }, 1800);
      }
    } catch (reason) {
      setError(reason instanceof SkyError ? reason.message : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
      if (reason instanceof SkyError && (reason.status === 409 || reason.status === 403)) {
        loadMine(visitorId()).then(setMine).catch(() => {});
      }
    } finally {
      setSaving(false);
    }
  }

  function findMine() {
    if (mineId === undefined || !items.some(item => item.id === mineId)) {
      setNotice(ready ? "내 별을 찾지 못했어요. 잠시 후 다시 시도해 주세요." : "하늘을 불러오고 있어요.");
      return;
    }
    open(mineId);
  }

  const poster = useCallback(async () => {
    const shot = view.current?.capture(posterSize.width, posterSize.height) ?? null;
    return makePoster(shot, { dawn, total, host: new URL(shareUrl()).host });
  }, [dawn, total]);

  const save = useCallback(async (made?: File) => {
    try {
      const file = made ?? await poster();
      if (!isInAppBrowser(navigator.userAgent)) {
        download(file);
        setNotice("이미지를 저장했어요.");
        return;
      }
      // 앱 안의 브라우저는 다운로드를 막는 일이 많아 길게 눌러 저장할 수 있게 띄웁니다.
      const reader = new FileReader();
      reader.onload = () => {
        setPanel(null);
        setPreview(String(reader.result));
      };
      reader.readAsDataURL(file);
    } catch {
      setNotice("이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }, [poster]);

  const wishAction = !wish ? null
    : wish.id === mineId && mine.editable ? { label: "내 소원 수정하기", run: () => edit(wish) }
      : mine.hung ? { label: "닫기", run: () => setOpened(null) }
        : { label: "나도 남길래요", run: begin };

  const counting = count !== null;
  const visible = !showing && !counting;
  const stepName = showAt === null ? null : showStep(showAt);

  return (
    <main className={`app ${dawn ? "dawn" : ""} ${flat ? "flat" : ""}`} data-phase={phase} data-step={step}>
      <SkyView items={items} ready={ready} focus={wish?.id ?? null}
        locked={showing || sheetOpen} frame={frame}
        onOpen={open} onReady={sceneLoaded} onFail={sceneFailed} quality={quality} handle={view} />

      {mineId !== undefined && !flat &&
        <div ref={bubble} className="my-star" aria-hidden="true"><span>내 별</span></div>}

      {visible && !sheetOpen &&
        <header className="top">
          <p className="brand">{site.name}</p>
          <div className="top-actions">
            <button type="button" onClick={() => setPanel("people")}><Users />남긴 사람들</button>
            <button type="button" aria-label="공유하기" onClick={() => setPanel("share")}><Share2 /></button>
          </div>
        </header>}

      {counting &&
        <div className="last-ten">
          <h1>이제 곧 새해예요</h1>
          <p>마지막 10초, 같이 세어볼까요?</p>
          <b key={count} aria-live="assertive">{count}</b>
        </div>}

      {showing && stepName &&
        <div className="show-copy">
          {stepName === "midnight"
            ? <><p>2027년 1월 1일 0시</p><h1>새해가 밝았어요</h1></>
            : <><p>새해 첫날 0시</p><h1>새해 첫 해가<br />떠오르고 있어요</h1></>}
        </div>}

      {visible && step === "home" &&
        <div className="bottom">
          {dawn
            ? <div className="headline">
              <p>2027년 새해</p>
              <h1>새해 복 많이 받으세요</h1>
              <p className="sub">{total ? <>함께 띄운 별 <b>{number(total)}</b>개</> : "해돋이 하늘에 첫 별을 띄워 보세요"}</p>
              {watchers !== null && <p className="watchers">{watchers > 1 ? `지금 ${number(watchers)}명이 같은 하늘을 보고 있어요` : "지금은 혼자 하늘을 보고 있어요"}</p>}
            </div>
            : <div className="headline">
              <p>2027년 1월 1일 0시</p>
              <h1>{left ? untilText(left) : "새해를 기다리고 있어요"}</h1>
              <Countdown left={left} />
              <p className="sub">{ready && !total ? "첫 번째 별을 띄워 보세요"
                : <>지금까지 별 <b>{total || ready ? number(total) : "…"}</b>개가 떴어요</>}</p>
              {watchers !== null && <p className="watchers">{watchers > 1 ? `지금 ${number(watchers)}명이 같은 하늘을 보고 있어요` : "지금은 혼자 하늘을 보고 있어요"}</p>}
            </div>}
          {!configured && !fakeStore && <p className="setup" role="status">하늘 연결 설정이 필요해요. 환경 변수를 채우면 별을 남길 수 있어요.</p>}
          {mine.deleted
            ? <p className="hidden-note" role="status">숨겨진 소원은 수정하거나 다시 남길 수 없어요. 하늘은 계속 둘러볼 수 있어요.</p>
            : dawn
              ? <>
                <button className="primary" type="button" onClick={mine.hung ? findMine : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</button>
                <div className="pair">
                  <button className="secondary" type="button" onClick={() => { void save(); }}>이미지 저장</button>
                  <button className="secondary" type="button" onClick={() => setPanel("share")}>공유하기</button>
                </div>
              </>
              : <button className="primary" type="button" onClick={mine.hung ? findMine : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</button>}
          {!dawn && <p className="hint">하늘을 밀어서 둘러보세요</p>}
        </div>}

      {visible && flat && step === "home" &&
        <section className="flat-list" aria-label="소원 목록">
          <p>이 브라우저에서는 3D 하늘을 볼 수 없어서 소원 목록을 보여 드려요.</p>
          <PeopleList items={items} mine={mineId} open={open} />
        </section>}

      {visible && writing &&
        <Sheet label={editing ? "내 소원 수정" : "소원 남기기"} tall back close={leave}>
          <WriteForm draft={draft} editing={editing} saving={saving} error={error}
            change={setDraft} submit={submit} />
        </Sheet>}

      {showing && <>
        <p className="sr-only" role="status">2027년 새해가 밝았어요</p>
        <button className="skip" type="button" onClick={skip}>건너뛰기</button>
      </>}

      {visible && wish && wishAction &&
        <WishSheet key={wish.id} item={wish} action={wishAction} close={() => setOpened(null)}
          mine={wish.id === mineId} dawn={dawn} sparkle={configured && !fakeStore}
          onCount={count => current.setSparkles(wish.id, count)} notify={setNotice} save={save} />}
      {visible && panel === "people" &&
        <Sheet label="남긴 사람들" tall close={() => setPanel(null)}>
          <h2 className="sheet-title">남긴 사람들 <small>{number(total)}명</small></h2>
          <PeopleList items={items} mine={mineId} open={open} />
        </Sheet>}
      {visible && panel === "share" &&
        <ShareSheet text={shareText({ dawn, hung: mine.hung && !mine.deleted, total })} dawn={dawn}
          close={() => setPanel(null)} notify={setNotice} poster={poster} save={save} />}
      {visible && preview &&
        <Sheet label="이미지 저장" tall close={() => setPreview("")}>
          <h2 className="sheet-title">이미지를 길게 눌러 저장해 주세요</h2>
          {/* 길게 눌러 저장하는 원본 이미지라 next/image로 바꾸지 않습니다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="poster" src={preview} alt="지금 하늘을 담은 이미지" />
        </Sheet>}

      {(notice || (sky.offline && visible && configured && !fakeStore)) &&
        <div className="toast" role="status">{notice || "하늘에 다시 연결하고 있어요."}</div>}
      {(testing || fakeStore) && <div className="test-mark">{testing ? "테스트 시각" : "가상 별"}</div>}
    </main>
  );
}
