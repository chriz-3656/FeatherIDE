/**
 * Feather IDE Diff Engine - Parses AI proposed file edits and generates diff views for user approval
 */
export class DiffEngine {
  /**
   * Extract code blocks or file edit markers from AI Markdown output
   */
  static extractFileEdits(aiMarkdownResponse, defaultPath = null) {
    const edits = [];
    
    // Pattern 1: Explicit File Marker: FILE: path/to/file.ext followed by codeblock
    const fileMarkerRegex = /(?:FILE|File):\s*([^\n\r]+)[\r\n]+```(?:\w+)?[\r\n]+([\s\S]*?)```/gi;
    let match;
    while ((match = fileMarkerRegex.exec(aiMarkdownResponse)) !== null) {
      edits.push({
        filePath: match[1].trim(),
        proposedContent: match[2],
        isExplicit: true
      });
    }

    // Pattern 2: Single code block fallback if active file exists and no explicit markers found
    if (edits.length === 0 && defaultPath) {
      const genericBlockRegex = /```(?:\w+)?[\r\n]+([\s\S]*?)```/gi;
      let singleMatch = genericBlockRegex.exec(aiMarkdownResponse);
      if (singleMatch) {
        edits.push({
          filePath: defaultPath,
          proposedContent: singleMatch[1],
          isExplicit: false
        });
      }
    }

    return edits;
  }

  /**
   * Compute simple line-by-line diff between original and proposed content
   */
  static computeLineDiff(originalContent, proposedContent) {
    const origLines = (originalContent || '').split('\n');
    const propLines = (proposedContent || '').split('\n');
    
    const diff = [];
    const maxLen = Math.max(origLines.length, propLines.length);

    for (let i = 0; i < maxLen; i++) {
      const orig = origLines[i];
      const prop = propLines[i];

      if (orig === prop) {
        diff.push({ type: 'unchanged', lineNum: i + 1, content: orig });
      } else {
        if (orig !== undefined) {
          diff.push({ type: 'removed', lineNum: i + 1, content: orig });
        }
        if (prop !== undefined) {
          diff.push({ type: 'added', lineNum: i + 1, content: prop });
        }
      }
    }

    return diff;
  }
}
