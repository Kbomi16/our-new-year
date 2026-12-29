"use client";

import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

type Variant = "primary" | "ghost" | "text" | "icon";

const Button = forwardRef<HTMLButtonElement, ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children?: ReactNode }>(
  function Button({ variant = "primary", className = "", type = "button", children, ...props }, ref) {
    return (
      <button ref={ref} type={type} className={`btn btn-${variant}${className ? ` ${className}` : ""}`} {...props}>
        {children}
      </button>
    );
  },
);

export default Button;
