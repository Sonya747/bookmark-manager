import React from 'react';
import { useBookmarks } from './hooks/useBookmarks';
import { BookmarkGrid } from './components/BookMarkTree/BookmarkTree';
import Shortcuts from './components/Shortcuts';

const App: React.FC = () => {
  const { tree, loading, error, moveBookmark } = useBookmarks();

  return (
    <div className="min-h-screen dark:bg-slate-950 text-slate-50 flex flex-col">
      <header className="px-8 pt-6 pb-4 border-b border-slate-800 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">我的书签</h1>
        <span className="text-xs text-slate-400">
          拖拽书签和文件夹进行排序和移动
        </span>
      </header>

      <main className="flex flex-col flex-1 overflow-auto px-6 py-4">
        <div>
          <Shortcuts />
        </div>
        <div className="flex-1">
          {loading && (
            <div className="text-slate-400 text-sm">正在加载书签…</div>
          )}
          {error && (
            <div className="text-red-400 text-sm">加载书签失败：{error}</div>
          )}
          {!loading && !error && tree && tree.length > 0 && (
            <BookmarkGrid tree={tree} onMove={moveBookmark} />
          )}
        </div>
      </main>
    </div>
  );
};

export default App;

