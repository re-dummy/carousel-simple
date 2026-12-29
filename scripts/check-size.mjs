import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const size = gzipSync(readFileSync('dist/index.js')).length;
console.log(`dist/index.js gzip: ${size} bytes (limit 4608)`);
if (size > 4608) process.exit(1);
