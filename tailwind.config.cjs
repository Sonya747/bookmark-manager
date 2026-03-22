/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'media',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        app: {
          /** 页面背景 */
          bg: 'rgb(var(--app-bg) / <alpha-value>)',
          /** 卡片 / 顶栏等主表面 */
          card: 'rgb(var(--app-card) / <alpha-value>)',
          /** 标注、强调、拖拽高亮 */
          accent: 'rgb(var(--app-accent) / <alpha-value>)',
          /** 主标题 */
          title: 'rgb(var(--app-title) / <alpha-value>)',
          /** 正文 */
          fg: 'rgb(var(--app-fg) / <alpha-value>)',
          /** 边框、分割线 */
          border: 'rgb(var(--app-border) / <alpha-value>)',
        },
      },
    },
  },
  plugins: [],
};
