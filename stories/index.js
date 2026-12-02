// 剧本清单：服务器从这里拿剧本，不在服务器代码里写剧本名。
// assets：允许被网页读取的素材目录（只放图片和音乐；source/docs 里有密封的汤底，绝不能放出去）。
// generated/ch3-art 是从第三章原型里取出的配图（tools/extract-art 生成）。

import sanxiongdi from './sanxiongdi/story.js';
import sanxiongdiText from './sanxiongdi/text.js';

export const STORIES = [
  { story: sanxiongdi, text: sanxiongdiText, dir: new URL('./sanxiongdi/', import.meta.url), assets: ['source/images/', 'source/bgm/', 'generated/ch3-art/'] },
];
