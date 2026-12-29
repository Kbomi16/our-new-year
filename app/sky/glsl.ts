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
  for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; }
  return v;
}
`;

/** 밤과 해돋이 하늘을 하나의 값으로 섞습니다. 해는 북쪽 산 너머에서 뜹니다. */
export const skyGlsl = `
float brightDawn(float dawn) { return smoothstep(0.19825, 0.70, dawn); }

float sunHeight(float sun) {
  if (sun <= 0.0377) return mix(-0.13, 0.225, sun);
  float u = (sun - 0.0377) / 0.9623;
  return -0.1166335 + 0.3416335 * (u + 4.0 * u * u * (1.0 - u) * (1.0 - u));
}

vec3 sunDirection(float sun) { return normalize(vec3(0.0, sunHeight(sun), -1.0)); }

vec3 nightSky(float h) {
  vec3 color = mix(vec3(0.235, 0.259, 0.412), vec3(0.114, 0.153, 0.298), smoothstep(0.0, 0.20, h));
  color = mix(color, vec3(0.063, 0.098, 0.216), smoothstep(0.20, 0.46, h));
  return mix(color, vec3(0.027, 0.047, 0.125), smoothstep(0.46, 1.0, h));
}

vec3 daySky(vec3 d, float h) {
  float toward = max(dot(normalize(vec3(d.x, 0.0, d.z)), vec3(0.0, 0.0, -1.0)), 0.0);
  vec3 day = mix(vec3(0.988, 0.780, 0.580), vec3(0.620, 0.600, 0.859), smoothstep(0.0, 0.30, h));
  day = mix(day, vec3(0.439, 0.510, 0.812), smoothstep(0.25, 0.95, h));
  return mix(day, vec3(1.0, 0.859, 0.620), pow(toward, 3.0) * exp(-max(h, 0.0) * 3.0) * 0.80);
}

vec3 baseSky(vec3 d, float dawn, float sun) {
  float h = d.y;
  float bright = brightDawn(dawn);
  vec3 night = nightSky(h);
  float horizonGlow = exp(-max(h, 0.0) * 6.5);
  vec3 horizon = mix(vec3(0.42, 0.36, 0.58), vec3(0.78, 0.52, 0.48), dawn);
  vec3 early = mix(night, horizon, horizonGlow * dawn * (1.0 - bright) * 0.88);
  early += vec3(0.35, 0.20, 0.12) * horizonGlow * dawn * (1.0 - dawn) * 1.2;
  vec3 color = mix(early, daySky(d, h), bright);
  vec3 s = sunDirection(sun);
  float sd = length(d - s);
  float shown = smoothstep(0.0, 0.22, sun);
  float radius = mix(0.068, 0.082, smoothstep(0.19825, 0.94, dawn));
  float disc = 1.0 - smoothstep(radius * 0.72, radius * 1.06, sd);
  float glow = (0.52 * exp(-pow(sd / 0.125, 2.0)) + 0.22 * exp(-pow(sd / 0.30, 2.0))) * shown;
  color = mix(color, vec3(1.0, 0.910, 0.745), glow);
  color = mix(color, vec3(1.0, 1.0, 0.980), disc * shown);
  return color;
}

vec3 milkyWay(vec3 d, float detail) {
  vec3 axis = normalize(vec3(0.85, -0.42, -0.157));
  float off = dot(d, axis);
  float wide = exp(-off * off * 25.0);
  float core = exp(-off * off * 150.0);
  float lane = 0.0;
  if (detail > 0.5 && wide > 0.02) {
    float dust = fbm(d.xz * 2.4 + d.y * 3.1);
    lane = smoothstep(0.42, 0.72, dust) * (0.35 + 0.65 * core);
  }
  vec3 glow = mix(vec3(0.467, 0.510, 0.663), vec3(0.745, 0.694, 0.627), core);
  return glow * (wide * 0.34 + core * 0.52) * (1.0 - lane * 0.72) * smoothstep(-0.04, 0.12, d.y);
}

vec3 detailedSky(vec3 d, float dawn, float sun, float detail) {
  vec3 color = baseSky(d, dawn, sun);
  float fade = 1.0 - brightDawn(dawn);
  if (fade > 0.001) color += milkyWay(d, detail) * fade;
  return color;
}
`;
