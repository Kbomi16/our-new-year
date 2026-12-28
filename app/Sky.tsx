"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Download, Share, Users } from "lucide-react";
import { emptyDraft, type Draft, type Lantern } from "../lib/lanterns";
import type { MineState } from "../lib/mine";
import { download, makePoster, posterSize } from "../lib/poster";
import { isInAppBrowser, shareText, shareUrl } from "../lib/share";
import { addLantern, loadMine, SkyError, source, updateLantern, watchSky } from "../lib/sky";
import { emptySky, SkyStore } from "../lib/store";
import { visitorId } from "../lib/visitor";
import Countdown from "./Countdown";
import LanternIcon from "./LanternIcon";
import PeopleList from "./PeopleList";
import ShareSheet from "./ShareSheet";
import Sheet from "./Sheet";
import type { SkyHandle } from "./sky/SkyCanvas";
import { useShow } from "./useShow";
import WishSheet from "./WishSheet";
import WriteForm from "./WriteForm";

const SkyView = dynamic(() => import("./sky/SkyView"), { ssr: false });

type Step = "home" | "write" | "success";
type Panel = "people" | "share" | null;

const nobody: MineState = { hung: false, deleted: false, editable: false, lantern: null };

function number(value: number) {
  return value.toLocaleString("ko-KR");
}

