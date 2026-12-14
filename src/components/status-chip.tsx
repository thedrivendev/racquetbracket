import type { AssignmentStatus } from "@/lib/types";

const MAP: Record<AssignmentStatus, { label: string; cls: string }> = {
  none: { label: "Setup", cls: "text-blush/60" },
  draft: { label: "Draft courts", cls: "text-sunset" },
  confirmed: { label: "Courts set", cls: "text-neon-cyan" },
};

export function StatusChip({ status }: { status: AssignmentStatus }) {
  const s = MAP[status];
  return <span className={`chip shrink-0 ${s.cls}`}>{s.label}</span>;
}
