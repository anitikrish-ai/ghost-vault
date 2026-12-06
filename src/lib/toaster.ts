import { createToaster } from "@lenso/ui";

export const toaster = createToaster();

export function notify(title: string, kind: "default" | "success" | "danger" = "default", description?: string) {
  toaster({ title, description, type: kind === "danger" ? "error" : kind === "success" ? "success" : undefined });
}
