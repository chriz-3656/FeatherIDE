/**
 * Feather IDE Context Collector - Gathers current workspace, editor, and file context for AI Agent
 */
export class ContextCollector {
  constructor(tabManager, editorManager, rootPath) {
    this.tabManager = tabManager;
    this.editorManager = editorManager;
    this.rootPath = rootPath;
  }

  updateRootPath(path) {
    this.rootPath = path;
  }

  collectContext() {
    const activeTab = this.tabManager ? this.tabManager.getActiveTab() : null;
    const activeContent = this.editorManager ? this.editorManager.getValue() : '';

    const openTabs = this.tabManager ? this.tabManager.tabs.map(t => ({
      path: t.path,
      name: t.name,
      language: t.language,
      isDirty: t.isDirty
    })) : [];

    return {
      workspaceRoot: this.rootPath || '',
      activeFile: activeTab ? {
        path: activeTab.path,
        name: activeTab.name,
        language: activeTab.language,
        content: activeContent
      } : null,
      openFiles: openTabs,
      timestamp: new Date().toISOString()
    };
  }

  formatContextPrompt(userPrompt) {
    const ctx = this.collectContext();
    let formatted = `[WORKSPACE CONTEXT]\n`;
    formatted += `Workspace Root: ${ctx.workspaceRoot || 'None'}\n`;
    
    if (ctx.activeFile) {
      formatted += `Active File: ${ctx.activeFile.path} (${ctx.activeFile.language})\n`;
      formatted += '```' + ctx.activeFile.language + '\n' + ctx.activeFile.content + '\n```\n\n';
    }
    
    formatted += `[USER INSTRUCTION]\n${userPrompt}\n`;
    return formatted;
  }
}
