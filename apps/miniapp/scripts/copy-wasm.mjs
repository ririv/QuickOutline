import { copyFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';

const projectRoot = resolve(import.meta.dirname, '..');
const source = resolve(
  projectRoot,
  'rust/target/wasm32-unknown-unknown/release/quickoutline_miniapp_wasm.wasm',
);
const outputDirectory = resolve(projectRoot, 'src/wasm');
const output = resolve(outputDirectory, 'quickoutline_miniapp_wasm_abi1.wasm');

await mkdir(outputDirectory, { recursive: true });
await copyFile(source, output);
