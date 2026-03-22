import React from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { FolderIcon } from './FolderIcon';
import type { FlattenedItem } from './BookmarkTree';

interface TreeRowProps {
  item: FlattenedItem;
  isDragging?: boolean;
}

function getFaviconUrl(url?: string | null): string | undefined {
  console.log("first",url)
  if (!url) return undefined;
  const query = `_favicon/?pageUrl=${encodeURIComponent(url)}&size=16`;
  return chrome.runtime.getURL(query);
}

export const TreeRow: React.FC<TreeRowProps> = ({ item, isDragging }) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: sortableDragging
  } = useSortable({ id: item.id });
  const isExtension = typeof chrome !== 'undefined' && chrome.bookmarks;

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: sortableDragging ? 0.5 : 1
  };

  const node = item.node;
  const isFolder = !node.url;

  const indentPx = item.depth * 16;

  const faviconUrl = !isFolder ? isExtension ? getFaviconUrl(node.url) : '' : ''
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex cursor-grab select-none items-center gap-2 rounded-md px-2 py-1.5 text-sm ${isDragging
        ? 'bg-app-fg/15 ring-1 ring-app-border'
        : 'hover:bg-app-fg/10'
        }`}
      {...attributes}
      {...listeners}
    >
      <div
        style={{ paddingLeft: indentPx }}
        className="flex items-center gap-2 flex-1"
      >
        {isFolder ? (
          <FolderIcon className="h-4 w-4 shrink-0 text-app-accent" />
        ) : faviconUrl ? (
          <img
            src={faviconUrl}
            alt=""
            className="h-4 w-4 shrink-0 rounded-sm bg-app-border"
          />
        ) : (
          <div className="h-4 w-4 shrink-0 rounded-sm bg-app-fg/25" />
        )}

        <span
          className={`truncate ${isFolder ? 'font-medium text-app-title' : 'text-app-fg'
            }`}
          title={node.title || node.url || ''}
        >
          {node.title || node.url}
        </span>

        {!isFolder && node.url && (
          <span className="ml-2 max-w-[200px] truncate text-[10px] text-app-fg/50">
            {node.url}
          </span>
        )}
      </div>
    </div>
  );
};

