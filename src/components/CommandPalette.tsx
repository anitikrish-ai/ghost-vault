import { type ReactNode } from "react";
import { Command, Modal } from "@lenso/ui";

export interface PaletteAction {
  id: string;
  label: string;
  hint?: string;
  icon?: ReactNode;
  group: "Actions" | "Notes" | "Vault";
  run: () => void;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  actions: PaletteAction[];
}

const GROUPS: PaletteAction["group"][] = ["Actions", "Notes", "Vault"];

/** Cmd/Ctrl+K quick actions: jump to a note or run a command. */
export function CommandPalette({ open, onOpenChange, actions }: Props) {
  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <Modal.Backdrop />
      <Modal.Content size="md">
        <Modal.Header>
          <Modal.Title>Quick actions</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          <Command
            onAction={(id: string) => {
              const action = actions.find((a) => a.id === id);
              onOpenChange(false);
              if (action) window.setTimeout(action.run, 80);
            }}
          >
            <Command.Header>
              <Command.InputGroup>
                <Command.SearchIcon />
                <Command.Input aria-label="Search actions" placeholder="Search notes or run an action" />
              </Command.InputGroup>
            </Command.Header>
            <Command.Empty>No results</Command.Empty>
            <Command.List>
              {GROUPS.map((g) => {
                const items = actions.filter((a) => a.group === g);
                if (!items.length) return null;
                return (
                  <Command.Group key={g}>
                    <Command.GroupLabel>{g}</Command.GroupLabel>
                    {items.map((a) => (
                      <Command.Item key={a.id} value={a.id}>
                        {a.icon}
                        <span>{a.label}</span>
                        {a.hint ? <Command.ItemMeta aria-hidden="true">{a.hint}</Command.ItemMeta> : null}
                      </Command.Item>
                    ))}
                  </Command.Group>
                );
              })}
            </Command.List>
          </Command>
        </Modal.Body>
      </Modal.Content>
    </Modal>
  );
}
