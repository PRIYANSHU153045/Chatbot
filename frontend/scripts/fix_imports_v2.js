import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, '../src');

// Maps the simple alias/name to its new actual location relative to src
const targetMap = {
  'AuthContext': 'modules/auth/contexts/AuthContext.jsx',
  'ThemeContext': 'common/contexts/ThemeContext.jsx',
  'ProtectedRoute': 'common/components/ProtectedRoute.jsx',
  'Sidebar': 'common/components/Sidebar.jsx',
  'Header': 'common/components/Header.jsx',
  'ChatWindow': 'modules/chatbot/components/ChatWindow.jsx',
  'MessageBubble': 'modules/chatbot/components/MessageBubble.jsx',
  'RulesManager': 'modules/admin/components/RulesManager.jsx',
  'LoginPage': 'modules/auth/pages/LoginPage.jsx',
  'ChatPage': 'modules/chatbot/pages/ChatPage.jsx',
  'AdminDashboard': 'modules/admin/pages/AdminDashboard.jsx',
  'KnowledgeBasePage': 'modules/admin/pages/KnowledgeBasePage.jsx',
  'TicketsPage': 'modules/tickets/pages/TicketsPage.jsx',
  'RosterPage': 'modules/roaster/pages/RosterPage.jsx',
  'RunbooksPage': 'modules/automation/pages/RunbooksPage.jsx',
  'AutomationPage': 'modules/automation/pages/AutomationPage.jsx'
};

function getRelativeImport(fromFile, toFile) {
  const fromDir = path.dirname(path.join(SRC_DIR, fromFile));
  const toPath = path.join(SRC_DIR, toFile);
  let rel = path.relative(fromDir, toPath).replace(/\\/g, '/');
  if (!rel.startsWith('.')) {
    rel = './' + rel;
  }
  return rel;
}

function getAllJsxFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllJsxFiles(fullPath, fileList);
    } else if (fullPath.endsWith('.jsx') || fullPath.endsWith('.js')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
}

const allFiles = getAllJsxFiles(SRC_DIR);

for (const f of allFiles) {
  const relFile = path.relative(SRC_DIR, f).replace(/\\/g, '/');
  let content = fs.readFileSync(f, 'utf8');
  let changed = false;

  content = content.replace(/(import\s+.*?from\s+['"])(.*?)(['"])/g, (match, prefix, importPath, suffix) => {
    if (!importPath.startsWith('.')) return match;
    
    // We look at the base name of whatever was trying to be imported. E.g. "../contexts/AuthContext" -> "AuthContext"
    const baseName = path.basename(importPath).replace(/\.jsx?$/, '');
    
    if (targetMap[baseName]) {
      const newTarget = targetMap[baseName];
      // compute what the import *should* be right now
      let newImport = getRelativeImport(relFile, newTarget);
      newImport = newImport.replace(/\.jsx$/, '');
      if (newImport !== importPath) {
        changed = true;
        return prefix + newImport + suffix;
      }
    }
    return match;
  });

  if (changed) {
    fs.writeFileSync(f, content, 'utf8');
  }
}
console.log("Fixed deep relative imports.");
