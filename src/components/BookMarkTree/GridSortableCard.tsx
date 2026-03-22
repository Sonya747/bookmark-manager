import type { CSSProperties, ReactNode } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

function DragHandleIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <circle cx="9" cy="7" r="1.5" />
      <circle cx="15" cy="7" r="1.5" />
      <circle cx="9" cy="12" r="1.5" />
      <circle cx="15" cy="12" r="1.5" />
      <circle cx="9" cy="17" r="1.5" />
      <circle cx="15" cy="17" r="1.5" />
    </svg>
  );
}

export function GridSortableCard({
  id,
  sectionId,
  title,
  children,
}: {
  id: string;
  sectionId: string;
  title: string;
  children: ReactNode;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    data: { type: "grid-card", sectionId },
  });

  const style: CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className="flex h-[40vh] min-h-0 flex-col overflow-hidden rounded-xl border border-app-border bg-app-fg/5"
    >
      <div
        ref={setActivatorNodeRef}
        {...listeners}
        className="flex shrink-0 cursor-grab items-center gap-2 border-b border-app-border bg-app-card p-4 active:cursor-grabbing"
      >
        <DragHandleIcon className="shrink-0 text-app-fg/50" />
        <span className="min-w-0 flex-1 truncate font-bold text-app-title">{title}</span>
      </div>
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">{children}</div>
    </div>
  );
}
