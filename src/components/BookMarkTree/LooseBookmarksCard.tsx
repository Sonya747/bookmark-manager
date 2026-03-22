import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { BookmarkRow } from "./BookMarkRow";
import type { BookmarkNode } from "../../hooks/useBookmarks";

/** 一段连续散落链接（同一父节点下） */
export function LooseBookmarkListBody({
  parentId,
  items,
}: {
  parentId: string;
  items: { node: BookmarkNode; index: number }[];
}) {
  const ids = items.map((i) => i.node.id);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2 custom-scrollbar">
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map(({ node, index }) => (
          <BookmarkRow
            key={node.id}
            node={node}
            index={index}
            parentId={parentId}
          />
        ))}
      </SortableContext>
    </div>
  );
}
