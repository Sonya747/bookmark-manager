import {
  useSortable,
  SortableContext,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { FolderIcon } from "./FolderIcon";

function faviconSrc(url: string): string {
  const hasExtensionFavicon =
    typeof chrome !== 'undefined' && !!chrome.runtime && !!chrome.runtime.id;
  if (hasExtensionFavicon) {
    return `chrome-extension://${chrome.runtime.id}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`;
  }
  try {
    const host = new URL(url).hostname;
    return `https://www.google.com/s2/favicons?sz=32&domain=${encodeURIComponent(host)}`;
  } catch {
    return '';
  }
}

export function BookmarkRowContent({ node }: { node: chrome.bookmarks.BookmarkTreeNode }) {
  const isFolder = !node.url;
  return (
    <>
      {isFolder ? (
        <FolderIcon className="h-4 w-4 shrink-0 text-app-accent" />
      ) : (
        <img
          src={faviconSrc(node.url || '')}
          alt=""
          className="w-4 h-4 shrink-0"
        />
      )}
      <span className="truncate text-sm text-app-fg">{node.title}</span>
    </>
  );
}

const rowClassName =
  "group flex cursor-grab items-center gap-2 rounded p-2 hover:bg-app-fg/10 active:cursor-grabbing";

export const BookmarkRow = ({
  node,
  index,
  parentId,
  depth = 0,
}: {
  node: chrome.bookmarks.BookmarkTreeNode;
  index: number;
  parentId: string;
  depth?: number;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({
      id: node.id,
      data: {
        parentId,
        index,
        isFolder: !node.url,
      },
    });

  const style = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
  };

  const children = node.children ?? [];
  const childrenIds = children.map((c) => c.id);
  const isFolder = !node.url;

  const row = (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className={rowClassName}
    >
      <div
        style={{ paddingLeft: depth * 14 }}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        <BookmarkRowContent node={node} />
      </div>
    </div>
  );

  if (!isFolder || children.length === 0) {
    return row;
  }

  return (
    <div className="min-w-0">
      {row}
      <SortableContext items={childrenIds} strategy={verticalListSortingStrategy}>
        {children.map((child, i) => (
          <BookmarkRow
            key={child.id}
            node={child}
            index={i}
            parentId={node.id}
            depth={depth + 1}
          />
        ))}
      </SortableContext>
    </div>
  );
};

/** Drag overlay preview — must not use `useSortable` (rendered outside `SortableContext`). */
export function BookmarkRowOverlay({
  node,
  depth = 0,
}: {
  node: chrome.bookmarks.BookmarkTreeNode;
  depth?: number;
}) {
  return (
    <div className={rowClassName}>
      <div
        style={{ paddingLeft: depth * 14 }}
        className="flex min-w-0 flex-1 items-center gap-2"
      >
        <BookmarkRowContent node={node} />
      </div>
    </div>
  );
}
