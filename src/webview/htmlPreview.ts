import * as vscode from 'vscode';
import * as path from 'path';

/**
 * HTML Preview Webview Provider
 * Manages Webview panels for displaying HTML files
 */

// Track active webview panels to avoid duplicates
const activePanels = new Map<string, vscode.WebviewPanel>();

/**
 * Create or show a webview panel for an HTML file
 */
export function createHtmlPreview(uri: vscode.Uri): vscode.WebviewPanel {
  const fileName = path.basename(uri.fsPath);
  const panelId = uri.toString();

  // Check if panel already exists for this file
  const existingPanel = activePanels.get(panelId);
  if (existingPanel) {
    existingPanel.reveal();
    return existingPanel;
  }

  // Create new webview panel with permissive CSP settings
  const panel = vscode.window.createWebviewPanel(
    'htmlPreview',
    `Preview: ${fileName}`,
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      enableFindWidget: true
    }
  );

  // Allow access to workspace folders AND the directory containing the HTML file
  // This is needed for files outside the workspace (e.g., in temp directories)
  const workspaceFolders = vscode.workspace.workspaceFolders || [];
  const fileDir = vscode.Uri.file(path.dirname(uri.fsPath));
  
  // Create a set of unique root URIs
  const rootUris = new Set<string>();
  
  // Add workspace folders
  workspaceFolders.forEach(folder => rootUris.add(folder.uri.toString()));
  
  // Add the file's directory (essential for files outside workspace)
  rootUris.add(fileDir.toString());
  
  panel.webview.options = {
    enableScripts: true,
    localResourceRoots: Array.from(rootUris).map(uriString => vscode.Uri.parse(uriString))
  };

  // Store panel reference
  activePanels.set(panelId, panel);

  // Clean up when panel is closed
  panel.onDidDispose(() => {
    activePanels.delete(panelId);
  });

  return panel;
}

/**
 * Load and display HTML content in the webview
 */
export async function loadHtmlContent(
  panel: vscode.WebviewPanel,
  uri: vscode.Uri
): Promise<void> {
  try {
    // Read file content
    const content = await readFileContent(uri);

    // Check if content appears to be valid HTML
    if (!isValidHtmlContent(content)) {
      panel.webview.html = getErrorHtml(
        'The file does not appear to be a valid HTML file. It may be a binary file or corrupted.'
      );
      return;
    }

    // Process HTML content to handle local resources
    const processedHtml = processHtmlContent(content, panel.webview, uri);

    // Set webview HTML content with a permissive CSP
    // This allows inline scripts which are common in test reports and SPA apps
    panel.webview.html = wrapWithCsp(processedHtml);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    panel.webview.html = getErrorHtml(errorMessage);
  }
}

/**
 * Check if content appears to be valid HTML
 * Basic check for binary files or non-HTML content
 */
function isValidHtmlContent(content: string): boolean {
  // Check for null bytes (indicates binary file)
  if (content.includes('\u0000')) {
    return false;
  }

  // Check for HTML-like content (should contain <html, <!DOCTYPE, or <body)
  const htmlPattern = /<(!DOCTYPE|html|body|head|div|span|p|a|img|script|style)/i;
  return htmlPattern.test(content);
}

/**
 * Read file content as string
 */
async function readFileContent(uri: vscode.Uri): Promise<string> {
  const bytes = await vscode.workspace.fs.readFile(uri);
  return Buffer.from(bytes).toString('utf-8');
}

/**
 * Process HTML content to handle local resources (CSS, JS, images)
 */
function processHtmlContent(
  html: string,
  webview: vscode.Webview,
  baseUri: vscode.Uri
): string {
  const baseDir = path.dirname(baseUri.fsPath);

  // Replace relative paths with webview URIs
  // Handle src and href attributes
  let processed = html;

  // Replace href="..." and src="..." attributes
  // Use a more precise regex that handles data URIs properly
  processed = processed.replace(
    /\s(href|src)=["']([^"']+)["']/gi,
    (match, attr, url) => {
      // Skip absolute URLs, data URIs, and anchors
      if (url.startsWith('http://') || 
          url.startsWith('https://') || 
          url.startsWith('data:') || 
          url.startsWith('#') ||
          url.startsWith('javascript:') ||
          url.startsWith('vbscript:')) {
        return match;
      }

      // Skip protocol-relative URLs
      if (url.startsWith('//')) {
        return match;
      }

      try {
        // Convert relative path to absolute
        const absolutePath = path.resolve(baseDir, url);
        const fileUri = vscode.Uri.file(absolutePath);

        // Convert to webview URI
        const webviewUri = webview.asWebviewUri(fileUri);
        return ` ${attr}="${webviewUri}"`;
      } catch (error) {
        // If conversion fails, return original
        return match;
      }
    }
  );

  // Replace url(...) in CSS - be careful not to match data URIs
  processed = processed.replace(
    /url\(\s*['"]?([^'")\s]+)['"]?\s*\)/gi,
    (match, url) => {
      // Skip absolute URLs, data URIs, and anchors
      if (url.startsWith('http://') || 
          url.startsWith('https://') || 
          url.startsWith('data:') || 
          url.startsWith('#')) {
        return match;
      }

      // Skip protocol-relative URLs
      if (url.startsWith('//')) {
        return match;
      }

      try {
        // Convert relative path to absolute
        const absolutePath = path.resolve(baseDir, url);
        const fileUri = vscode.Uri.file(absolutePath);

        // Convert to webview URI
        const webviewUri = webview.asWebviewUri(fileUri);
        return `url(${webviewUri})`;
      } catch (error) {
        // If conversion fails, return original
        return match;
      }
    }
  );

  return processed;
}

/**
 * Wrap HTML content with a permissive CSP to allow inline scripts
 * This is necessary for HTML files with embedded JavaScript like test reports
 */
function wrapWithCsp(html: string): string {
  // Check if HTML already has proper structure
  if (html.trim().toLowerCase().startsWith('<!doctype') || html.trim().toLowerCase().startsWith('<html')) {
    // Add CSP meta tag if not present
    if (!html.includes('Content-Security-Policy')) {
      // Find the <head> tag and insert CSP
      const headMatch = html.match(/<head[^>]*>/i);
      if (headMatch) {
        const cspTag = `<meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob: filesystem:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; style-src * 'unsafe-inline' data:; img-src * data: blob:; connect-src *; font-src * data:;">`;
        const insertIndex = headMatch.index! + headMatch[0].length;
        return html.slice(0, insertIndex) + cspTag + html.slice(insertIndex);
      }
    }
    return html;
  }

  // Wrap bare content in a full HTML document with CSP
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob: filesystem:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; style-src * 'unsafe-inline' data:; img-src * data: blob:; connect-src *; font-src * data:;">
  <style>
    body { margin: 0; padding: 0; }
  </style>
</head>
<body>
  ${html}
</body>
</html>`;
}

/**
 * Get error HTML for display when loading fails
 */
function getErrorHtml(errorMessage: string): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          display: flex;
          justify-content: center;
          align-items: center;
          height: 100vh;
          margin: 0;
          background: #1e1e1e;
          color: #f44747;
        }
        .error-container {
          text-align: center;
          padding: 20px;
        }
        .error-icon {
          font-size: 48px;
          margin-bottom: 16px;
        }
        .error-message {
          font-size: 16px;
          max-width: 400px;
        }
      </style>
    </head>
    <body>
      <div class="error-container">
        <div class="error-icon">⚠️</div>
        <div class="error-message">
          <strong>Failed to load HTML file</strong><br>
          ${errorMessage}
        </div>
      </div>
    </body>
    </html>
  `;
}
