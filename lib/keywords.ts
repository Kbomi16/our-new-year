export type Keyword = { word: string; line: string };

/** 목록 순서를 바꾸면 같은 별의 키워드가 달라집니다. DB에는 저장하지 않습니다. */
export const keywords: Keyword[] = [
  { word: "용기", line: "올해는 망설였던 일을 시작해 보세요." },
  { word: "휴식", line: "바쁜 날 사이에 숨을 고를 틈을 남겨 두세요." },
  { word: "도전", line: "아직 해 보지 않은 일에 한 걸음 다가가 보세요." },
  { word: "건강", line: "몸과 마음이 편안한 하루를 자주 만들어 보세요." },
  { word: "사랑", line: "가까운 사람에게 마음을 먼저 건네 보세요." },
  { word: "성장", line: "어제의 나보다 조금 더 나아진 하루를 쌓아 보세요." },
  { word: "여행", line: "익숙한 길에서 한 걸음만 벗어나 보세요." },
  { word: "웃음", line: "작은 일에도 웃을 이유를 찾아보세요." },
  { word: "여유", line: "서두르지 않아도 되는 시간을 스스로에게 주세요." },
  { word: "행운", line: "좋은 일이 올 자리를 미리 비워 두세요." },
  { word: "우정", line: "오래 미뤄 둔 안부를 먼저 건네 보세요." },
  { word: "시작", line: "완벽한 때보다 지금 시작할 수 있는 일을 고르세요." },
  { word: "균형", line: "일과 쉼이 서로를 밀어내지 않게 살펴보세요." },
  { word: "감사", line: "오늘 고마웠던 일을 하나 적어 보세요." },
  { word: "자유", line: "남의 속도보다 내 속도로 걸어 보세요." },
  { word: "배움", line: "궁금했던 것을 올해는 끝까지 따라가 보세요." },
  { word: "희망", line: "아직 오지 않은 날을 너무 작게 보지 마세요." },
  { word: "성취", line: "끝낸 일을 스스로 한 번 인정해 주세요." },
  { word: "평온", line: "마음이 시끄러운 날에는 잠시 하늘을 올려다보세요." },
  { word: "설렘", line: "기대되는 일을 달력에 먼저 적어 두세요." },
];

/** 32비트 FNV-1a로 wish id를 섞은 뒤 목록에서 고릅니다. */
export function keywordFor(id: number): Keyword {
  let hash = 0x811c9dc5;
  const text = String(id);
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return keywords[(hash >>> 0) % keywords.length];
}
