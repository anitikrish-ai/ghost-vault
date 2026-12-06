import type { ReactNode } from "react";
import * as stylex from "@stylexjs/stylex";
import { AlertDialog } from "@lenso/ui";
import { Button } from "./ui";

const styles = stylex.create({ popup: { maxWidth: 420 } });

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  confirmDisabled?: boolean;
  children?: ReactNode;
  onConfirm: () => void | Promise<void>;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel = "Cancel",
  destructive,
  confirmDisabled,
  children,
  onConfirm,
}: Props) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Backdrop />
      <AlertDialog.Content xstyle={styles.popup}>
        <AlertDialog.Header>
          <AlertDialog.Title>{title}</AlertDialog.Title>
        </AlertDialog.Header>
        <AlertDialog.Body>
          <AlertDialog.Description>{description}</AlertDialog.Description>
          {children}
        </AlertDialog.Body>
        <AlertDialog.Footer>
          <Button variant="bordered" onClick={() => onOpenChange(false)}>
            {cancelLabel}
          </Button>
          <Button
            variant="prominent"
            destructive={destructive}
            disabled={confirmDisabled}
            onClick={async () => {
              await onConfirm();
              onOpenChange(false);
            }}
          >
            {confirmLabel}
          </Button>
        </AlertDialog.Footer>
      </AlertDialog.Content>
    </AlertDialog>
  );
}
