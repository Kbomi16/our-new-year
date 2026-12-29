"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Share2, Users } from "lucide-react";
import { untilText } from "../lib/format";
import { emptyDraft, type Draft, type Wish } from "../lib/wishes";
import type { MineState } from "../lib/mine";
import { keywordFor } from "../lib/keywords";
import { download, makeMyWishPoster, makePoster, posterSize } from "../lib/poster";
import { recentOther } from "../lib/engage";
import { isInAppBrowser, shareUrl } from "../lib/share";
import { showStep } from "../lib/show";
import { site } from "../lib/site";
import { addWish, loadMine, SkyError, source, updateWish, watchSky } from "../lib/sky";
import { usePresence } from "./usePresence";
import { emptySky, SkyStore } from "../lib/store";
import { visitorId } from "../lib/visitor";
import Countdown from "./Countdown";
import PeopleList from "./PeopleList";
import RecentStar from "./RecentStar";
import SuccessSheet from "./SuccessSheet";
import ShareSheet from "./ShareSheet";
import Sheet from "./Sheet";
import type { SkyHandle } from "./sky/SkyCanvas";
import { useShow } from "./useShow";
import WishSheet from "./WishSheet";
import WriteForm from "./WriteForm";

const SkyView = dynamic(() => import("./sky/SkyView"), { ssr: false });

