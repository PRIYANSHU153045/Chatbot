import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, '../src');

// Define frontend architecture map to find missing extensions
const mapping = {
  // Common Layer
  'common/components/Header.jsx': 'common/components/Header.jsx',
  'common/components/Sidebar.jsx': 'common/components/Sidebar.jsx',
  'common/components/ProtectedRoute.jsx': 'common/components/ProtectedRoute.jsx',
  'common/contexts/ThemeContext.jsx': 'common/contexts/ThemeContext.jsx',

  // Modules: Auth
  'modules/auth/pages/LoginPage.jsx': 'modules/auth/pages/LoginPage.jsx',
  'modules/auth/contexts/AuthContext.jsx': 'modules/auth/contexts/AuthContext.jsx',

  // Modules: Chatbot
  'modules/chatbot/pages/ChatPage.jsx': 'modules/chatbot/pages/ChatPage.jsx',
  'modules/chatbot/components/ChatWindow.jsx': 'modules/chatbot/components/ChatWindow.jsx',
  'modules/chatbot/components/MessageBubble.jsx': 'modules/chatbot/components/MessageBubble.jsx',

  // Modules: Admin
  'modules/admin/pages/AdminDashboard.jsx': 'modules/admin/pages/AdminDashboard.jsx',
  'modules/admin/pages/KnowledgeBasePage.jsx': 'modules/admin/pages/KnowledgeBasePage.jsx',
  'modules/admin/components/RulesManager.jsx': 'modules/admin/components/RulesManager.jsx',

  // Modules: Roaster
  'modules/roaster/pages/RosterPage.jsx': 'modules/roaster/pages/RosterPage.jsx',

  // Modules: Automation
  'modules/automation/pages/AutomationPage.jsx': 'modules/automation/pages/AutomationPage.jsx',
  'modules/automation/pages/RunbooksPage.jsx': 'modules/automation/pages/RunbooksPage.jsx',

  // Modules: Tickets
  'modules/tickets/pages/TicketsPage.jsx': 'modules/tickets/pages/TicketsPage.jsx'
};

const knownOldPathsWithoutExt = {
  'contexts/AuthContext': 'modules/auth/contexts/AuthContext.jsx',
  'contexts/ThemeContext': 'common/contexts/ThemeContext.jsx',
  'components/ProtectedRoute': 'common/components/ProtectedRoute.jsx',
  'components/Sidebar': 'common/components/Sidebar.jsx',
  'components/Header': 'common/components/Header.jsx',
  'components/ChatWindow': 'modules/chatbot/components/ChatWindow.jsx',
  'components/MessageBubble': 'modules/chatbot/components/MessageBubble.jsx',
  'components/RulesManager': 'modules/admin/components/RulesManager.jsx',
  'pages/LoginPage': 'modules/auth/pages/LoginPage.jsx',
  'pages/ChatPage': 'modules/chatbot/pages/ChatPage.jsx',
  'pages/AdminDashboard': 'modules/admin/pages/AdminDashboard.jsx',
  'pages/KnowledgeBasePage': 'modules/admin/pages/KnowledgeBasePage.jsx',
  'pages/TicketsPage': 'modules/tickets/pages/TicketsPage.jsx',
  'pages/RosterPage': 'modules/roaster/pages/RosterPage.jsx',
  'pages/RunbooksPage': 'modules/automation/pages/RunbooksPage.jsx',
  'pages/AutomationPage': 'modules/automation/pages/AutomationPage.jsx',
  
  // Previous relative paths might have been like '../components/Sidebar'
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
    
    // Resolve absolute path from SRC_DIR of what was imported
    const absImportPath = path.resolve(path.dirname(f), importPath);
    let relativeToSrcOrigin = path.relative(SRC_DIR, absImportPath).replace(/\\/g, '/');
    
    // If it's one of the known missing extension paths
    if (knownOldPathsWithoutExt[relativeToSrcOrigin]) {
      const newTarget = knownOldPathsWithoutExt[relativeToSrcOrigin];
      let newImport = getRelativeImport(relFile, newTarget);
      // Remove .jsx extension for modern react look if desired, or keep it.
      newImport = newImport.replace(/\.jsx$/, '');
      changed = true;
      return prefix + newImport + suffix;
    }
    return match;
  });

  if (changed) {
    fs.writeFileSync(f, content, 'utf8');
  }
}

// Special fix for App.jsx CSS import which may have been missed if it was already updated previously
const appJsxPath = path.join(SRC_DIR, 'App.jsx');
if (fs.existsSync(appJsxPath)) {
  let appCont = fs.readFileSync(appJsxPath, 'utf8');
  appCont = appCont.replace(/import\s+['"]\.\/styles\/global\/index\.css['"];/, ''); 
  // Add it correctly if missed
  if (!appCont.includes('styles/global/index.css')) {
     appCont = "import './styles/global/index.css';\n" + appCont;
  }
  fs.writeFileSync(appJsxPath, appCont);
}

console.log('Extensions Patched.');
