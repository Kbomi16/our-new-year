import { Color, LinearSRGBColorSpace } from "three";

/** 셰이더가 sRGB 값을 그대로 출력하므로 색 공간 변환 없이 읽습니다. */
export function raw(hex: string) {
  return new Color().setStyle(hex, LinearSRGBColorSpace);
}

export const noiseGlsl = `
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
`;

/** 밤과 해돋이 하늘을 하나의 값으로 섞습니다. 해는 북쪽(방위각 0) 산 너머에서 뜹니다. */
export const skyGlsl = `
vec3 sunDirection(float sun) { return normalize(vec3(0.0, mix(-0.1, 0.2, sun), -1.0)); }

vec3 skyColor(vec3 d, float dawn, float sun, float time) {
  float h = d.y;
  vec3 night = mix(vec3(0.28, 0.30, 0.52), vec3(0.10, 0.12, 0.28), smoothstep(0.0, 0.32, h));
  night = mix(night, vec3(0.02, 0.025, 0.07), smoothstep(0.28, 0.95, h));
  // 은하수 먼지 띠
  vec3 axis = normalize(vec3(0.86, 0.22, 0.36));
  float band = dot(d, axis);
  float dust = fbm(d.xz * 3.0 + d.y * 4.0) * 0.6 + fbm(d.xy * 7.0 + 3.0) * 0.4;
  float milky = exp(-band * band * 18.0) * smoothstep(-0.02, 0.18, h);
  night += vec3(0.55, 0.56, 0.7) * milky * (0.45 + 0.7 * dust);
  night -= vec3(0.04) * milky * smoothstep(0.45, 0.7, dust) * 0.6;
  // 지평선의 빛공해와 옅은 새벽빛
  float glow = exp(-max(h, 0.0) * 8.0);
  night += vec3(0.16, 0.12, 0.26) * glow * 0.9 + vec3(0.08, 0.08, 0.16) * glow * max(0.0, -d.z);

  vec3 s = sunDirection(sun);
  float toward = max(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(0.0, 0.0, -1.0)), 0.0);
  vec3 day = mix(vec3(0.99, 0.78, 0.58), vec3(0.62, 0.6, 0.86), smoothstep(0.0, 0.3, h));
  day = mix(day, vec3(0.3, 0.42, 0.78), smoothstep(0.25, 0.95, h));
  day = mix(day, vec3(1.0, 0.86, 0.62), pow(toward, 3.0) * exp(-max(h, 0.0) * 3.0) * 0.8);
  float disc = smoothstep(0.9986, 0.99935, dot(d, s));
  day += vec3(1.0, 0.93, 0.75) * (disc * 1.15 + pow(max(dot(d, s), 0.0), 220.0) * 0.45) * smoothstep(-0.02, 0.04, s.y + 0.1);

  vec3 color = mix(night, day, dawn);
  // 해돋이 동안 지평선이 먼저 밝아집니다.
  color += vec3(0.35, 0.2, 0.12) * glow * dawn * (1.0 - dawn) * 2.0;
  return color;
}
`;
