import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const SRC_DIR = path.join(__dirname, '../src');

// Define the architecture
const mapping = {
  // Common
  'db.js': 'common/database/db.js',
  'middleware/auth.js': 'common/middleware/auth.js',
  'services/awsService.js': 'common/services/awsService.js',
  'services/memoryService.js': 'common/services/memoryService.js',

  // Auth Module
  'routes/auth.js': 'modules/auth/routes/auth.js',

  // Chatbot Module
  'routes/chat.js': 'modules/chatbot/routes/chat.js',
  'services/llmService.js': 'modules/chatbot/services/llmService.js',
  'services/intentService.js': 'modules/chatbot/services/intentService.js',
  'services/promptService.js': 'modules/chatbot/services/promptService.js',

  // Admin & Knowledge Module
  'routes/admin.js': 'modules/admin/routes/admin.js',
  'routes/documents.js': 'modules/admin/routes/documents.js',
  'routes/ingest.js': 'modules/admin/routes/ingest.js',
  'routes/knowledge.js': 'modules/admin/routes/knowledge.js',
  'services/knowledgeService.js': 'modules/admin/services/knowledgeService.js',
  'services/embeddingService.js': 'modules/admin/services/embeddingService.js',
  'services/vectorSearchService.js': 'modules/admin/services/vectorSearchService.js',

  // Tickets Module
  'routes/tickets.js': 'modules/tickets/routes/tickets.js',
  'services/jiraService.js': 'modules/tickets/services/jiraService.js',

  // Roster Module
  'routes/roster.js': 'modules/roster/routes/roster.js',
  'services/rosterService.js': 'modules/roster/services/rosterService.js',

  // Automation Module
  'routes/automation.js': 'modules/automation/routes/automation.js',

  // Root keep
  'index.js': 'index.js',
  'migrate_kb.js': 'migrate_kb.js',
  'migrate_now.js': 'migrate_now.js'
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
// Add remaining requested structural folders
const extraModules = ['rca', 'dashboard', 'settings', 'notifications'];
const moduleFolders = ['controllers', 'routes', 'services', 'repositories', 'validations', 'models', 'helpers', 'sockets'];
for (const mod of [...new Set([...Object.values(mapping).map(p => p.split('/')[1]), ...extraModules])]) {
  if (mod && mod !== 'common' && !mod.endsWith('.js')) {
    for (const folder of moduleFolders) {
      dirsToCreate.add(path.join(SRC_DIR, 'modules', mod, folder));
    }
  }
}

for (const dir of dirsToCreate) {
  fs.mkdirSync(dir, { recursive: true });
}

// Helper: Get all js files recursively in SRC_DIR
function getAllJsFiles(dir, fileList = []) {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const fullPath = path.join(dir, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllJsFiles(fullPath, fileList);
    } else if (fullPath.endsWith('.js')) {
      fileList.push(fullPath);
    }
  }
  return fileList;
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

  // Regex to match imports: import ... from './path.js' or require('./path.js')
  // It handles relative paths. We check if the parsed path maps to something in our mapping.
  content = content.replace(/(import\s+.*?from\s+['"])(.*?)(['"])/g, (match, prefix, importPath, suffix) => {
    if (!importPath.startsWith('.')) return match; // ignore node_modules
    
    const absImportPath = path.resolve(path.dirname(path.join(SRC_DIR, oldP)), importPath);
    const relativeToSrcOrigin = path.relative(SRC_DIR, absImportPath).replace(/\\/g, '/');
    
    if (oldToNew.has(relativeToSrcOrigin)) {
      const newTarget = oldToNew.get(relativeToSrcOrigin);
      const newImport = getRelativeImport(newP, newTarget);
      return prefix + newImport + suffix;
    }
    return match;
  });

  // Handle dynamic imports or internal pathing if needed
  fileContents[oldP] = content;
}

// Write to new locations and delete old
for (const [oldP, newP] of Object.entries(mapping)) {
  if (!fileContents[oldP]) continue;
  const fullNewPath = path.join(SRC_DIR, newP);
  fs.writeFileSync(fullNewPath, fileContents[oldP], 'utf8');
  
  if (oldP !== newP) {
    fs.unlinkSync(path.join(SRC_DIR, oldP));
  }
}

// Clean up empty old directories
const oldDirs = ['routes', 'services', 'middleware'];
for (const dir of oldDirs) {
  const fullP = path.join(SRC_DIR, dir);
  if (fs.existsSync(fullP)) {
    try { fs.rmSync(fullP, { recursive: true, force: true }); } catch(e){}
  }
}

console.log('Backend Refactoring Complete.');
