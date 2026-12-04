// The player's guide: how to play, a floor-by-floor walkthrough, graded hints, the case file, endings.
// English at /, Chinese at /zh/. Built into dist/guide/ next to the game (see .github/workflows/pages.yml).
import { defineConfig } from 'vitepress';

const GAME = process.env.GAME_URL || 'https://yenyoong99.github.io/Midnight-Checkout/';

const en = [
  { text: 'Start here', items: [{ text: 'How to play', link: '/getting-started' }, { text: 'Controls', link: '/controls' }] },
  { text: 'Walkthrough', items: [
    { text: '4F Ballroom', link: '/walkthrough/ballroom' },
    { text: 'Room 313', link: '/walkthrough/room-313' },
    { text: 'Room 213', link: '/walkthrough/room-213' },
    { text: 'Lobby', link: '/walkthrough/lobby' },
    { text: 'B1 Archive', link: '/walkthrough/archive' },
  ] },
  { text: 'Help', items: [{ text: 'Hints (no spoilers first)', link: '/hints' }, { text: 'Ghosts', link: '/ghosts' }, { text: 'The case file', link: '/case-file' }, { text: 'Endings and achievements', link: '/endings' }] },
];
const zh = [
  { text: '从这里开始', items: [{ text: '怎么玩', link: '/zh/getting-started' }, { text: '操作', link: '/zh/controls' }] },
  { text: '逐层攻略', items: [
    { text: '4 楼宴会厅', link: '/zh/walkthrough/ballroom' },
    { text: '313 号房', link: '/zh/walkthrough/room-313' },
    { text: '213 号房', link: '/zh/walkthrough/room-213' },
    { text: '大堂', link: '/zh/walkthrough/lobby' },
    { text: 'B1 档案室', link: '/zh/walkthrough/archive' },
  ] },
  { text: '帮助', items: [{ text: '分级提示（先不剧透）', link: '/zh/hints' }, { text: '鬼魂', link: '/zh/ghosts' }, { text: '案件档案', link: '/zh/case-file' }, { text: '结局与成就', link: '/zh/endings' }] },
];

export default defineConfig({
  base: process.env.GUIDE_BASE || '/guide/',
  outDir: process.env.GUIDE_OUT || '../dist/guide',
  cleanUrls: false,
  title: 'Midnight Checkout · Guide',
  description: 'How to play Midnight Checkout: controls, walkthrough, hints, the case file and endings.',
  head: [
    ['meta', { name: 'theme-color', content: '#151319' }],
    ['link', { rel: 'icon', href: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Crect width='16' height='16' fill='%23151319'/%3E%3Crect x='4' y='2' width='8' height='12' fill='%23A8DBE8'/%3E%3C/svg%3E" }],
  ],
  appearance: 'dark',
  lastUpdated: false,
  locales: {
    root: {
      label: 'English', lang: 'en',
      themeConfig: {
        nav: [{ text: 'Play the game', link: GAME }, { text: 'Hints', link: '/hints' }],
        sidebar: en,
        outline: { label: 'On this page' },
      },
    },
    zh: {
      label: '中文', lang: 'zh-Hans', link: '/zh/',
      title: '午夜退房 · 指南', description: '《午夜退房》玩法说明：操作、逐层攻略、分级提示、案件档案和结局。',
      themeConfig: {
        nav: [{ text: '开始游戏', link: GAME }, { text: '提示', link: '/zh/hints' }],
        sidebar: zh,
        outline: { label: '本页内容' },
        docFooter: { prev: '上一页', next: '下一页' },
        darkModeSwitchLabel: '外观', sidebarMenuLabel: '目录', returnToTopLabel: '回到顶部', langMenuLabel: '语言',
      },
    },
  },
  themeConfig: {
    socialLinks: [{ icon: 'github', link: 'https://github.com/yenyoong99/Midnight-Checkout' }],
    search: { provider: 'local' },
  },
});
