# 我的书签 - 新标签页书签管理器

一个使用 React 18 + TypeScript + Vite + Tailwind CSS + dnd-kit 构建的 Chrome 扩展，接管浏览器新标签页，提供纯粹的拖拽式书签管理体验。
<img width="1256" height="750" alt="image" src="https://github.com/user-attachments/assets/00a5757e-1a17-41ca-9d5f-b2a0bc8497dc" />

## 技术栈

- React 18
- TypeScript
- Vite
- Tailwind CSS
- dnd-kit（@dnd-kit/core, @dnd-kit/sortable, @dnd-kit/utilities）
- Chrome Extension Manifest V3

## 开发与构建

安装依赖：

```bash
npm install
```

本地开发（普通网页模式预览 UI）：

```bash
npm run dev
```

构建扩展：

```bash
npm run build
```

构建产物位于 `dist/` 目录。

## 在 Chrome 中加载扩展

1. 运行 `npm run build` 生成 `dist` 目录。
2. 打开 `chrome://extensions/`。
3. 开启右上角「开发者模式」。
4. 点击「加载已解压的扩展程序」，选择项目中的 `dist` 目录。
5. 新建一个标签页，即可看到新标签页被 React 书签管理器接管。

## 功能概览

- 从 `chrome.bookmarks.getTree()` 加载完整书签树，递归渲染。
- 支持文件夹与书签条目的同层级排序与跨层级拖拽（拖入其他文件夹）。
- 拖拽结束时通过 `chrome.bookmarks.move(id, { parentId, index })` 同步到浏览器书签。
- 通过 `chrome.bookmarks.onCreated/onRemoved/onChanged/onMoved` 监听浏览器侧操作，自动刷新 React 状态，确保数据一致。
- 使用 `chrome-extension://<id>/_favicon/?pageUrl={url}&size=16` 渲染书签 favicon，文件夹使用 SVG 图标。

