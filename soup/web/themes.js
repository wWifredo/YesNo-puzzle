// 只使用卷宗上已公开的题名和幕次。自定义题包不会把标题拼进样式或路径。
const themes = new Map([
  ['十三号回光','coast'], ['请在昨天留言','phone'], ['两次抵达冬至','rail'],
  ['温室第零条','garden'], ['谢幕前请失明','stage']
]);
export const theme = story => themes.get(story.title) || 'paper';
export const chapter = story => story.pages?.length || 1;

const symbols = {
  coast:'M9 8h6l2 11H7zM8 8V5l4-3 4 3v3M3 4l2 1M19 5l2-1M2 21q3-3 6 0t6 0 7 0M12 13v2',
  phone:'M4 3l4-1 3 6-3 2q2 4 6 6l2-3 6 3-1 4Q19 23 14 21 5 17 3 9 2 5 4 3ZM14 3q6 0 7 7M14 7q3 0 3 3',
  rail:'M10 2h4M12 3v3M19 6l2 2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 9v5l4 1',
  garden:'M3 22l12-13M6 18C-1 5 15 6 21 2c0 8-2 21-15 16ZM11 13v-3M11 13h4',
  stage:'M2 9V5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6ZM15 6v2m0 3v2m0 3v2M6 12h5'
};

export function emblem(story) {
  const path = symbols[theme(story)];
  return path ? `<svg class="emblem" viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>` : '';
}
