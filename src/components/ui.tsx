import * as stylex from "@stylexjs/stylex";
import { Button as LensoButton, type ButtonRootProps } from "@lenso/ui";

/** Ghost Vault uses 8px control corners everywhere, so Button is wrapped once here. */
const s = stylex.create({ r: { borderRadius: 8 } });

export function Button({ xstyle, ...props }: ButtonRootProps) {
  return <LensoButton {...props} xstyle={[s.r, xstyle] as never} />;
}
