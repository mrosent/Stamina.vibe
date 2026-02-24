#!/usr/bin/env node
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const mdPath = path.join(root, 'instruction.md');
const jsPath = path.join(root, 'instruction.js');
const content = fs.readFileSync(mdPath, 'utf8');
const escaped = JSON.stringify(content);
const js = `// Content from instruction.md - run npm run sync:instruction after editing
export const instructionMarkdown = ${escaped};
`;
fs.writeFileSync(jsPath, js);
console.log('Synced instruction.md -> instruction.js');
