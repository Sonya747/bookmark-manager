import React, { useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  closestCorners,
  defaultDropAnimationSideEffects,
  type CollisionDetection,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, rectSortingStrategy } from '@dnd-kit/sortable';
import { BookmarkNode } from '../../hooks/useBookmarks';
import { BookmarkRowOverlay } from './BookMarkRow';
import { FolderCardBody } from './FolderCard';
import { LooseBookmarkListBody } from './LooseBookmarksCard';
import { GridSortableCard } from './GridSortableCard';

export interface FlattenedItem {
  id: string;
  parentId: string | null;
  depth: number;
  index: number;
  node: chrome.bookmarks.BookmarkTreeNode;
}

interface BookmarkTreeProps {
  tree: BookmarkNode[];
  onMove: (id: string, parentId: string, index: number) => Promise<void>;
}

/**
 * 卡片与卡片内书签共用 DndContext 时，全局 closestCenter 会优先命中其他卡片里的「行」，
 * 跨行拖卡片时 over 拿不到 card:*。拖卡片只与卡片 droppable 碰撞；拖行则排除卡片。
 */
const bookmarkGridCollisionDetection: CollisionDetection = (args) => {
  const activeIdStr = String(args.active.id);
  const isCardDrag = activeIdStr.startsWith('card:');
  const filtered = args.droppableContainers.filter((container) => {
    const idStr = String(container.id);
    return isCardDrag ? idStr.startsWith('card:') : !idStr.startsWith('card:');
  });
  const containers =
    filtered.length > 0 ? filtered : args.droppableContainers;
  const algorithm = isCardDrag ? closestCorners : closestCenter;
  return algorithm({ ...args, droppableContainers: containers });
};

export type GridSegment =
  | {
      kind: 'folder';
      sectionId: string;
      cardId: string;
      node: BookmarkNode;
    }
  | {
      kind: 'loose';
      sectionId: string;
      cardId: string;
      parentId: string;
      /** 与顶级节点标题一致：书签栏下散落链接显示「书签栏」，非写死「其他书签」 */
      looseCardTitle: string;
      items: { node: BookmarkNode; index: number }[];
    };

/** 按 Chrome 中父节点 children 顺序：文件夹一卡一段，连续 URL 合并为一段，标题取自所属顶级节点 */
function buildSegmentsForSection(section: BookmarkNode): GridSegment[] {
  const children = section.children ?? [];
  const segments: GridSegment[] = [];
  let i = 0;
  while (i < children.length) {
    const c = children[i];
    if (c.url) {
      const items: { node: BookmarkNode; index: number }[] = [];
      while (i < children.length && children[i].url) {
        items.push({ node: children[i], index: i });
        i++;
      }
      segments.push({
        kind: 'loose',
        sectionId: section.id,
        parentId: section.id,
        looseCardTitle: looseSectionLabel(section),
        items,
        cardId: `card:loose:${section.id}:${items[0].index}`,
      });
    } else {
      segments.push({
        kind: 'folder',
        sectionId: section.id,
        node: c,
        cardId: `card:folder:${c.id}`,
      });
      i++;
    }
  }
  return segments;
}

function looseSectionLabel(section: BookmarkNode): string {
  const t = (section.title || '').trim();
  if (t) return t;
  if (section.id === '1') return '书签栏';
  if (section.id === '2') return '其他书签';
  return '书签';
}

function flattenSegmentsToChildIds(segments: GridSegment[]): string[] {
  const ids: string[] = [];
  for (const s of segments) {
    if (s.kind === 'folder') ids.push(s.node.id);
    else for (const { node } of s.items) ids.push(node.id);
  }
  return ids;
}

async function applySiblingOrder(
  onMove: (id: string, parentId: string, index: number) => Promise<void>,
  parentId: string,
  targetOrder: string[],
  currentOrder: string[]
) {
  const current = [...currentOrder];
  for (let i = 0; i < targetOrder.length; i++) {
    const want = targetOrder[i];
    const at = current.indexOf(want);
    if (at === i) continue;
    if (at < 0) continue;
    await onMove(want, parentId, i);
    current.splice(at, 1);
    current.splice(i, 0, want);
  }
}