export default function Sky({ allowTest, allowFake }: { allowTest: boolean; allowFake: boolean }) {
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

  const { phase, count, testing, left, at, skip } = useShow(allowTest, sceneReady || flat);
  const showing = phase === "show";
  const dawn = phase === "after";
  const mineId = mine.lantern?.id;
  const { items, total, ready } = sky;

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
    } else {
      stop = watchSky(store);
      loadMine(visitorId()).then(state => { if (active) setMine(state); }).catch(() => {});
    }
    return () => {
      active = false;
      stop();
    };
  }, [store, allowFake]);

  const sceneLoaded = useCallback(() => {
    // 자동화 테스트에서 느린 렌더러로도 원래 품질을 확인할 때 씁니다.
    const wanted = allowTest ? new URLSearchParams(location.search).get("quality") : null;
    if (wanted && /^[012]$/.test(wanted)) setQuality(Number(wanted));
    setSceneReady(true);
  }, [allowTest]);
  const sceneFailed = useCallback(() => setFlat(true), []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3200);
    return () => clearTimeout(timer);
  }, [notice]);

  const wish = opened === null ? undefined : items.find(item => item.id === opened)
    ?? (mine.lantern?.id === opened ? mine.lantern : undefined);
  // 보고 있던 소원이 숨겨지면 시트도 닫습니다.
  if (opened !== null && ready && !items.some(item => item.id === opened)) setOpened(null);
  // 0시 연출이 시작되면 열려 있던 시트를 닫습니다. 작성 중이던 내용은 draft에 그대로 남습니다.
  if (showing && (opened !== null || panel !== null || preview)) {
    setOpened(null);
    setPanel(null);
    setPreview("");
  }

  const sheetOpen = Boolean(wish || panel || preview);
  const dim = showing ? 1 : step === "write" ? 0.62 : wish ? 0.74 : sheetOpen ? 0.8 : 1;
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
  function edit(item: Lantern) {
    setOpened(null);
    setError("");
    setEditing(true);
    setDraft({ color: item.color, nickname: item.nickname, memo: item.memo });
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
      if (fakeStore) throw new SkyError("가상 풍등을 보는 중에는 저장하지 않아요.", 0);
      const lantern = editing ? await updateLantern(data) : await addLantern(data, visitorId());
      store.put(lantern);
      setMine({ hung: true, deleted: false, editable: true, lantern });
      setDraft(emptyDraft);
      setEditing(false);
      if (editing) setNotice("풍등을 수정했어요.");
      setStep(editing ? "home" : "success");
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
      setNotice(ready ? "내 풍등을 찾지 못했어요. 잠시 후 다시 시도해 주세요." : "하늘을 불러오고 있어요.");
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

  const mainButton = mine.deleted
    ? <p className="hidden-note" role="status">숨겨진 풍등은 수정하거나 다시 띄울 수 없어요. 하늘은 계속 둘러볼 수 있어요.</p>
    : mine.hung
      ? <button className="primary" type="button" onClick={findMine}>내 풍등 찾기</button>
      : <button className="primary" type="button" onClick={begin}>풍등 날리기</button>;

  const wishAction = !wish ? null
    : wish.id === mineId && mine.editable ? { label: "내 풍등 수정", run: () => edit(wish) }
      : mine.hung ? { label: "닫기", run: () => setOpened(null) }
        : { label: "나도 풍등 날리기", run: begin };

  const visible = !showing;

  return (
    <main className={`app ${dawn ? "dawn" : ""} ${flat ? "flat" : ""}`} data-phase={phase} data-step={step}>
      <SkyView items={items} ready={ready} mine={mineId} focus={wish?.id ?? null}
        look={step === "success" ? mineId ?? null : null}
        locked={showing || sheetOpen || step === "write"} frame={frame}
        onOpen={open} onReady={sceneLoaded} onFail={sceneFailed} quality={quality} handle={view} />

      {visible && step !== "write" &&
        <header className="top">
          <p className="brand"><LanternIcon />해돋이 소원</p>
          <button className="round" type="button" aria-label="남긴 사람들" title="남긴 사람들" onClick={() => setPanel("people")}><Users /></button>
          <button className="round" type="button" aria-label="공유하기" onClick={() => setPanel("share")}><Share /></button>
        </header>}

      {visible && dawn && step === "home" &&
        <div className="greeting">
          <h1>새해 복 많이 받으세요</h1>
          <p>{total ? <>함께 띄운 풍등 <b>{number(total)}</b>개</> : "해돋이 하늘에 첫 풍등을 띄워 보세요"}</p>
        </div>}

      {visible && flat && step === "home" &&
        <section className="flat-list glass" aria-label="소원 목록">
          <p>이 브라우저에서는 3D 하늘을 볼 수 없어서 소원 목록을 보여 드려요.</p>
          <PeopleList items={items} mine={mineId} open={open} />
        </section>}

      {visible && step === "home" &&
        <div className="bottom">
          {!dawn && <p className="pill glass">
            <LanternIcon />
            {ready && !total ? <span>첫 번째 풍등을 날려 보세요</span>
              : <span>함께 띄운 풍등 <b>{total || ready ? number(total) : "…"}</b>개</span>}
            <i />0시가 되면 해가 떠요
          </p>}
          {!dawn && <Countdown left={left} />}
          {mainButton}
          {dawn && <div className="pair">
            <button className="secondary" type="button" onClick={() => { void save(); }}><Download />이미지 저장</button>
            <button className="secondary" type="button" onClick={() => setPanel("share")}><Share />새해 하늘 공유하기</button>
          </div>}
        </div>}

      {visible && step === "success" &&
        <div className="bottom">
          <div className="glass done" role="status">
            <h2>내 풍등이 하늘로 떠올랐어요</h2>
            <p>{dawn ? "해돋이 하늘에서 소원이 함께 빛나고 있어요." : "2027년 1월 1일 0시, 모든 풍등과 함께 해가 떠요."}</p>
          </div>
          <button className="primary" type="button" onClick={() => setPanel("share")}>공유하기</button>
          <button className="secondary" type="button" onClick={() => setStep("home")}>하늘 둘러보기</button>
        </div>}

      {visible && step === "write" &&
        <WriteForm draft={draft} editing={editing} saving={saving} error={error}
          change={setDraft} back={leave} submit={submit} />}

      {count !== null &&
        <div className={`big-count ${step === "write" || sheetOpen ? "small" : ""}`} aria-live="assertive">
          <span key={count}>{count}</span>
        </div>}

      {showing && <>
        <p className="sr-only" role="status">2027년 새해가 밝았어요</p>
        {flat && <p className="flat-year">2027</p>}
        <button className="skip" type="button" onClick={skip}>건너뛰기</button>
      </>}

      {visible && wish && wishAction && <WishSheet key={wish.id} item={wish} action={wishAction} close={() => setOpened(null)} />}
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

      {(notice || (sky.offline && visible)) &&
        <div className="toast" role="status">{notice || "하늘에 다시 연결하고 있어요."}</div>}
      {(testing || fakeStore) && <div className="test-mark">{testing ? "테스트 시각" : "가상 풍등"}</div>}
    </main>
  );
}
