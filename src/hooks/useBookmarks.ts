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
  // 2. 环境判断
  const isExtension = typeof chrome !== 'undefined' && chrome.bookmarks;


  // const fetchTree = useCallback(() => {
  //   setLoading(true);
  //   setError(null);

  //   try {
  //     chrome.bookmarks.getTree((nodes) => {
  //       const lastError = chrome.runtime.lastError;
  //       if (lastError) {
  //         setError(lastError.message ?? 'Unknown error');
  //         setLoading(false);
  //         return;
  //       }
  //       setTree(getRootTree(nodes));
  //       setLoading(false);
  //     });
  //   } catch (e: any) {
  //     setError(e?.message ?? String(e));
  //     setLoading(false);
  //   }
  // }, []);

  const fetchTree = useCallback((options?: { background?: boolean }) => {
    const background = options?.background === true;
    if (!background) {
      setLoading(true);
    }
    setError(null);

    // 1. 定义测试数据 (模拟 chrome.bookmarks.getTree 的返回结构)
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
      // --- 开发/测试环境逻辑 ---
      if (!background) {
        console.warn('当前不在插件环境，正在加载 Mock 测试数据...');
      }

      const delay = background ? 0 : 600;
      const timer = setTimeout(() => {
        setTree(getRootTree(MOCK_DATA));
        if (!background) {
          console.log('MOCK_DATA', getRootTree(MOCK_DATA));
        }
        setLoading(false);
      }, delay);

      return () => clearTimeout(timer);
    }

    // --- 真实插件环境逻辑 ---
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
  }, [getRootTree]);
  const refresh = useCallback(() => {
    fetchTree();
  }, [fetchTree]);

  useEffect(() => {
    fetchTree();

    const handleChange = () => {
      fetchTree({ background: true });
    };

    if (!isExtension) return;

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

