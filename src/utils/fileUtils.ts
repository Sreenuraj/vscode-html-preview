import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Supported HTML file extensions (case-insensitive)
 */
const HTML_EXTENSIONS = ['.html', '.htm'];

/**
 * Check if a URI points to an HTML file
 * Case-insensitive extension check (FR-003)
 */
export function isHtmlFile(uri: vscode.Uri): boolean {
  if (!uri) {
    return false;
  }

  const ext = path.extname(uri.fsPath).toLowerCase();
  return HTML_EXTENSIONS.includes(ext);
}

/**
 * Convert a VSCode URI to a file:// URI string
 * Handles both local and remote (SSH, Containers, WSL) workspaces
 */
export function convertToFileUri(uri: vscode.Uri): vscode.Uri {
  // If it's already a file:// URI, return as-is
  if (uri.scheme === 'file') {
    return uri;
  }

  // For remote workspaces, VSCode handles the mapping
  // The simpleBrowser.show command accepts the URI directly
  return uri;
}
