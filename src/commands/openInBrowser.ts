import * as vscode from 'vscode';
import { isHtmlFile, convertToFileUri } from '../utils/fileUtils';
import { isExtensionEnabled } from '../utils/config';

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
        await openFileInSimpleBrowser(fileUri);
      }
    }
  );

  context.subscriptions.push(disposable);
}

/**
 * Open a single file in Simple Browser
 */
async function openFileInSimpleBrowser(uri: vscode.Uri): Promise<void> {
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

    // Convert to resolvable URI for Simple Browser
    const fileUri = await convertToFileUri(uri);
    
    // Get preserve focus setting
    const config = vscode.workspace.getConfiguration('simpleBrowserCaller');
    const preserveFocus = config.get<boolean>('preserveFocus', false);

    // Execute Simple Browser show command
    await vscode.commands.executeCommand(
      'simpleBrowser.show',
      fileUri.toString(),
      { preserveFocus }
    );

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    vscode.window.showErrorMessage(
      `Simple Browser Caller: Failed to open file - ${errorMessage}`
    );
  }
}
