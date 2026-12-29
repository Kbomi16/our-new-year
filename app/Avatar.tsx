import { parseProfile, profileLabel, profileSrc, defaultProfile, type Profile } from "../lib/profiles";

export default function Avatar({ profile, nickname }: { profile?: string | null; nickname?: string }) {
  const id: Profile = parseProfile(profile) ?? defaultProfile;
  return (
    <span className="avatar" aria-hidden="true" title={nickname ? `${nickname} 님의 ${profileLabel(id)}` : profileLabel(id)}>
      {/* 미리 정한 3D 프로필 아이콘입니다. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={profileSrc(id)} alt="" />
    </span>
  );
}
