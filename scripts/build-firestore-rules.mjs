import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sourcePath = join(root, 'firestore.rules.src');
const outputPath = join(root, 'firestore.rules');

const source = readFileSync(sourcePath, 'utf8');
const compact = source
  .split('\n')
  .filter((line) => !/^\s*\/\//.test(line))
  .map((line) => line.trim())
  .filter((line) => line.length > 0)
  .join('\n') + '\n';

writeFileSync(outputPath, compact);
console.log(
  `firestore.rules generado: ${Buffer.byteLength(compact)} bytes ` +
  `(fuente: ${Buffer.byteLength(source)} bytes; esto no mide el tamaño compilado de Firebase)`
);
