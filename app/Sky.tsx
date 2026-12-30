"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Share2, Tag, Users } from "lucide-react";
import { emptyDraft, parseDraft, type Draft, type Wish } from "../lib/wishes";
import type { MineState } from "../lib/mine";
import { keywordFor } from "../lib/keywords";
import { download, makeMyWishPoster, makePoster, posterSize } from "../lib/poster";
import { recentOther } from "../lib/engage";
import { isInAppBrowser, shareUrl } from "../lib/share";
import { replayScenes } from "../lib/replay";
import { showStep } from "../lib/show";
import { site } from "../lib/site";
import { addWish, loadMine, SkyError, source, updateWish, watchSky } from "../lib/sky";
import { usePresence } from "./usePresence";
import { emptySky, SkyStore } from "../lib/store";
import { visitorId } from "../lib/visitor";
import Button from "./Button";
import InstallApp from "./InstallApp";
import Countdown from "./Countdown";
import NicknameLayer from "./NicknameLayer";
import PeopleList from "./PeopleList";
import RecentStar from "./RecentStar";
import SuccessSheet from "./SuccessSheet";
import ShareSheet from "./ShareSheet";
import Sheet from "./Sheet";
import Toast from "./Toast";
import type { SkyHandle } from "./sky/SkyCanvas";
import { useShow } from "./useShow";
import WishSheet from "./WishSheet";
import WriteForm from "./WriteForm";

const SkyView = dynamic(() => import("./sky/SkyView"), { ssr: false });

type Layer =
  | { kind: "people" }
  | { kind: "wish"; id: number }
  | { kind: "write" }
  | { kind: "share" }
  | { kind: "success" }
  | { kind: "preview"; src: string };

const nobody: MineState = { hung: false, deleted: false, editable: false, wish: null };
const nameListeners = new Set<() => void>();

function subscribeNames(notify: () => void) {
  nameListeners.add(notify);
  return () => { nameListeners.delete(notify); };
}
function namesSnapshot() {
  return localStorage.getItem("wish-sky-nicknames") === "1";
}
function toggleNames() {
  localStorage.setItem("wish-sky-nicknames", namesSnapshot() ? "0" : "1");
  for (const listener of nameListeners) listener();
}

function number(value: number) {
  return value.toLocaleString("ko-KR");
}

