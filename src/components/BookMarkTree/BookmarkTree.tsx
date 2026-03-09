import React, { useEffect, useMemo, useState } from 'react';
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { TreeRow } from './TreeRow';
import { BookmarkNode } from '../../hooks/useBookmarks';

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

// 扁平化书签树
function flattenTree(
  nodes: BookmarkNode[],
  parentId: string | null = null,
  depth = 0,
  acc: FlattenedItem[] = []
): FlattenedItem[] {
  nodes.forEach((node, index) => {
    const item: FlattenedItem = {
      id: node.id,
      parentId,
      depth,
      index,
      node
    };
    acc.push(item);
    if (node.children && node.children.length) {
      flattenTree(node.children as BookmarkNode[], node.id, depth + 1, acc);
    }
  });
  return acc;
}

export const BookmarkTree: React.FC<BookmarkTreeProps> = ({ tree, onMove }) => {
  const isExtension = typeof chrome !== 'undefined' && chrome.bookmarks;
  const [activeId, setActiveId] = useState<string | null>(null);

  const flattened = useMemo(() => flattenTree(tree), [tree]);
  const items = useMemo(() => flattened.map((f) => f.id), [flattened]);

  const activeItem = activeId
    ? flattened.find((f) => f.id === activeId) ?? null
    : null;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } })
  );

  function handleDragStart(event: DragStartEvent) {
    setActiveId(event.active.id as string);
  }

  //TODO bug：拖拽排序会变成放到子目录里面
  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;
    const activeId = active.id as string;
    const overId = over.id as string;
    if (activeId === overId) return;

    const map = new Map<string, FlattenedItem>();
    flattened.forEach((f) => map.set(f.id, f));

    const activeItem = map.get(activeId);
    const overItem = map.get(overId);
    if (!activeItem || !overItem) return;

    let targetParentId: string | null;
    let targetIndex: number;

    const overNode = overItem.node;
    const overIsFolder = !overNode.url;

    if (overIsFolder) {
      targetParentId = overItem.id;
      const children = (overNode.children || []) as BookmarkNode[];
      targetIndex = children.length;
    } else {
      targetParentId = overItem.parentId;
      targetIndex = overItem.index;
    }

    if (!targetParentId) {
      targetParentId = overItem.parentId ?? activeItem.parentId ?? '0';
    }

    try {
      await onMove(activeId, targetParentId, targetIndex);
    } catch (e) {
      console.error('Failed to move bookmark', e);
    }
  }
  useEffect(() => {
    if(!isExtension) return;
    chrome.bookmarks.getTree((bookmarks) => {
      console.log(bookmarks);
    });
  }, []);

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <SortableContext items={items} strategy={verticalListSortingStrategy}>
        <div className="space-y-0.5">
          {flattened.map((item) => (
            <TreeRow key={item.id} item={item} />
          ))}
        </div>
      </SortableContext>

      <DragOverlay>
        {activeItem ? <TreeRow item={activeItem} isDragging /> : null}
      </DragOverlay>
    </DndContext>
  );
};

