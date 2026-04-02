const fs = require('fs');
const path = require('path');
const dirs = [
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/screens',
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/components',
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/components/auth'
];

function fixFile(file) {
  if (!fs.statSync(file).isFile() || !file.endsWith('.js')) return;
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;
  
  const regex = /import\s*\{([\s\S]*?)\}\s*from\s*"(\.\.\/)*utils\/constants"\s*;/g;
  content = content.replace(regex, (match, g1, g2) => {
    let vars = g1.split(',').map(s=>s.trim()).filter(Boolean);
    let originalLen = vars.length;
    vars = vars.filter(v => !v.includes('colors.'));
    
    if (vars.length === 0) {
      changed = true;
      return ''; // remove entirely if empty
    }
    if (vars.length !== originalLen) changed = true;
    
    let p = g2 ? `"${g2}utils/constants"` : '"../utils/constants"';
    return `import { ${vars.join(', ')} } from ${p};`;
  });
  
  if (changed) {
     fs.writeFileSync(file, content);
     console.log('Fixed', file);
  }
}

dirs.forEach(d => fs.readdirSync(d).forEach(f => fixFile(path.join(d, f))));
console.log('Done fixing syntax errors');
