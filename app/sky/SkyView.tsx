"use client";

import { Component, useEffect, useState, type ReactNode } from "react";
import SkyCanvas, { type SkyProps } from "./SkyCanvas";

function supported() {
  try {
    const context = document.createElement("canvas").getContext("webgl2");
    context?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(context);
  } catch {
    return false;
  }
}

class Guard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onFail();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** WebGL을 쓸 수 없으면 onFail을 불러 소원 목록 화면으로 넘깁니다. */
export default function SkyView({ onFail, ...props }: SkyProps & { onFail: () => void }) {
  const [works] = useState(supported);
  useEffect(() => {
    if (!works) onFail();
  }, [works, onFail]);
  return works ? <Guard onFail={onFail}><SkyCanvas {...props} /></Guard> : null;
}
