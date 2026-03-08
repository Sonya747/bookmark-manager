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

export function useBookmarks(): UseBookmarksResult {
  const [tree, setTree] = useState<BookmarkNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTree = useCallback(() => {
    setLoading(true);
    setError(null);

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
  }, []);

  const refresh = useCallback(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    fetchTree();

    const handleChange = () => {
      fetchTree();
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
  }, [fetchTree]);

  const moveBookmark = useCallback(
    async (id: string, parentId: string, index: number) => {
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
      // 变更后通过 onMoved 监听触发 fetchTree 保证同步
    },
    []
  );

  return {
    tree,
    loading,
    error,
    refresh,
    moveBookmark
  };
}

