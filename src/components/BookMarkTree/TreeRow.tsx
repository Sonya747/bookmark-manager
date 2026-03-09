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
      className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm cursor-grab select-none ${isDragging
        ? 'bg-slate-800/80 ring-1 ring-slate-500'
        : 'hover:bg-slate-800/70'
        }`}
      {...attributes}
      {...listeners}
    >
      <div
        style={{ paddingLeft: indentPx }}
        className="flex items-center gap-2 flex-1"
      >
        {isFolder ? (
          <FolderIcon className="w-4 h-4 text-amber-400 shrink-0" />
        ) : faviconUrl ? (
          <img
            src={faviconUrl}
            alt=""
            className="w-4 h-4 rounded-sm bg-slate-800 shrink-0"
          />
        ) : (
          <div className="w-4 h-4 rounded-sm bg-slate-700 shrink-0" />
        )}

        <span
          className={`truncate ${isFolder ? 'text-slate-100 font-medium' : 'text-slate-200'
            }`}
          title={node.title || node.url || ''}
        >
          {node.title || node.url}
        </span>

        {!isFolder && node.url && (
          <span className="ml-2 text-[10px] text-slate-500 truncate max-w-[200px]">
            {node.url}
          </span>
        )}
      </div>
    </div>
  );
};