function findNodeAndDepthUnderFolder(
  folder: BookmarkNode,
  id: string
): { node: chrome.bookmarks.BookmarkTreeNode; depth: number } | null {
  for (const child of folder.children ?? []) {
    const found = findInSubtree(child, id, 0);
    if (found) return found;
  }
  return null;
}

function findInSubtree(
  node: BookmarkNode,
  id: string,
  depth: number
): { node: BookmarkNode; depth: number } | null {
  if (node.id === id) return { node, depth };
  for (const c of node.children ?? []) {
    const found = findInSubtree(c, id, depth + 1);
    if (found) return found;
  }
  return null;
}

function findNodeInTree(nodes: BookmarkNode[] | undefined, id: string): BookmarkNode | null {
  if (!nodes) return null;
  for (const n of nodes) {
    if (n.id === id) return n;
    const d = findNodeInTree(n.children as BookmarkNode[] | undefined, id);
    if (d) return d;
  }
  return null;
}

/** 目标节点 id 是否位于 root 文件夹子树内（含 root 自身） */
function isSelfOrDescendantFolder(root: BookmarkNode, targetId: string): boolean {
  if (root.id === targetId) return true;
  for (const c of root.children ?? []) {
    if (c.id === targetId) return true;
    if (!c.url) {
      if (isSelfOrDescendantFolder(c as BookmarkNode, targetId)) return true;
    }
  }
  return false;
}

