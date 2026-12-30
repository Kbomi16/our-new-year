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
  vec4 n = vec4(
    hash(i), hash(i + vec2(1.0, 0.0)),
    hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)));
  return mix(mix(n.x, n.y, f.x), mix(n.z, n.w, f.x), f.y);
}
float fbm3(vec2 p) {
  float v = 0.55 * noise(p);
  v += 0.29 * noise(p * 2.07 + vec2(1.7, 9.2));
  v += 0.16 * noise(p * 4.31 + vec2(8.3, 2.8));
  return v;
}
vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }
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
  h = max(h, 0.0);
  vec3 color = mix(hex(60.0, 66.0, 105.0), hex(29.0, 39.0, 76.0), smoothstep(0.0, 0.20, h));
  color = mix(color, hex(16.0, 25.0, 55.0), smoothstep(0.16, 0.46, h));
  return mix(color, hex(7.0, 12.0, 32.0), smoothstep(0.42, 0.95, h));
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
  float north = 0.5 + 0.5 * max(dot(normalize(vec3(d.x, 0.0, d.z) + vec3(0.0, 0.0, -0.0001)), vec3(0.25, 0.0, -0.968)), 0.0);
  night += vec3(0.055, 0.030, 0.025) * exp(-max(h, 0.0) * 13.0) * north;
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

vec3 detailedSky(vec3 d, float dawn, float sun, float detail) {
  vec3 c = baseSky(d, dawn, sun);
  float h = d.y;
    // 뒤쪽 이음새를 피하려고 연속된 방향 좌표를 써요.
  vec2 mp = vec2(d.x * 4.0 + d.y * 1.5, d.y * 4.2 + d.z * 1.8);
  if (dawn < 0.85) {
    vec3 axis = normalize(vec3(0.85, -0.42, -0.157));
    float b = dot(d, axis);
    float fade = (1.0 - smoothstep(0.05, 0.85, dawn)) * (1.0 - brightDawn(dawn)) * smoothstep(-0.01, 0.15, h);
    if (abs(b) < 0.48) {
      float broad = fbm3(mp * 1.25 + vec2(2.0, 4.0));
      float off = b + (broad - 0.5) * 0.12;
      float band = exp(-off * off * 25.0);
      float core = exp(-off * off * 150.0);
      float cl = noise(mp * 3.1 + vec2(5.2, 1.3));
      float fine = 0.5;
      if (detail > 0.5) fine = noise(mp * 9.0 + vec2(3.1, 7.7)) * 0.65 + noise(mp * 19.0) * 0.35;
      float lane = (off - 0.018 * sin(d.y * 13.0 + d.x * 8.0)) / 0.035;
      float rift = exp(-lane * lane);
      rift *= smoothstep(0.28, 0.65, cl);
      float m = band * (0.30 + 0.70 * cl) * (0.45 + 0.85 * broad) * (0.65 + 0.55 * fine);
      vec3 mc = mix(hex(119.0, 130.0, 169.0), hex(190.0, 177.0, 160.0), core * cl);
      c += mc * m * 0.43 * (1.0 - rift * 0.62) * fade;
      c *= 1.0 - rift * band * 0.10 * fade;
    }
  }
  return c;
}
`;
