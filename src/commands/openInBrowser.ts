import * as vscode from 'vscode';
import { isHtmlFile } from '../utils/fileUtils';
import { isExtensionEnabled, getPreserveFocus } from '../utils/config';
import { createHtmlPreview, loadHtmlContent } from '../webview/htmlPreview';

/**
 * Register the open in browser command
 */
export function registerOpenInBrowserCommand(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand(
    'simpleBrowserCaller.open',
    async (uri: vscode.Uri, uris: vscode.Uri[]) => {
      // Handle multiple file selection
      const filesToOpen = uris && uris.length > 0 ? uris : [uri];
      
      for (const fileUri of filesToOpen) {
        await openFileInBrowser(fileUri);
      }
    }
  );

  context.subscriptions.push(disposable);
}

/**
 * Open a single file in Webview Browser
 */
async function openFileInBrowser(uri: vscode.Uri): Promise<void> {
  try {
    // Check if extension is enabled
    if (!isExtensionEnabled()) {
      return;
    }

    // Validate URI
    if (!uri) {
      vscode.window.showErrorMessage('No file selected');
      return;
    }

    // Check if it's an HTML file
    if (!isHtmlFile(uri)) {
      vscode.window.showWarningMessage(
        'Simple Browser Caller: This file is not an HTML file'
      );
      return;
    }

    // Check if file exists
    try {
      await vscode.workspace.fs.stat(uri);
    } catch {
      vscode.window.showErrorMessage(
        `Simple Browser Caller: File does not exist: ${uri.fsPath}`
      );
      return;
    }

    // Create webview panel and load content
    const panel = createHtmlPreview(uri);
    await loadHtmlContent(panel, uri);

    // Handle preserve focus setting
    const preserveFocus = getPreserveFocus();
    if (!preserveFocus) {
      panel.reveal();
    }

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(
      `Simple Browser Caller: Failed to open file - ${errorMessage}`
    );
  }
}