export const BookmarkGrid: React.FC<BookmarkTreeProps> = ({ tree, onMove }) => {
  const [activeId, setActiveId] = useState<string | null>(null);

  const segments = useMemo(
    () => tree.flatMap((section) => buildSegmentsForSection(section)),
    [tree]
  );

  const cardIds = useMemo(() => segments.map((s) => s.cardId), [segments]);

  const segmentsBySection = useMemo(() => {
    const m = new Map<string, GridSegment[]>();
    for (const seg of segments) {
      const list = m.get(seg.sectionId);
      if (list) list.push(seg);
      else m.set(seg.sectionId, [seg]);
    }
    return m;
  }, [segments]);

  const activeDrag = useMemo(() => {
    if (!activeId || activeId.startsWith('card:')) return null;
    for (const seg of segments) {
      if (seg.kind !== 'folder') continue;
      const found = findNodeAndDepthUnderFolder(seg.node, activeId);
      if (found) return found;
    }
    for (const seg of segments) {
      if (seg.kind !== 'loose') continue;
      for (const { node } of seg.items) {
        if (node.id === activeId) return { node, depth: 0 };
      }
    }
    return null;
  }, [activeId, segments]);

  const activeGridCard = useMemo(() => {
    if (!activeId?.startsWith('card:')) return null;
    return segments.find((s) => s.cardId === activeId) ?? null;
  }, [activeId, segments]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    const activeIdStr = active.id as string;
    const overIdStr = over?.id as string | undefined;
    setActiveId(null);
    if (!over || !overIdStr) return;
    if (activeIdStr === overIdStr) return;

    if (activeIdStr.startsWith('card:')) {
      if (!overIdStr.startsWith('card:')) return;
      const aData = active.data.current as { type?: string; sectionId?: string };
      const oData = over.data.current as { type?: string; sectionId?: string };
      if (aData?.type !== 'grid-card' || oData?.type !== 'grid-card') return;
      if (aData.sectionId !== oData.sectionId) return;

      const sectionId = aData.sectionId!;
      const section = tree.find((s) => s.id === sectionId);
      if (!section?.children?.length) return;

      const segs = segmentsBySection.get(sectionId) ?? [];
      const oldIndex = segs.findIndex((s) => s.cardId === activeIdStr);
      const newIndex = segs.findIndex((s) => s.cardId === overIdStr);
      if (oldIndex < 0 || newIndex < 0 || oldIndex === newIndex) return;

      const reordered = arrayMove(segs, oldIndex, newIndex);
      const targetIds = flattenSegmentsToChildIds(reordered);
      const currentIds = section.children.map((c) => c.id);

      try {
        await applySiblingOrder(onMove, sectionId, targetIds, currentIds);
      } catch (e) {
        console.error('Card reorder failed:', e);
      }
      return;
    }

    const activeData = active.data.current as
      | { parentId?: string; index?: number; type?: string }
      | undefined;
    if (
      !activeData ||
      activeData.parentId === undefined ||
      activeData.index === undefined
    ) {
      return;
    }

    const overData = over.data.current as
      | { parentId?: string; index?: number; isFolder?: boolean; type?: string }
      | undefined;
    if (!overData || overData.type === 'grid-card') return;

    let targetParentId: string;
    let targetIndex: number;

    if (overData.isFolder) {
      const dragged = findNodeInTree(tree, activeIdStr);
      if (dragged && !dragged.url && isSelfOrDescendantFolder(dragged, overIdStr)) {
        return;
      }
      const destFolder = findNodeInTree(tree, overIdStr);
      let appendIndex = destFolder?.children?.length ?? 0;
      if (
        activeData.parentId === overIdStr &&
        typeof activeData.index === 'number' &&
        activeData.index < appendIndex
      ) {
        appendIndex -= 1;
      }
      targetParentId = overIdStr;
      targetIndex = appendIndex;
    } else {
      if (overData.parentId === undefined || overData.index === undefined) return;
      targetParentId = overData.parentId;
      targetIndex = overData.index;
    }

    try {
      await onMove(activeIdStr, targetParentId, targetIndex);
    } catch (e) {
      console.error('Move failed:', e);
    }
  }

  function gridCardTitle(seg: GridSegment): string {
    if (seg.kind === 'folder') return seg.node.title || '文件夹';
    return seg.looseCardTitle;
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={bookmarkGridCollisionDetection}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
      autoScroll={false}
    >
      <SortableContext items={cardIds} strategy={rectSortingStrategy}>
        <div className="grid min-h-0 grid-cols-1 gap-6 p-6 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {segments.map((seg) => (
            <GridSortableCard
              key={seg.cardId}
              id={seg.cardId}
              sectionId={seg.sectionId}
              title={gridCardTitle(seg)}
            >
              {seg.kind === 'folder' ? (
                <FolderCardBody folder={seg.node} />
              ) : (
                <LooseBookmarkListBody
                  parentId={seg.parentId}
                  items={seg.items}
                />
              )}
            </GridSortableCard>
          ))}
        </div>
      </SortableContext>

      <DragOverlay
        dropAnimation={{
          sideEffects: defaultDropAnimationSideEffects({
            styles: { active: { opacity: '0.5' } },
          }),
        }}
      >
        {activeGridCard ? (
          <div className="flex h-48 w-64 flex-col overflow-hidden rounded-xl border border-blue-500 bg-white shadow-xl dark:border-blue-400 dark:bg-zinc-900">
            <div className="shrink-0 border-b border-zinc-200 p-3 text-sm font-bold dark:border-zinc-800">
              {gridCardTitle(activeGridCard)}
            </div>
            <div className="flex-1 bg-zinc-50 p-2 text-xs text-zinc-500 dark:bg-zinc-950 dark:text-zinc-400">
              {activeGridCard.kind === 'folder'
                ? `${activeGridCard.node.children?.length ?? 0} 项`
                : `${activeGridCard.items.length} 个链接`}
            </div>
          </div>
        ) : activeDrag ? (
          <div className="w-64 rounded border border-blue-500 bg-white p-2 shadow-xl dark:border-blue-400 dark:bg-zinc-900">
            <BookmarkRowOverlay node={activeDrag.node} depth={activeDrag.depth} />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
};
