import * as vscode from 'vscode';
import { registerOpenInBrowserCommand } from './commands/openInBrowser';

/**
 * Extension activation handler
 * Called when the extension is activated (onLanguage:html)
 */
export function activate(context: vscode.ExtensionContext): void {
  console.log('Simple Browser Caller extension is now active');

  // Register all commands
  registerOpenInBrowserCommand(context);
}

/**
 * Extension deactivation handler
 * Called when the extension is deactivated
 */
export function deactivate(): void {
  console.log('Simple Browser Caller extension is now deactivated');
}
