import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const appId = process.env.MINIAPP_APP_ID;
if (!appId) throw new Error('缺少环境变量 MINIAPP_APP_ID');

const config = {
  appid: appId,
  projectname: 'PDF整理助手',
  compileType: 'miniprogram',
  miniprogramRoot: 'dist/',
  setting: {
    es6: true,
    minified: true,
  },
};
const rootContents = `${JSON.stringify(config, null, 2)}\n`;
const distContents = `${JSON.stringify({ ...config, miniprogramRoot: './' }, null, 2)}\n`;

await Promise.all([
  writeFile(resolve(import.meta.dirname, '../project.config.json'), rootContents),
  writeFile(resolve(import.meta.dirname, '../dist/project.config.json'), distContents),
]);
