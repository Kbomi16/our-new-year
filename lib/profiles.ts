export const profiles = [
  { id: "star", label: "별" },
  { id: "moon", label: "달" },
  { id: "comet", label: "별똥별" },
  { id: "rabbit", label: "달토끼" },
  { id: "cat", label: "고양이" },
  { id: "fox", label: "여우" },
  { id: "cloud", label: "구름" },
  { id: "heart", label: "하트" },
] as const;

export type Profile = (typeof profiles)[number]["id"];
export const defaultProfile: Profile = "star";

export function parseProfile(value: unknown): Profile | null {
  return profiles.some(item => item.id === value) ? value as Profile : null;
}

export function profileSrc(id: Profile) {
  return `/profiles/${id}.png`;
}

export function profileLabel(id: Profile) {
  return profiles.find(item => item.id === id)?.label ?? "별";
}
