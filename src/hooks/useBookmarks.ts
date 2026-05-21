import { useCallback, useEffect, useState } from 'react';

export type BookmarkNode = chrome.bookmarks.BookmarkTreeNode;

interface UseBookmarksResult {
  tree: BookmarkNode[];
  loading: boolean;
  error: string | null;
  refresh: () => void;
  moveBookmark: (id: string, parentId: string, index: number) => Promise<void>;
}

function getRootTree(nodes: chrome.bookmarks.BookmarkTreeNode[]): BookmarkNode[] {
  if (!nodes || nodes.length === 0) return [];
  const root = nodes[0];
  return root.children ?? [];
}

function cloneNode(node: BookmarkNode): BookmarkNode {
  return {
    ...node,
    children: node.children ? node.children.map(cloneNode) : node.children,
  };
}

function cloneForest(nodes: BookmarkNode[]): BookmarkNode[] {
  return nodes.map(cloneNode);
}

/** 在森林里查找并移除目标节点，返回被移除的节点（深拷贝后再返回，避免引用串扰） */
function removeNode(
  nodes: BookmarkNode[],
  id: string
): { removed: BookmarkNode | null } {
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.id === id) {
      const removed = n;
      nodes.splice(i, 1);
      return { removed };
    }
    if (n.children && n.children.length > 0) {
      const r = removeNode(n.children as BookmarkNode[], id);
      if (r.removed) return r;
    }
  }
  return { removed: null };
}

/** 把节点插入到 parentId 的 children 指定 index */
function insertNode(
  nodes: BookmarkNode[],
  parentId: string,
  index: number,
  node: BookmarkNode
): boolean {
  for (const n of nodes) {
    if (n.id === parentId) {
      const children = (n.children ?? []) as BookmarkNode[];
      const clamped = Math.max(0, Math.min(index, children.length));
      children.splice(clamped, 0, node);
      n.children = children;
      return true;
    }
    if (n.children && n.children.length > 0) {
      if (insertNode(n.children as BookmarkNode[], parentId, index, node)) return true;
    }
  }
  return false;
}

/**
 * 在 tree 中把 id 节点移动到 parentId 下的 index 位置，返回新 tree。
 * 注意：Chrome 的 move 行为 — 同父移动且原位置 < 目标位置时，目标 index 是基于「移除前」的索引计算；
 * 这里实现成「先移除再插入」，与 dnd-kit 在 BookmarkTree.handleDragEnd 中传入的 targetIndex 语义一致
 * （handleDragEnd 已经处理过同父向后移动的 -1 偏移）。
 */
function moveNodeInTree(
  tree: BookmarkNode[],
  id: string,
  parentId: string,
  index: number
): BookmarkNode[] {
  const next = cloneForest(tree);
  const { removed } = removeNode(next, id);
  if (!removed) return tree;
  const ok = insertNode(next, parentId, index, removed);
  if (!ok) return tree;
  return next;
}

export function useBookmarks(): UseBookmarksResult {
  const [tree, setTree] = useState<BookmarkNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isExtension =
    typeof chrome !== 'undefined' && !!chrome.bookmarks && !!chrome.bookmarks.getTree;

  const fetchTree = useCallback((options?: { background?: boolean }) => {
    const background = options?.background === true;
    if (!background) {
      setLoading(true);
    }
    setError(null);

    const MOCK_DATA: chrome.bookmarks.BookmarkTreeNode[] = [
      {
        id: '0',
        title: 'Root',
        children: [
          {
            id: '1',
            title: '书签栏',
            children: [
              { id: '101', title: 'GitHub', url: 'https://github.com' },
              { id: '102', title: 'React Docs', url: 'https://react.dev' },
              {
                id: '103',
                title: '学习资料',
                children: [
                  { id: '1031', title: 'MDN Web Docs', url: 'https://developer.mozilla.org' }
                ]
              }
            ]
          },
          {
            id: '2',
            title: '其他书签',
            children: [
              { id: '201', title: 'Bilibili', url: 'https://bilibili.com' }
            ]
          }
        ]
      }
    ];

    if (!isExtension) {
      if (!background) {
        console.warn('当前不在插件环境，正在加载 Mock 测试数据...');
      }
      const delay = background ? 0 : 600;
      const timer = setTimeout(() => {
        setTree(getRootTree(MOCK_DATA));
        setLoading(false);
      }, delay);
      return () => clearTimeout(timer);
    }

    try {
      chrome.bookmarks.getTree((nodes) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          setError(lastError.message ?? 'Unknown error');
          setLoading(false);
          return;
        }
        setTree(getRootTree(nodes));
        setLoading(false);
      });
    } catch (e: any) {
      setError(e?.message ?? String(e));
      setLoading(false);
    }
  }, [isExtension]);

  const refresh = useCallback(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    fetchTree();

    if (!isExtension) return;

    const handleChange = () => {
      fetchTree({ background: true });
    };

    chrome.bookmarks.onCreated.addListener(handleChange);
    chrome.bookmarks.onRemoved.addListener(handleChange);
    chrome.bookmarks.onChanged.addListener(handleChange);
    chrome.bookmarks.onMoved.addListener(handleChange);

    return () => {
      chrome.bookmarks.onCreated.removeListener(handleChange);
      chrome.bookmarks.onRemoved.removeListener(handleChange);
      chrome.bookmarks.onChanged.removeListener(handleChange);
      chrome.bookmarks.onMoved.removeListener(handleChange);
    };
  }, [fetchTree, isExtension]);

  const moveBookmark = useCallback(
    async (id: string, parentId: string, index: number) => {
      if (!isExtension) {
        // 开发/Mock 环境：直接乐观更新本地 tree，松手即时生效
        setTree((prev) => moveNodeInTree(prev, id, parentId, index));
        return;
      }

      await new Promise<void>((resolve, reject) => {
        chrome.bookmarks.move(id, { parentId, index }, () => {
          const lastError = chrome.runtime.lastError;
          if (lastError) {
            reject(lastError);
          } else {
            resolve();
          }
        });
      });
      // 真实插件环境：move 成功后立即乐观更新，不再仅依赖 onMoved 回灌，
      // 避免 dnd-kit 松手到 onMoved → getTree 回填之间的间隙让 UI 看起来「没动」。
      setTree((prev) => moveNodeInTree(prev, id, parentId, index));
    },
    [isExtension]
  );

  return {
    tree,
    loading,
    error,
    refresh,
    moveBookmark
  };
}
