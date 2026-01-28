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
  console.log(`[HTML Preview] Creating preview for: ${uri.fsPath}`);
  
  const fileName = path.basename(uri.fsPath);
  const panelId = uri.toString();

  // Check if panel already exists for this file
  const existingPanel = activePanels.get(panelId);
  if (existingPanel) {
    console.log(`[HTML Preview] Reusing existing panel for: ${fileName}`);
    existingPanel.reveal();
    return existingPanel;
  }

  console.log(`[HTML Preview] Creating new webview panel for: ${fileName}`);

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
  
  console.log(`[HTML Preview] Setting localResourceRoots:`, Array.from(rootUris));
  
  panel.webview.options = {
    enableScripts: true,
    localResourceRoots: Array.from(rootUris).map(uriString => vscode.Uri.parse(uriString))
  };

  // Store panel reference
  activePanels.set(panelId, panel);

  // Clean up when panel is closed
  panel.onDidDispose(() => {
    console.log(`[HTML Preview] Panel disposed for: ${fileName}`);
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
  console.log(`[HTML Preview] Loading content from: ${uri.fsPath}`);
  
  try {
    // Read file content
    console.log(`[HTML Preview] Reading file content...`);
    const content = await readFileContent(uri);
    console.log(`[HTML Preview] File content loaded, length: ${content.length} bytes`);

    // Check if content appears to be valid HTML
    console.log(`[HTML Preview] Validating HTML content...`);
    if (!isValidHtmlContent(content)) {
      console.error(`[HTML Preview] Invalid HTML content detected`);
      panel.webview.html = getErrorHtml(
        'The file does not appear to be a valid HTML file. It may be a binary file or corrupted.'
      );
      return;
    }
    console.log(`[HTML Preview] HTML content is valid`);

    // Process HTML content to handle local resources
    console.log(`[HTML Preview] Processing HTML content for local resources...`);
    const processedHtml = processHtmlContent(content, panel.webview, uri);
    console.log(`[HTML Preview] HTML processing complete, new length: ${processedHtml.length} bytes`);

    // Set webview HTML content with a permissive CSP
    // This allows inline scripts which are common in test reports and SPA apps
    console.log(`[HTML Preview] Wrapping with CSP...`);
    const finalHtml = wrapWithCsp(processedHtml);
    console.log(`[HTML Preview] Setting webview HTML content...`);
    
    panel.webview.html = finalHtml;
    console.log(`[HTML Preview] Webview HTML content set successfully`);

  } catch (error) {
    console.error(`[HTML Preview] Error loading content:`, error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    panel.webview.html = getErrorHtml(errorMessage);
  }
}

/**
 * Check if content appears to be valid HTML
 * Basic check for binary files or non-HTML content
 */
function isValidHtmlContent(content: string): boolean {
  console.log(`[HTML Preview] Checking HTML validity...`);
  
  // Check for null bytes (indicates binary file)
  if (content.includes('\u0000')) {
    console.log(`[HTML Preview] Invalid: contains null bytes`);
    return false;
  }

  // Check for HTML-like content (should contain <html, <!DOCTYPE, or <body)
  const htmlPattern = /<(!DOCTYPE|html|body|head|div|span|p|a|img|script|style)/i;
  const isValid = htmlPattern.test(content);
  console.log(`[HTML Preview] HTML validity check: ${isValid}`);
  
  // Log first 200 chars for debugging
  console.log(`[HTML Preview] Content preview: ${content.substring(0, 200)}...`);
  
  return isValid;
}

/**
 * Read file content as string
 */
async function readFileContent(uri: vscode.Uri): Promise<string> {
  console.log(`[HTML Preview] Reading file: ${uri.fsPath}`);
  const bytes = await vscode.workspace.fs.readFile(uri);
  console.log(`[HTML Preview] Read ${bytes.length} bytes`);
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
  console.log(`[HTML Preview] Processing HTML content, base URI: ${baseUri.fsPath}`);
  const baseDir = path.dirname(baseUri.fsPath);
  console.log(`[HTML Preview] Base directory: ${baseDir}`);

  // Replace relative paths with webview URIs
  // Handle src and href attributes
  let processed = html;
  let replacements = 0;

  // Replace href="..." and src="..." attributes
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
        replacements++;
        return ` ${attr}="${webviewUri}"`;
      } catch (error) {
        console.warn(`[HTML Preview] Failed to convert URL: ${url}`, error);
        return match;
      }
    }
  );

  console.log(`[HTML Preview] Made ${replacements} href/src replacements`);

  // Replace url(...) in CSS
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
        replacements++;
        return `url(${webviewUri})`;
      } catch (error) {
        console.warn(`[HTML Preview] Failed to convert URL in CSS: ${url}`, error);
        return match;
      }
    }
  );

  console.log(`[HTML Preview] Total replacements made: ${replacements}`);

  return processed;
}

/**
 * Wrap HTML content with a permissive CSP to allow inline scripts
 * This is necessary for HTML files with embedded JavaScript like test reports
 */
function wrapWithCsp(html: string): string {
  console.log(`[HTML Preview] Wrapping HTML with CSP...`);
  
  // Check if HTML already has proper structure
  const trimmedHtml = html.trim().toLowerCase();
  const hasDoctype = trimmedHtml.startsWith('<!doctype');
  const hasHtml = /<html[>\s]/i.test(html);
  
  console.log(`[HTML Preview] Has DOCTYPE: ${hasDoctype}, Has HTML tag: ${hasHtml}`);

  // Add CSP meta tag if not present
  if (!html.includes('Content-Security-Policy')) {
    console.log(`[HTML Preview] Adding CSP meta tag to existing HTML...`);
    // Find the <head> tag and insert CSP
    const headMatch = html.match(/<head[^>]*>/i);
    if (headMatch) {
      const cspTag = `<meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob: filesystem:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; style-src * 'unsafe-inline' data:; img-src * data: blob:; connect-src *; font-src * data:;">`;
      const insertIndex = headMatch.index! + headMatch[0].length;
      return html.slice(0, insertIndex) + cspTag + html.slice(insertIndex);
    } else if (hasHtml) {
      console.log(`[HTML Preview] No <head> tag found, but has <html>, inserting <head> with CSP`);
      // Find <html> and add head after it
      const htmlMatch = html.match(/<html[^>]*>/i);
      if (htmlMatch) {
        const headSection = `<head><meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob: filesystem:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; style-src * 'unsafe-inline' data:; img-src * data: blob:; connect-src *; font-src * data:;"></head>`;
        const insertIndex = htmlMatch.index! + htmlMatch[0].length;
        return html.slice(0, insertIndex) + headSection + html.slice(insertIndex);
      }
    } else {
      console.log(`[HTML Preview] No <head> or <html> tag found, prepending CSP meta to HTML`);
      // If no head tag, add CSP at the beginning
      return `<!DOCTYPE html>
<html>
<head>
  <meta http-equiv="Content-Security-Policy" content="default-src * 'unsafe-inline' 'unsafe-eval' data: blob: filesystem:; script-src * 'unsafe-inline' 'unsafe-eval' data: blob:; style-src * 'unsafe-inline' data:; img-src * data: blob:; connect-src *; font-src * data:;">
</head>
<body>
  ${html}
</body>
</html>`;
    }
  } else {
    console.log(`[HTML Preview] CSP already present, using HTML as-is`);
  }
  
  return html;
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
