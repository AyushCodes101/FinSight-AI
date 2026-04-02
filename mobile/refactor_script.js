const fs = require('fs');
const path = require('path');

const srcDirs = [
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/screens',
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/components',
  'e:/Personal Projects/Native/FinSight-AI/mobile/src/components/auth'
];

const variables = {
  'SCREEN_BACKGROUND': 'colors.background',
  'SCREEN_BACKGROUND_ALT': 'colors.backgroundAlt',
  'CARD_BACKGROUND': 'colors.card',
  'CARD_BACKGROUND_SOFT': 'colors.cardSoft',
  'TEXT_PRIMARY': 'colors.textPrimary',
  'TEXT_SECONDARY': 'colors.textSecondary',
  'TEXT_MUTED': 'colors.textMuted',
  'BORDER_COLOR': 'colors.border',
  'ACCENT': 'colors.accent',
  'ACCENT_STRONG': 'colors.accentStrong',
  'ACCENT_SOFT': 'colors.accentSoft',
  'TEXT_ON_ACCENT': 'colors.textOnAccent',
  'DANGER': 'colors.danger',
  'SUCCESS': 'colors.success',
  'WARNING': 'colors.warning'
};

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  if (!content.includes('utils/constants')) return;
  if (!content.includes('ACCENT') && !content.includes('CARD_BACKGROUND')) return;
  
  // Replace imports with SAFE REGEX [^}]*?
  const importRegex = /import\s*\{([^}]*?)\}\s*from\s*"(\.\.\/)*utils\/constants"\s*;/g;
  let match;
  let hasReplacedImports = false;

  content = content.replace(importRegex, (matchStr, group1, group2) => {
    let importedVars = group1.split(',').map(s => s.trim()).filter(Boolean);
    let remainingVars = importedVars.filter(v => !variables[v]);
    
    let pathStr = group2 ? `"${group2}utils/constants"` : '"../utils/constants"';
    let contextPath = group2 ? `"${group2}context/ThemeContext"` : '"../context/ThemeContext"';
    
    let result = '';
    if (remainingVars.length > 0) {
      result += `import { ${remainingVars.join(', ')} } from ${pathStr};\n`;
    }
    result += `import { useAppTheme } from ${contextPath};`;
    hasReplacedImports = true;
    return result;
  });

  if (!hasReplacedImports) return;

  // Determine component format (React function component)
  const compRegex = /export (default )?(function|const) ([A-Z][a-zA-Z0-9_]*)\s*[=(]\s*([^)]*)\)?\s*(=>\s*)?\{/;
  const compMatch = compRegex.exec(content);
  
  if (compMatch) {
    const signature = compMatch[0];
    const signatureReplacement = `${signature}\n  const { colors } = useAppTheme();\n  const styles = React.useMemo(() => getStyles(colors), [colors]);\n`;
    content = content.replace(signature, signatureReplacement);
  }

  // Replace constants inside the file
  for (const [oldVar, newVar] of Object.entries(variables)) {
    const regex = new RegExp('\\b' + oldVar + '\\b', 'g');
    content = content.replace(regex, newVar);
  }

  // Replace Stylesheet.create
  content = content.replace(/const styles = StyleSheet\.create\(\{/g, 'const getStyles = (colors) => StyleSheet.create({');
  
  fs.writeFileSync(filePath, content);
  console.log('Refactored:', filePath);
}

function processDirectory(dirPath) {
  if (!fs.existsSync(dirPath)) return;
  const items = fs.readdirSync(dirPath);
  for (const item of items) {
    const fullPath = path.join(dirPath, item);
    if (!fs.statSync(fullPath).isDirectory() && fullPath.endsWith('.js') && !fullPath.includes('ScreenContainer.js') && !fullPath.includes('LoginScreen.js') && !fullPath.includes('ProfileScreen.js')) {
      processFile(fullPath);
    }
  }
}

srcDirs.forEach(processDirectory);
console.log('Done refactoring');
