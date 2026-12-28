import { useId } from "react";
import { colors, type Color } from "../lib/lanterns";

export default function LanternIcon({ color = "gold", className }: { color?: Color; className?: string }) {
  const id = useId();
  const { hex, light, deep } = colors[color];
  return (
    <svg className={className} viewBox="0 0 64 88" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}p`} x1="32" y1="4" x2="32" y2="78" gradientUnits="userSpaceOnUse">
          <stop stopColor={light} /><stop offset=".45" stopColor={hex} /><stop offset="1" stopColor={deep} />
        </linearGradient>
        <radialGradient id={`${id}g`} cx="32" cy="70" r="34" gradientUnits="userSpaceOnUse">
          <stop stopColor="#fffbe6" stopOpacity=".95" /><stop offset=".5" stopColor="#ffeeb0" stopOpacity=".4" />
          <stop offset="1" stopColor="#ffeeb0" stopOpacity="0" />
        </radialGradient>
      </defs>
      <path d="M32 4c14 0 24 5 26 18 1.600 14-.6 36-4 54-7 3.400-37 3.400-44 0C6.600 58 4.400 36 6 22 8 9 18 4 32 4Z" fill={`url(#${id}p)`} />
      <path d="M32 4c14 0 24 5 26 18 1.600 14-.6 36-4 54-7 3.400-37 3.400-44 0C6.600 58 4.400 36 6 22 8 9 18 4 32 4Z" fill={`url(#${id}g)`} />
      <path d="M20 7c-4 18-4 48-1 70M44 7c4 18 4 48 1 70M32 4v74" stroke={deep} strokeOpacity=".28" strokeWidth="1.200" />
      <ellipse cx="32" cy="77" rx="22" ry="4.500" fill="#4a2412" />
      <ellipse cx="32" cy="77" rx="19.500" ry="3" fill="#ffe9a8" />
      <ellipse cx="32" cy="77" rx="7" ry="2" fill="#fffdf2" />
    </svg>
  );
}
