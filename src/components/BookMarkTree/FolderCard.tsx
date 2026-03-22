import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { useMemo } from "react";
import { BookmarkRow } from "./BookMarkRow";

/** 卡片内书签列表（外层由 GridSortableCard 提供标题与边框） */
export const FolderCardBody = ({
  folder,
}: {
  folder: chrome.bookmarks.BookmarkTreeNode;
}) => {
  const childrenIds = useMemo(
    () => folder.children?.map((c) => c.id) || [],
    [folder]
  );

  const { setNodeRef, isOver } = useDroppable({
    id: folder.id,
    data: {
      isFolder: true,
      parentId: folder.id,
      index: 0,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className={
        "min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2 custom-scrollbar " +
        (isOver
          ? "bg-app-accent/15 ring-2 ring-inset ring-app-accent"
          : "")
      }
    >
      <SortableContext items={childrenIds} strategy={verticalListSortingStrategy}>
        {folder.children?.map((child, index) => (
          <BookmarkRow
            key={child.id}
            node={child}
            index={index}
            parentId={folder.id}
          />
        ))}
      </SortableContext>
    </div>
  );
};
