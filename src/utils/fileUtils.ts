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
 * Convert a VSCode URI to a resolvable URI for Simple Browser
 * Simple Browser can handle file:// URLs directly
 */
export function convertToFileUri(uri: vscode.Uri): vscode.Uri {
  // Simple Browser expects a file:// URL
  // Return the URI as-is since it's already a file:// URI
  return uri;
}