type Step = "home" | "write";
type Panel = "people" | "share" | "success" | null;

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
  const [mineReady, setMineReady] = useState(!configured);
  const [focusKeyword, setFocusKeyword] = useState(false);
  const [notice, setNotice] = useState("");
  const [preview, setPreview] = useState("");
  const [sceneReady, setSceneReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [quality, setQuality] = useState<number>();
  const view = useRef<SkyHandle>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const riseTimer = useRef(0);
  const riseGate = useRef({ panel: null as Panel, step: "home" as Step, showing: false });
  const lastOpened = useRef<number | null>(null);
  const pendingKeyword = useRef(false);
  const spotTimer = useRef(0);
  const lastSpot = useRef(0);
  const knownIds = useRef<Set<number> | null>(null);
  const [wishPoster, setWishPoster] = useState<Promise<File> | null>(null);

  const { phase, count, showAt, testing, left, at, skip } = useShow(allowTest, sceneReady || flat);
  const showing = phase === "show";
  const dawn = phase === "after";
  const seenPhase = useRef(phase);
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
        setMineReady(true);
        void next.full();
      });
    } else if (configured) {
      stop = watchSky(store);
      loadMine(visitorId()).then(state => {
        if (!active) return;
        setMine(state);
        setMineReady(true);
      }).catch(() => { if (active) setMineReady(true); });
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
    lastOpened.current = id;
    setFocusKeyword(false);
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
      if (revising) setNotice("소원을 수정했어요.");
      else {
        setWishPoster(makeMyWishPoster({
          memo: saved.memo,
          dawn,
          keyword: dawn ? keywordFor(saved.id).word : undefined,
          host: new URL(shareUrl()).host,
        }));
      }
      setStep("home");
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const finish = () => {
        if (revising) setOpened(saved.id);
        else setPanel("success");
      };
      if (revising || flat || calm || !view.current) {
        finish();
      } else {
        view.current.rise(saved.id);
        view.current.face(saved.id);
        window.clearTimeout(riseTimer.current);
        riseTimer.current = window.setTimeout(() => {
          const gate = riseGate.current;
          if (gate.panel === null && gate.step === "home" && !gate.showing) finish();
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
  const recent = recentOther(items, mineId);
  const soon = Boolean(left && left.days === 0 && left.hours === 0 && left.minutes * 60 + left.seconds <= 10 * 60);
  const share = {
    dawn,
    total,
    wishId: mine.editable ? mine.wish?.id : undefined,
    memo: mine.editable ? mine.wish?.memo : undefined,
    editable: mine.editable,
  };

  useEffect(() => {
    if (!ready || !sceneReady || !visible || sheetOpen || step !== "home" || !recent || flat) return;
    if (knownIds.current === null) {
      knownIds.current = new Set(items.map(item => item.id));
      view.current?.spotlight(recent.id, !view.current.moved());
      window.clearTimeout(spotTimer.current);
      spotTimer.current = window.setTimeout(() => view.current?.spotlight(null, false), 3000);
      return;
    }
    const fresh = items.find(item => !knownIds.current!.has(item.id) && item.id !== mineId);
    for (const item of items) knownIds.current.add(item.id);
    if (!fresh || Date.now() - lastSpot.current < 5000) return;
    if (!view.current?.project(fresh.id)) return;
    lastSpot.current = Date.now();
    view.current.spotlight(fresh.id, false);
    window.clearTimeout(spotTimer.current);
    spotTimer.current = window.setTimeout(() => view.current?.spotlight(null, false), 1800);
  }, [ready, sceneReady, visible, sheetOpen, step, recent, flat, items, mineId]);

  useEffect(() => () => { window.clearTimeout(spotTimer.current); }, []);

  useEffect(() => {
    const previous = seenPhase.current;
    seenPhase.current = phase;
    if (previous === "show" && phase === "after") pendingKeyword.current = true;
    if (!pendingKeyword.current || step === "write" || !mineReady || !ready) return;
    pendingKeyword.current = false;
    const target = mineId !== undefined && items.some(item => item.id === mineId) ? mineId
      : lastOpened.current !== null && items.some(item => item.id === lastOpened.current) ? lastOpened.current
        : [...items].sort((a, b) => b.sparkleCount - a.sparkleCount || b.id - a.id)[0]?.id;
    if (target === undefined) return;
    lastOpened.current = target;
    setFocusKeyword(true);
    setPanel(null);
    setOpened(target);
  }, [phase, mineReady, ready, step, mineId, items]);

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

      {visible && !sheetOpen && step === "home" && recent &&
        <RecentStar id={recent.id} nickname={recent.nickname} createdAt={recent.createdAt} open={open} />}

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
              <h1>{mine.hung ? "새해 첫 해가 떴어요" : "새해 복 많이 받으세요"}</h1>
              <p className="sub">{mine.hung ? "내 별에 2027년 키워드가 열렸어요" : "별을 누르면 새해 키워드를 볼 수 있어요"}</p>
              <p className="count-row">
                <span>함께 띄운 별 <b>{number(total)}</b>개</span>
                {!mine.hung && !mine.deleted && <button className="join" type="button" onClick={begin}>나도 하나 띄우기</button>}
              </p>
              {watchers !== null && watchers > 1 && <p className="watchers">지금 <b>{number(watchers)}</b>명이 같은 하늘을 보고 있어요</p>}
            </div>
            : <div className="headline">
              <p>2027년 1월 1일 0시</p>
              <h1>{soon ? "곧 새해예요. 여기서 같이 세어요" : "12월 31일 밤 11시 50분, 같이 세어요"}</h1>
              {left && <p className="sub">{untilText(left)}</p>}
              <Countdown left={left} />
              <p className="count-row">
                <span>지금까지 별 <b>{total || ready ? number(total) : "…"}</b>개</span>
                {!mine.hung && !mine.deleted && <button className="join" type="button" onClick={begin}>나도 하나 띄우기</button>}
              </p>
              {watchers !== null && watchers > 1 && <p className="watchers">지금 <b>{number(watchers)}</b>명이 같은 하늘을 보고 있어요</p>}
            </div>}
          {!configured && !fakeStore && <p className="setup" role="status">하늘 연결 설정이 필요해요. 환경 변수를 채우면 별을 남길 수 있어요.</p>}
          {mine.deleted
            ? <p className="hidden-note" role="status">숨겨진 소원은 수정하거나 다시 남길 수 없어요. 하늘은 계속 둘러볼 수 있어요.</p>
            : dawn
              ? <>
                <button className="primary" type="button" onClick={mine.hung ? () => { setFocusKeyword(true); findMine(); } : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</button>
                <div className="pair">
                  <button className="secondary" type="button" onClick={() => { void save(); }}>이미지 저장</button>
                  <button className="secondary" type="button" onClick={() => setPanel("share")}>공유하기</button>
                </div>
              </>
              : <button className="primary" type="button" onClick={mine.hung ? findMine : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</button>}
          {!dawn && !recent && <p className="hint">하늘을 밀어서 둘러보세요</p>}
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
        <WishSheet key={wish.id} item={wish} action={wishAction} close={() => { setOpened(null); setFocusKeyword(false); }}
          mine={wish.id === mineId} dawn={dawn} waiting={phase === "before"} sparkle={configured && !fakeStore}
          focusKeyword={focusKeyword} onCount={next => current.setSparkles(wish.id, next)}
          onSent={id => view.current?.flash(id)} notify={setNotice} save={save}
          shareMine={wish.id === mineId && mine.editable ? () => { setWishPoster(null); setOpened(null); setPanel("success"); } : undefined} />}
      {visible && panel === "people" &&
        <Sheet label="남긴 사람들" tall close={() => setPanel(null)}>
          <h2 className="sheet-title">남긴 사람들 <small>{number(total)}명</small></h2>
          <PeopleList items={items} mine={mineId} open={open} />
        </Sheet>}
      {visible && panel === "share" &&
        <ShareSheet share={share} dawn={dawn}
          close={() => setPanel(null)} notify={setNotice} poster={poster} save={save} />}
      {visible && panel === "success" && mine.wish && mine.editable &&
        <SuccessSheet wish={mine.wish} dawn={dawn} total={total} prepare={wishPoster}
          close={() => setPanel(null)} save={save} />}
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
