import { describe, it, expect } from 'vitest';
import { DiffEngine } from './diff_engine.js';

describe('DiffEngine.extractFileEdits', () => {
  it('should extract explicit FILE: markers', () => {
    const response = `Here is the update:

FILE: src/main.js
\`\`\`javascript
export function hello() {
  return 'world';
}
\`\`\`

Review the changes above.`;

    const edits = DiffEngine.extractFileEdits(response);

    expect(edits).toHaveLength(1);
    expect(edits[0].filePath).toBe('src/main.js');
    expect(edits[0].proposedContent).toContain("export function hello()");
    expect(edits[0].isExplicit).toBe(true);
  });

  it('should extract multiple FILE: markers', () => {
    const response = `
FILE: src/a.js
\`\`\`javascript
const a = 1;
\`\`\`

FILE: src/b.js
\`\`\`javascript
const b = 2;
\`\`\`
`;

    const edits = DiffEngine.extractFileEdits(response);
    expect(edits).toHaveLength(2);
    expect(edits[0].filePath).toBe('src/a.js');
    expect(edits[1].filePath).toBe('src/b.js');
  });

  it('should fall back to single code block when no FILE: markers', () => {
    const response = `
Here is the updated code:

\`\`\`javascript
const x = 1;
\`\`\`
`;

    const edits = DiffEngine.extractFileEdits(response, 'fallback.js');
    expect(edits).toHaveLength(1);
    expect(edits[0].filePath).toBe('fallback.js');
    expect(edits[0].isExplicit).toBe(false);
  });

  it('should return empty array when no code blocks found', () => {
    const edits = DiffEngine.extractFileEdits('Just some plain text, no code here.');
    expect(edits).toHaveLength(0);
  });
});

describe('DiffEngine.computeLineDiff', () => {
  it('should detect unchanged lines', () => {
    const diff = DiffEngine.computeLineDiff('line1\nline2', 'line1\nline2');
    expect(diff).toEqual([
      { type: 'unchanged', lineNum: 1, content: 'line1' },
      { type: 'unchanged', lineNum: 2, content: 'line2' }
    ]);
  });

  it('should detect added lines', () => {
    const diff = DiffEngine.computeLineDiff('line1', 'line1\nline2');
    expect(diff).toEqual([
      { type: 'unchanged', lineNum: 1, content: 'line1' },
      { type: 'added', lineNum: 2, content: 'line2' }
    ]);
  });

  it('should detect removed lines', () => {
    const diff = DiffEngine.computeLineDiff('line1\nline2', 'line1');
    expect(diff).toEqual([
      { type: 'unchanged', lineNum: 1, content: 'line1' },
      { type: 'removed', lineNum: 2, content: 'line2' }
    ]);
  });

  it('should detect modified lines', () => {
    const diff = DiffEngine.computeLineDiff('old', 'new');
    expect(diff).toEqual([
      { type: 'removed', lineNum: 1, content: 'old' },
      { type: 'added', lineNum: 1, content: 'new' }
    ]);
  });

  it('should handle empty inputs', () => {
    const diff = DiffEngine.computeLineDiff('', '');
    expect(diff).toEqual([
      { type: 'unchanged', lineNum: 1, content: '' }
    ]);
  });

  it('should handle null/undefined inputs', () => {
    const diff = DiffEngine.computeLineDiff(null, null);
    // null coerces to empty string, producing one unchanged empty line
    expect(diff).toEqual([
      { type: 'unchanged', lineNum: 1, content: '' }
    ]);
  });
});
