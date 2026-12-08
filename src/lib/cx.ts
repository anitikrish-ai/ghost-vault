import type { CSSProperties } from "react";

/** Adds plain class names to the result of stylex.props() without dropping StyleX's own classes. */
export function withClass(
  props: { className?: string; style?: CSSProperties },
  ...extra: (string | false | null | undefined)[]
): { className: string; style?: CSSProperties } {
  return { ...props, className: [props.className, ...extra].filter(Boolean).join(" ") };
}
