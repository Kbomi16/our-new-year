import test from "node:test";
import assert from "node:assert/strict";
import { defaultShareText, shareTemplates } from "../lib/share.ts";
import { recentLabel, recentOther, sparkleScale } from "../lib/engage.ts";

const mine = { wishId: 4, memo: "올해는\n건강하게", editable: true, keyword: "용기" };

test("공유 문구는 시점과 권한에 맞는 템플릿만 고른다", () => {
  const before = shareTemplates({ dawn: false, total: 12, ...mine });
  assert.deepEqual(before.map(item => item.label), ["내 소원", "별 개수", "0시에 같이 보기"]);
  assert.equal(before[0].text, "2027년, 나는 이렇게 빌었어. “올해는 건강하게” 0시에 같이 하늘 보자.");
  assert.equal(before[1].text, "우리 하늘에 별 12개가 떴어. 너도 하나 남겨 줘. 0시에 같이 보자.");
  assert.equal(before[2].text, "31일 밤 11시 50분부터 여기 있을게. 0시에 같이 하늘 보자.");

  const after = shareTemplates({ dawn: true, total: 12, ...mine });
  assert.deepEqual(after.map(item => item.label), ["내 소원", "별 개수", "내 키워드", "새해 인사"]);
  assert.equal(after[0].text, "새해 복 많이 받아. 2027년, 난 이렇게 빌었어. “올해는 건강하게”");
  assert.equal(after[2].text, "새해 첫 해가 떴어. 내 별에서 2027년 키워드 “용기” 나왔어. 네 별의 키워드도 확인해 봐.");
  assert.equal(after[3].text, "새해 첫 해가 떴어. 네 별의 키워드를 확인해 봐.");

  const guest = shareTemplates({ dawn: false, total: 0, editable: false });
  assert.deepEqual(guest.map(item => item.label), ["0시에 같이 보기"]);
  assert.equal(defaultShareText({ dawn: false, total: 12, ...mine }), before[4 % before.length].text);
  assert.equal(defaultShareText({ dawn: true, total: 3, editable: false }), shareTemplates({ dawn: true, total: 3, editable: false })[0].text);
});

test("최근 별은 내 별을 빼고 닉네임만 문구에 넣는다", () => {
  const items = [
    { id: 3, nickname: "하늘", createdAt: 1_000 },
    { id: 2, nickname: "바다", createdAt: 500 },
  ];
  assert.equal(recentOther(items, 3)?.nickname, "바다");
  assert.equal(recentOther(items, 9)?.nickname, "하늘");
  assert.equal(recentOther([{ id: 1, nickname: "나", createdAt: 1 }], 1), null);
  assert.equal(recentLabel("하늘", 1_000, 1_000 + 9 * 60_000), "방금 하늘 님이 별을 띄웠어요");
  assert.equal(recentLabel("하늘", 1_000, 1_000 + 11 * 60_000), "가장 최근에는 하늘 님이 별을 띄웠어요");
});

test("반짝 하나부터 별 크기가 눈에 띄게 커지고 상한을 넘지 않는다", () => {
  assert.equal(sparkleScale(0), 1);
  assert.ok(sparkleScale(1) >= 1.15);
  assert.ok(sparkleScale(1) > sparkleScale(0));
  assert.ok(sparkleScale(20) <= 1.8);
  assert.equal(sparkleScale(40), sparkleScale(20));
});