export default function Sky({ allowTest, allowFake, configured, scenes = true }: { allowTest: boolean; allowFake: boolean; configured: boolean; scenes?: boolean }) {
  const [store] = useState(() => new SkyStore(source));
  const [fakeStore, setFakeStore] = useState<SkyStore | null>(null);
  const current = fakeStore ?? store;
  const sky = useSyncExternalStore(current.subscribe, current.get, () => emptySky);

  const [stack, setStack] = useState<Layer[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [mine, setMine] = useState<MineState>(nobody);
  const [mineReady, setMineReady] = useState(!configured);
  const [focusKeyword, setFocusKeyword] = useState(false);
  const [notice, setNotice] = useState("");
  const [noticeKey, setNoticeKey] = useState(0);
  const [sceneReady, setSceneReady] = useState(false);
  const [flat, setFlat] = useState(false);
  const [quality, setQuality] = useState<number>();
  const view = useRef<SkyHandle>(null);
  const bubble = useRef<HTMLDivElement>(null);
  const riseTimer = useRef(0);
  const riseGate = useRef({ open: false, showing: false });
  const lastOpened = useRef<number | null>(null);
  const pendingKeyword = useRef(false);
  const spotTimer = useRef(0);
  const lastSpot = useRef(0);
  const knownIds = useRef<Set<number> | null>(null);
  const [peopleScroll, setPeopleScroll] = useState(0);
  const homeFocus = useRef<HTMLElement | null>(null);
  const [wishPoster, setWishPoster] = useState<Promise<File> | null>(null);
  const [recentDismissed, setRecentDismissed] = useState<number | null>(null);
  const namesOn = useSyncExternalStore(subscribeNames, namesSnapshot, () => false);
  const projectStar = useCallback((id: number) => view.current?.project(id) ?? null, []);
  const sunScreen = useCallback(() => view.current?.sun() ?? null, []);

  const { phase, count, showAt, testing, left, at, skip, replay, replayOpen, look } = useShow(allowTest, sceneReady || flat);
  const showing = phase === "show";
  const dawn = replay ? replay === "day" : phase === "after";
  const unlocked = phase === "after" || replay !== null;
  const seenPhase = useRef(phase);
  const mineId = mine.wish?.id;
  const { items, total, ready } = sky;
  const watchers = usePresence(configured && !fakeStore);
  const top = stack.at(-1);
  const opened = top?.kind === "wish" ? top.id : null;
  const writing = top?.kind === "write" && !showing;
  const step = writing ? "write" : "home";
  const preview = top?.kind === "preview" ? top.src : "";

  function tell(message: string) {
    setNotice(message);
    setNoticeKey(value => value + 1);
  }

  function rememberFocus() {
    if (!stack.length && document.activeElement instanceof HTMLElement) homeFocus.current = document.activeElement;
  }

  function closeAll() {
    setError("");
    if (editing) {
      setEditing(false);
      setDraft(emptyDraft);
    }
    setFocusKeyword(false);
    setStack([]);
  }

  function back() {
    setError("");
    if (top?.kind === "write" && editing) {
      setEditing(false);
      setDraft(emptyDraft);
    }
    setStack(current => current.slice(0, -1));
  }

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
    const wanted = allowTest ? new URLSearchParams(location.search).get("quality") : null;
    if (wanted && /^[012]$/.test(wanted)) setQuality(Number(wanted));
    setSceneReady(true);
  }, [allowTest]);
  const sceneFailed = useCallback(() => setFlat(true), []);

  useEffect(() => {
    let frame = 0;
    const place = () => {
      const element = bubble.current;
      if (element) {
        const point = mineId !== undefined && !showing ? view.current?.project(mineId) : null;
        element.style.visibility = point ? "visible" : "hidden";
        if (point) element.style.transform = `translate(${point.x}px, ${point.y}px)`;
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
  }, [notice, noticeKey]);

  useEffect(() => {
    riseGate.current = { open: stack.length > 0, showing };
  }, [stack.length, showing]);

  useEffect(() => () => { window.clearTimeout(riseTimer.current); }, []);

  useEffect(() => {
    if (stack.length) return;
    homeFocus.current?.focus();
  }, [stack.length]);

  useEffect(() => {
    if (opened === null || fakeStore || !configured) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) void current.refresh([opened]);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [opened, fakeStore, configured, current]);

  const wish = opened === null ? undefined : items.find(item => item.id === opened)
    ?? (mine.wish?.id === opened ? mine.wish : undefined);
  if (opened !== null && ready && !items.some(item => item.id === opened)) setStack([]);
  if (showing && stack.length) setStack([]);
  const writingNow = top?.kind === "write" && !showing;

  const sheetOpen = stack.length > 0;
  const dim = showing ? 1 : sheetOpen ? 0.7 : 1;
  const frame = useCallback(() => ({ ...at(), dim }), [at, dim]);

  const open = useCallback((id: number) => {
    lastOpened.current = id;
    setFocusKeyword(false);
    if (!stack.length && document.activeElement instanceof HTMLElement) homeFocus.current = document.activeElement;
    const body = document.querySelector(".sheet.list .sheet-body");
    if (body instanceof HTMLElement) setPeopleScroll(body.scrollTop);
    setStack(current => current.at(-1)?.kind === "people" ? [...current, { kind: "wish", id }] : [{ kind: "wish", id }]);
  }, [stack.length]);

  function begin() {
    rememberFocus();
    setError("");
    if (editing) setDraft(emptyDraft);
    setEditing(false);
    setStack(current => current.at(-1)?.kind === "wish" ? [...current, { kind: "write" }] : [{ kind: "write" }]);
  }
  function edit(item: Wish) {
    setError("");
    setEditing(true);
    setDraft({ nickname: item.nickname, memo: item.memo, profile: item.profile });
    setStack(current => [...current, { kind: "write" }]);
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
      if (revising) tell("소원을 수정했어요.");
      else {
        setWishPoster(makeMyWishPoster({
          memo: saved.memo,
          dawn: unlocked,
          keyword: unlocked ? keywordFor(saved.id).word : undefined,
          host: new URL(shareUrl()).host,
        }));
      }
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      const finish = () => {
        if (revising) setStack(current => {
          const withoutWrite = current.filter(layer => layer.kind !== "write");
          return withoutWrite.some(layer => layer.kind === "wish") ? withoutWrite : [{ kind: "wish", id: saved.id }];
        });
        else setStack([{ kind: "success" }]);
      };
      setStack(current => current.filter(layer => layer.kind !== "write"));
      if (revising || flat || calm || !view.current) {
        finish();
      } else {
        view.current.rise(saved.id);
        view.current.face(saved.id);
        window.clearTimeout(riseTimer.current);
        riseTimer.current = window.setTimeout(() => {
          const gate = riseGate.current;
          if (!gate.open && !gate.showing) finish();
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
      tell(ready ? "내 별을 찾지 못했어요. 잠시 후 다시 시도해 주세요." : "하늘을 불러오고 있어요.");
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
        tell("이미지를 저장했어요.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setStack(current => [...current, { kind: "preview", src: String(reader.result) }]);
      };
      reader.readAsDataURL(file);
    } catch {
      tell("이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요.");
    }
  }, [poster]);

  const counting = count !== null;
  const visible = !showing && !counting;
  const stepName = showAt === null ? null : showStep(showAt);
  const recent = recentOther(items, mineId);
  const share = {
    dawn: unlocked,
    total,
    wishId: mine.editable ? mine.wish?.id : undefined,
    memo: mine.editable ? mine.wish?.memo : undefined,
    editable: mine.editable,
  };
  const canBack = stack.length > 1;
  const valid = parseDraft(draft);

  useEffect(() => {
    if (!ready || !sceneReady || !visible || sheetOpen || step !== "home" || !recent || flat) return;
    if (knownIds.current === null) {
      knownIds.current = new Set(items.map(item => item.id));
      view.current?.spotlight(recent.id, false);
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
    if (previous === "show" && phase === "after" && !replay && scenes) pendingKeyword.current = true;
    if (!pendingKeyword.current || step === "write" || !mineReady || !ready) return;
    pendingKeyword.current = false;
    const target = mineId !== undefined && items.some(item => item.id === mineId) ? mineId
      : lastOpened.current !== null && items.some(item => item.id === lastOpened.current) ? lastOpened.current
        : [...items].sort((a, b) => b.sparkleCount - a.sparkleCount || b.id - a.id)[0]?.id;
    if (target === undefined) return;
    lastOpened.current = target;
    setFocusKeyword(true);
    setStack([{ kind: "wish", id: target }]);
  }, [phase, replay, scenes, mineReady, ready, step, mineId, items]);

  const toast = notice || (sky.offline && visible && configured && !fakeStore ? "하늘에 다시 연결하고 있어요." : "");
  const recentVisible = Boolean(recent && recentDismissed !== recent.id && visible && !sheetOpen && step === "home");
  const recentId = recent?.id;
  const hideRecent = useCallback(() => {
    if (recentId !== undefined) setRecentDismissed(recentId);
  }, [recentId]);

  return (
    <main className={`app ${dawn ? "dawn" : ""} ${flat ? "flat" : ""}`} data-phase={phase} data-step={step}>
      <SkyView items={items} ready={ready} focus={wish?.id ?? null}
        locked={showing || sheetOpen} frame={frame}
        onOpen={open} onReady={sceneLoaded} onFail={sceneFailed} quality={quality} handle={view} />

      {mineId !== undefined && !flat &&
        <div ref={bubble} className="my-star" aria-hidden="true"><span>내 별</span></div>}
      {visible && !sheetOpen && namesOn && !flat &&
        <NicknameLayer items={items} project={projectStar} sun={sunScreen} mobile={typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches} />}

      {visible && !sheetOpen &&
        <header className="top">
          <p className="brand">{site.name}</p>
          <div className="top-actions">
            <Button variant="text" onClick={() => { rememberFocus(); setStack([{ kind: "people" }]); }}><Users />남긴 사람들</Button>
            <Button variant="text" className="name-toggle" aria-pressed={namesOn}
              aria-label={namesOn ? "닉네임 끄기" : "닉네임 켜기"} onClick={toggleNames}><Tag />닉네임</Button>
            <Button variant="icon" aria-label="공유하기" onClick={() => { rememberFocus(); setStack([{ kind: "share" }]); }}><Share2 /></Button>
          </div>
        </header>}

      {recentVisible && recent &&
        <RecentStar id={recent.id} nickname={recent.nickname} createdAt={recent.createdAt} open={open} hide={hideRecent} />}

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
              </p>
              {watchers !== null && watchers > 1 && <p className="watchers">지금 <b>{number(watchers)}</b>명이 같은 하늘을 보고 있어요</p>}
            </div>
            : replay === "night"
            ? <div className="headline">
              <p>새해 전 밤</p>
              <h1>밤하늘을 다시 보고 있어요</h1>
              <p className="sub">별을 누르면 새해 키워드를 볼 수 있어요</p>
            </div>
            : <div className="headline">
              <Countdown left={left} home />
              <h1>12월 31일 밤 11시 50분, 새해를 같이 맞아요</h1>
              {watchers !== null && watchers > 1
                ? <p className="watchers">지금 <b>{number(watchers)}</b>명이 같은 하늘을 보고 있어요</p>
                : <p className="watchers watchers-slot" aria-hidden="true">&nbsp;</p>}
            </div>}
          {!configured && !fakeStore && <p className="setup" role="status">하늘 연결 설정이 필요해요. 환경 변수를 채우면 별을 남길 수 있어요.</p>}
          {mine.deleted
            ? <p className="hidden-note" role="status">숨겨진 소원은 수정하거나 다시 남길 수 없어요. 하늘은 계속 둘러볼 수 있어요.</p>
            : unlocked
              ? <>
                <Button variant="primary" onClick={mine.hung ? () => { setFocusKeyword(true); findMine(); } : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</Button>
                <div className="pair">
                  <Button variant="ghost" onClick={() => { void save(); }}>이미지 저장</Button>
                  <Button variant="ghost" onClick={() => { rememberFocus(); setStack([{ kind: "share" }]); }}>공유하기</Button>
                </div>
              </>
              : <Button variant="primary" onClick={mine.hung ? findMine : begin}>{mine.hung ? "내 별 보러 가기" : "소원 남기기"}</Button>}
        </div>}

      {visible && !sheetOpen &&
        <footer className="site-foot">
          <a href="https://linktr.ee/kbomi16" target="_blank" rel="noopener noreferrer">linktr.ee/kbomi16</a>
          <InstallApp />
        </footer>}

      {visible && flat && step === "home" &&
        <section className="flat-list" aria-label="소원 목록">
          <p>이 브라우저에서는 3D 하늘을 볼 수 없어서 소원 목록을 보여 드려요.</p>
          <PeopleList items={items} mine={mineId} open={open} />
        </section>}

      {visible && writingNow &&
        <Sheet title={editing ? "소원을 고쳐볼까요?" : "소원을 남겨볼까요?"} close={closeAll} onBack={canBack ? back : undefined}
          footer={
            <div className="sheet-actions">
              <Button variant="primary" type="submit" form="write-form" disabled={!valid || saving} aria-busy={saving}>
                {saving && <i className="spinner" aria-hidden="true" />}
                {saving ? (editing ? "수정 중..." : "남기는 중...") : editing ? "수정하기" : "남기기"}
              </Button>
            </div>
          }>
          <WriteForm draft={draft} editing={editing} saving={saving} error={error}
            change={setDraft} submit={submit} />
        </Sheet>}

      {showing && <>
        <p className="sr-only" role="status">2027년 새해가 밝았어요</p>
        <button className="skip" type="button" onClick={skip}>건너뛰기</button>
      </>}

      {visible && wish &&
        <WishSheet key={wish.id} item={wish} close={closeAll} onBack={canBack ? back : undefined}
          mine={wish.id === mineId} editable={mine.editable} hung={mine.hung} dawn={unlocked} waiting={phase === "before" && !replay}
          sparkle={configured && !fakeStore} focusKeyword={focusKeyword}
          onCount={next => current.setSparkles(wish.id, next)} onFlash={id => view.current?.flash(id)}
          notify={tell} save={save}
          project={id => view.current?.project(id) ?? null} canvas={() => view.current?.canvas() ?? null}
          shareMine={wish.id === mineId && mine.editable ? () => { setWishPoster(null); setStack(current => [...current, { kind: "success" }]); } : undefined}
          edit={wish.id === mineId && mine.editable ? () => edit(wish) : undefined}
          join={!mine.hung && !mine.deleted ? begin : undefined} />}
      {visible && top?.kind === "people" &&
        <Sheet title={<>남긴 사람들 <small>{number(total)}명</small></>} list close={closeAll} onBack={canBack ? back : undefined}>
          <PeopleList items={items} mine={mineId} open={open} scroll={peopleScroll} />
        </Sheet>}
      {visible && top?.kind === "share" &&
        <ShareSheet share={share} close={closeAll} onBack={canBack ? back : undefined}
          notify={tell} poster={poster} save={save} />}
      {visible && top?.kind === "success" && mine.wish && mine.editable &&
        <SuccessSheet wish={mine.wish} dawn={unlocked} total={total} prepare={wishPoster}
          close={closeAll} onBack={canBack ? back : undefined} save={save} />}
      {visible && preview &&
        <Sheet title="이미지를 길게 눌러 저장해 주세요" preview close={closeAll} onBack={canBack ? back : undefined}>
          {/* 길게 눌러 저장하는 원본 이미지라 next/image로 바꾸지 않습니다. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="poster" src={preview} alt="지금 하늘을 담은 이미지" />
        </Sheet>}

      <Toast key={noticeKey} message={toast} raise={stack.length} />
      {scenes && replayOpen && !sheetOpen && (replay !== null || phase === "after") &&
        <nav className={`scene-dock ${dawn ? "day" : ""}`} aria-label="장면 다시 보기">
          {replayScenes.map(scene => (
            <button key={scene.id} type="button" className={`scene-${scene.id}`}
              aria-pressed={replay ? replay === scene.id : scene.id === "day"}
              onClick={() => look(scene.id)}>
              {scene.label}
            </button>
          ))}
        </nav>}

      {(testing || fakeStore) && <div className="test-mark">{testing ? "테스트 시각" : "가상 별"}</div>}
    </main>
  );
}
