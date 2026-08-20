import { defineConfig, type UserConfigExport } from '@tarojs/cli';
import path from 'node:path';

const config: UserConfigExport = {
  projectName: 'quickoutline-miniapp',
  date: '2026-08-20',
  designWidth: 375,
  sourceRoot: 'src',
  outputRoot: 'dist',
  framework: 'react',
  compiler: 'webpack5',
  copy: {
    patterns: [
      {
        from: 'src/wasm/quickoutline_miniapp_wasm_abi1.wasm',
        to: 'dist/wasm/quickoutline_miniapp_wasm_abi1.wasm',
      },
      {
        from: 'src/workers',
        to: 'dist/workers',
      },
    ],
    options: {},
  },
  mini: {
    compile: {
      include: [
        path.resolve(__dirname, '../../../packages/document/outline-parser/src'),
        path.resolve(__dirname, '../node_modules/outline-parser/src'),
      ],
    },
  },
};

export default defineConfig(async () => config);
