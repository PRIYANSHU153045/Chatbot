import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, '../src');

// Define frontend architecture
const mapping = {
  // Styles
  'index.css': 'styles/global/index.css',
  'App.css': 'styles/global/App.css',

  // Common Layer
  'components/Header.jsx': 'common/components/Header.jsx',
  'components/Sidebar.jsx': 'common/components/Sidebar.jsx',
  'components/ProtectedRoute.jsx': 'common/components/ProtectedRoute.jsx',
  'contexts/ThemeContext.jsx': 'common/contexts/ThemeContext.jsx',

  // Modules: Auth
  'pages/LoginPage.jsx': 'modules/auth/pages/LoginPage.jsx',
  'contexts/AuthContext.jsx': 'modules/auth/contexts/AuthContext.jsx',

  // Modules: Chatbot
  'pages/ChatPage.jsx': 'modules/chatbot/pages/ChatPage.jsx',
  'components/ChatWindow.jsx': 'modules/chatbot/components/ChatWindow.jsx',
  'components/MessageBubble.jsx': 'modules/chatbot/components/MessageBubble.jsx',

  // Modules: Admin
  'pages/AdminDashboard.jsx': 'modules/admin/pages/AdminDashboard.jsx',
  'pages/KnowledgeBasePage.jsx': 'modules/admin/pages/KnowledgeBasePage.jsx',
  'components/RulesManager.jsx': 'modules/admin/components/RulesManager.jsx',

  // Modules: Roaster
  'pages/RosterPage.jsx': 'modules/roaster/pages/RosterPage.jsx',

  // Modules: Automation
  'pages/AutomationPage.jsx': 'modules/automation/pages/AutomationPage.jsx',
  'pages/RunbooksPage.jsx': 'modules/automation/pages/RunbooksPage.jsx',

  // Modules: Tickets
  'pages/TicketsPage.jsx': 'modules/tickets/pages/TicketsPage.jsx',

  // Keep Root
  'App.jsx': 'App.jsx',
  'main.jsx': 'main.jsx',
  'assets/react.svg': 'assets/react.svg'
};

const oldToNew = new Map();
for (const [oldP, newP] of Object.entries(mapping)) {
  oldToNew.set(oldP, newP);
}

// Function to calculate relative path from `from` to `to`
function getRelativeImport(fromFile, toFile) {
  const fromDir = path.dirname(path.join(SRC_DIR, fromFile));
  const toPath = path.join(SRC_DIR, toFile);
  let rel = path.relative(fromDir, toPath).replace(/\\/g, '/');
  if (!rel.startsWith('.')) {
    rel = './' + rel;
  }
  return rel;
}

// Scaffold directories
const dirsToCreate = new Set();
for (const newPath of Object.values(mapping)) {
  dirsToCreate.add(path.dirname(path.join(SRC_DIR, newPath)));
}
// Create requested backend extra structural folders
const extraModules = ['rca', 'dashboard', 'settings', 'notifications'];
const moduleFolders = ['api', 'pages', 'components', 'hooks', 'services', 'store', 'routes', 'utils', 'constants'];
const styleFolders = ['chatbot', 'rca', 'automation', 'roaster', 'dashboard', 'auth', 'admin', 'settings', 'notifications'];

for (const mod of [...new Set([...Object.values(mapping).filter(x => x.startsWith('modules/')).map(p => p.split('/')[1]), ...extraModules])]) {
  if (mod) {
    for (const folder of moduleFolders) {
      dirsToCreate.add(path.join(SRC_DIR, 'modules', mod, folder));
    }
  }
}

for (const sf of styleFolders) {
  dirsToCreate.add(path.join(SRC_DIR, 'styles', sf));
}

for (const dir of dirsToCreate) {
  fs.mkdirSync(dir, { recursive: true });
}

// Prepare file contents
const fileContents = {};
for (const oldP of Object.keys(mapping)) {
  const fullOldPath = path.join(SRC_DIR, oldP);
  if (fs.existsSync(fullOldPath)) {
    fileContents[oldP] = fs.readFileSync(fullOldPath, 'utf8');
  }
}

// Process imports in the content
for (const [oldP, newP] of Object.entries(mapping)) {
  if (!fileContents[oldP]) continue;
  let content = fileContents[oldP];

  // Regex to match imports: import ... from './path.jsx' or import './index.css'
  // Also regex to match standard CSS imports in components.
  content = content.replace(/(import\s+.*?from\s+['"])(.*?)(['"])/g, (match, prefix, importPath, suffix) => {
    if (!importPath.startsWith('.')) return match; // ignore node_modules
    
    const absImportPath = path.resolve(path.dirname(path.join(SRC_DIR, oldP)), importPath);
    let relativeToSrcOrigin = path.relative(SRC_DIR, absImportPath).replace(/\\/g, '/');
    
    if (oldToNew.has(relativeToSrcOrigin)) {
      const newTarget = oldToNew.get(relativeToSrcOrigin);
      const newImport = getRelativeImport(newP, newTarget);
      return prefix + newImport + suffix;
    }
    
    // Quick heuristic: if it imported './components/Header.jsx' without extension (if applicable, but our code usually has it)
    return match;
  });

  // Second pass for CSS side-effect imports: import './index.css'
  content = content.replace(/(import\s+['"])(.*?)(['"])/g, (match, prefix, importPath, suffix) => {
    if (!importPath.startsWith('.')) return match; 
    const absImportPath = path.resolve(path.dirname(path.join(SRC_DIR, oldP)), importPath);
    let relativeToSrcOrigin = path.relative(SRC_DIR, absImportPath).replace(/\\/g, '/');
    if (oldToNew.has(relativeToSrcOrigin)) {
      const newTarget = oldToNew.get(relativeToSrcOrigin);
      const newImport = getRelativeImport(newP, newTarget);
      return prefix + newImport + suffix;
    }
    return match;
  });

  fileContents[oldP] = content;
}

// Edge case: App.jsx might have routes. Ensure logic is safe.
// Write to new locations
for (const [oldP, newP] of Object.entries(mapping)) {
  if (!fileContents[oldP]) continue;
  const fullNewPath = path.join(SRC_DIR, newP);
  fs.writeFileSync(fullNewPath, fileContents[oldP], 'utf8');
  
  if (oldP !== newP) {
    try { fs.unlinkSync(path.join(SRC_DIR, oldP)); } catch(e){}
  }
}

// Clean up empty old directories
const oldDirs = ['components', 'contexts', 'pages'];
for (const dir of oldDirs) {
  const fullP = path.join(SRC_DIR, dir);
  if (fs.existsSync(fullP)) {
    try { fs.rmSync(fullP, { recursive: true, force: true }); } catch(e){}
  }
}

console.log('Frontend Refactoring Complete.');
