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
 * Uses asExternalUri to properly handle local and remote workspaces
 */
export async function convertToFileUri(uri: vscode.Uri): Promise<vscode.Uri> {
  // Use VSCode's API to get an externally resolvable URI
  // This handles file:// protocol properly for Simple Browser
  return vscode.env.asExternalUri(uri);
}
