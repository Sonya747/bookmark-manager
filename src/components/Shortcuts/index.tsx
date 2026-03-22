import React, { useEffect, useState } from 'react';

interface TopSite {
  title: string;
  url: string;
}

const Shortcuts: React.FC = () => {
  const [sites, setSites] = useState<TopSite[]>([]);
  const isExtension = typeof chrome !== 'undefined' && chrome.bookmarks;


  useEffect(() => {
    if (window.chrome && chrome.topSites) {
      chrome.topSites.get((data) => {
        // 通常取前 8 或 10 个，模拟原生布局
        setSites(data.slice(0, 10));
      });
    } else {
      // 开发环境 Mock 数据
      setSites([
        { title: 'Google', url: 'https://google.com' },
        { title: 'GitHub', url: 'https://github.com' },
        { title: 'Bilibili', url: 'https://bilibili.com' },
      ]);
    }
  }, []);

  // 构建获取 Favicon 的特殊 URL
  const getFaviconUrl = (url: string) => {
    return isExtension ? `chrome-extension://${chrome.runtime?.id}/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32` : '';
  };

  return (
    <div className="grid grid-cols-5 gap-6 p-8 max-w-4xl mx-auto">
      {sites.map((site, index) => (
        <a
          key={index}
          href={site.url}
          className="group flex flex-col items-center space-y-2 no-underline"
        >
          {/* 圆形图标容器 */}
          <div className="w-12 h-12 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center group-hover:bg-gray-200 dark:group-hover:bg-zinc-700 transition-colors">
            <img
              src={getFaviconUrl(site.url)}
              alt=""
              className="w-6 h-6"
              onError={(e) => (e.currentTarget.src = 'https://www.google.com/s2/favicons?sz=32&domain=' + site.url)}
            />
          </div>
          {/* 标题 */}
          <span className="text-xs text-gray-700 dark:text-zinc-300 w-20 truncate text-center">
            {site.title}
          </span>
        </a>
      ))}
      
      {/* “添加快捷方式” 按钮示例 */}
      <button className="group flex flex-col items-center space-y-2">
        <div className="w-12 h-12 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center group-hover:bg-gray-200 dark:group-hover:bg-zinc-700">
          <span className="text-xl font-light">+</span>
        </div>
        <span className="text-xs text-gray-700 dark:text-zinc-300">添加快捷方式</span>
      </button>
    </div>
  );
};

export default Shortcuts;