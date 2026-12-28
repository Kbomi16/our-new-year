import Sky from "./Sky";

/** 테스트 시각은 개발 환경과 Vercel Preview에서만 받습니다. */
function testAllowed() {
  const deployed = process.env.VERCEL_ENV;
  return deployed ? deployed !== "production" : process.env.NODE_ENV !== "production";
}

function configured() {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() && key);
}

export default function Page() {
  return <Sky allowTest={testAllowed()} allowFake={process.env.NODE_ENV === "development"} configured={configured()} />;
}
