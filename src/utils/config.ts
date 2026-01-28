import * as vscode from 'vscode';

/**
 * Configuration keys
 */
const CONFIG_SECTION = 'simpleBrowserCaller';

/**
 * Check if the extension is enabled
 */
export function isExtensionEnabled(): boolean {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  return config.get<boolean>('enabled', true);
}

/**
 * Get preserve focus setting
 */
export function getPreserveFocus(): boolean {
  const config = vscode.workspace.getConfiguration(CONFIG_SECTION);
  return config.get<boolean>('preserveFocus', false);
}

/**
 * Listen for configuration changes
 */
export function onConfigurationChange(
  callback: (event: vscode.ConfigurationChangeEvent) => void
): vscode.Disposable {
  return vscode.workspace.onDidChangeConfiguration((event) => {
    if (event.affectsConfiguration(CONFIG_SECTION)) {
      callback(event);
    }
  });
}
