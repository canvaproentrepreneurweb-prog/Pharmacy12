const fs = require('node:fs');
const names = require('./public-files.json');
fs.mkdirSync('dist', { recursive: true });
for (const name of names) fs.copyFileSync(name, 'dist/' + name);
