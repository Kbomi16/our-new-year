import { Color, LinearSRGBColorSpace } from "three";

/** 셰이더가 sRGB 값을 그대로 출력하므로 색 공간 변환 없이 읽습니다. */
export function raw(hex: string) {
  return new Color().setStyle(hex, LinearSRGBColorSpace);
}

function vec3(hex: string) {
  const { r, g, b } = raw(hex);
  return `vec3(${r.toFixed(4)}, ${g.toFixed(4)}, ${b.toFixed(4)})`;
}

type Stop = [at: number, hex: string];

function ramp(name: string, stops: Stop[]) {
  const steps = stops.slice(1).map(([at, hex], i) =>
    `c = mix(c, ${vec3(hex)}, smoothstep(${stops[i][0].toFixed(4)}, ${at.toFixed(4)}, y));`);
  return `vec3 ${name}(float y) { vec3 c = ${vec3(stops[0][1])}; ${steps.join(" ")} return c; }`;
}

/** 시안의 하늘과 호수 색입니다. 높이는 시선 방향의 y 성분입니다. */
export const skyGlsl = `
${ramp("nightSky", [
  [0, "#dc84a8"], [0.066, "#cf74a3"], [0.142, "#a85ea2"], [0.218, "#8050a0"], [0.29, "#62409a"],
  [0.36, "#452b8a"], [0.43, "#37237c"], [0.53, "#271a69"], [1, "#171046"],
])}
${ramp("dawnSky", [
  [0, "#ffe6ad"], [0.066, "#ffd093"], [0.142, "#ffb590"], [0.218, "#f8a0a2"], [0.29, "#e596b6"],
  [0.36, "#cb93c8"], [0.43, "#b191d6"], [0.53, "#968fdc"], [1, "#6d78cc"],
])}
${ramp("nightLake", [
  [0, "#1d0818"], [0.018, "#4a1748"], [0.04, "#66194f"], [0.066, "#7b2157"], [0.1, "#86285a"],
  [0.17, "#8c315a"], [0.23, "#843157"], [0.34, "#6b2850"], [1, "#331233"],
])}
${ramp("dawnLake", [
  [0, "#a86a86"], [0.018, "#eba98c"], [0.066, "#f3b592"], [0.17, "#e5a0a4"], [0.34, "#b987b6"], [1, "#6f5a9c"],
])}
vec3 sunDirection(float dawn) { return normalize(vec3(0.0, mix(-0.12, 0.115, dawn), -1.0)); }
`;

export const noiseGlsl = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
`;

/** lanterns.ts의 sway()와 같은 식입니다. */
export const floatGlsl = `
uniform float uTime, uSway, uLift, uArrive, uReturning;
vec3 floating(vec3 place, float seed) {
  float t = uTime;
  place.x += sin(t * (0.31 + 0.22 * seed) + seed * 41.0) * 0.24 * uSway;
  place.y += sin(t * (0.47 + 0.31 * seed) + seed * 73.0) * 0.3 * uSway;
  float reach = 14.0 + length(place.xz) * 0.95;
  if (uReturning > 0.5) {
    float back = clamp(uArrive * 1.25 - seed * 0.25, 0.0, 1.0);
    place.y -= (place.y + 3.0) * pow(1.0 - back, 2.0);
  } else {
    place.y += clamp(uLift * 1.15 - seed * 0.15, 0.0, 1.0) * reach;
  }
  return place;
}
`;
