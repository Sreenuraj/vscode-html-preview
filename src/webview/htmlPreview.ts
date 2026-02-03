import * as vscode from 'vscode';
import * as path from 'path';

/**
 * HTML Preview Webview Provider
 */

const activePanels = new Map<string, vscode.WebviewPanel>();

export async function createHtmlPreview(uri: vscode.Uri): Promise<vscode.WebviewPanel> {
  const fileName = path.basename(uri.fsPath);
  const panelId = uri.toString();

  const existingPanel = activePanels.get(panelId);
  if (existingPanel) {
    existingPanel.reveal();
    await loadHtmlContent(existingPanel, uri);
    return existingPanel;
  }

  const panel = vscode.window.createWebviewPanel(
    'htmlPreview',
    `Preview: ${fileName}`,
    vscode.ViewColumn.One,
    {
      enableScripts: true,
      retainContextWhenHidden: true,
      enableFindWidget: true,
      localResourceRoots: [
        vscode.Uri.file(path.dirname(uri.fsPath)),
        ...(vscode.workspace.workspaceFolders?.map(f => f.uri) || [])
      ]
    }
  );

  activePanels.set(panelId, panel);

  panel.onDidDispose(() => {
    activePanels.delete(panelId);
  });

  // Handle messages from the webview (console logs)
  panel.webview.onDidReceiveMessage(message => {
    switch (message.type) {
      case 'console':
        if (message.level === 'error') {
          console.error(`[Webview Console] ${message.text}`);
        } else {
          console.log(`[Webview Console] ${message.text}`);
        }
        break;
      case 'error':
        vscode.window.showErrorMessage(`HTML Preview Error: ${message.text}`);
        break;
    }
  });

  await loadHtmlContent(panel, uri);

  return panel;
}

export async function loadHtmlContent(panel: vscode.WebviewPanel, uri: vscode.Uri): Promise<void> {
  try {
    const bytes = await vscode.workspace.fs.readFile(uri);
    let content = Buffer.from(bytes).toString('utf-8');

    // Generate the base URI for relative paths
    const baseUri = panel.webview.asWebviewUri(vscode.Uri.file(path.dirname(uri.fsPath))) + '/';

    // Inject the magic
    const processedHtml = prepareHtmlForWebview(content, baseUri);

    panel.webview.html = processedHtml;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    panel.webview.html = getErrorHtml(errorMessage);
  }
}

function prepareHtmlForWebview(html: string, baseUri: string): string {
  // 1. CSP allowing everything needed
  const csp = `
    <meta http-equiv="Content-Security-Policy" 
          content="default-src 'none'; 
                   img-src ${'vscode-resource:'} https: http: data: blob:; 
                   script-src 'unsafe-inline' 'unsafe-eval' https: http:; 
                   style-src 'unsafe-inline' https: http: file:; 
                   font-src 'self' 'unsafe-inline' data: https: http:;">`;

  // 2. Base Tag for relative links
  const baseTag = `<base href="${baseUri}">`;

  // 3. Polyfills for LocalStorage/SessionStorage (Essential for React apps in restricted envs)
  //    And Console Bridge
  const polyfills = `
    <script>
      (function() {
        // Console Bridge
        const vscode = acquireVsCodeApi();
        const originalLog = console.log;
        const originalError = console.error;
        
        console.log = (...args) => {
            originalLog(...args);
            vscode.postMessage({ type: 'console', level: 'log', text: args.map(a => String(a)).join(' ') });
        };
        
        console.error = (...args) => {
            originalError(...args);
            vscode.postMessage({ type: 'console', level: 'error', text: args.map(a => String(a)).join(' ') });
        };

        window.addEventListener('error', (event) => {
            vscode.postMessage({ type: 'error', text: event.message });
        });

        // Event Polyfill for stopImmediatePropagation
        // VS Code webviews may not fully support all Event methods
        if (typeof Event !== 'undefined' && Event.prototype) {
            if (!Event.prototype.stopImmediatePropagation) {
                Event.prototype.stopImmediatePropagation = function() {
                    this.stopPropagation();
                    if (this.cancelBubble !== undefined) {
                        this.cancelBubble = true;
                    }
                    // Mark this event as immediately stopped
                    Object.defineProperty(this, '_immediatePropagationStopped', {
                        value: true,
                        writable: false,
                        configurable: true
                    });
                };
            }
        }

        // Fallback Polyfill for React SyntheticEvents (or other wrappers) via Object.prototype
        // React SyntheticEvents do not inherit from Event, so they might miss stopImmediatePropagation
        // even if the native event has it. This ensures u.stopImmediatePropagation() doesn't crash.
        if (!Object.prototype.stopImmediatePropagation) {
            Object.defineProperty(Object.prototype, 'stopImmediatePropagation', {
                value: function() {
                    // Only act if it looks like an event object (has stopPropagation)
                    if (typeof this.stopPropagation === 'function') {
                        this.stopPropagation();
                        // If it wraps a native event, try to call it there too
                        if (this.nativeEvent && typeof this.nativeEvent.stopImmediatePropagation === 'function') {
                            this.nativeEvent.stopImmediatePropagation();
                        }
                    }
                },
                writable: true,
                configurable: true,
                enumerable: false
            });
        }

        // Force patch on event instances in capture phase to ensure React sees it
        // This fixes issues where the event instance might not inherit correctly or React expects it on the instance
        const fixEvent = (e) => {
            if (e && typeof e.stopImmediatePropagation !== 'function') {
                e.stopImmediatePropagation = function() {
                    this.stopPropagation();
                    if (this.cancelBubble !== undefined) {
                        this.cancelBubble = true;
                    }
                    Object.defineProperty(this, '_immediatePropagationStopped', {
                        value: true,
                        writable: false,
                        configurable: true
                    });
                };
            }
        };
        
        const eventTypes = ['click', 'mousedown', 'mouseup', 'keydown', 'keyup', 'change', 'input', 'pointerdown', 'pointerup'];
        eventTypes.forEach(type => {
            window.addEventListener(type, fixEvent, true);
        });

        // Storage Polyfill (In-Memory)
        // VS Code webviews can sometimes block storage access or throw
        function createStorage() {
            let data = {};
            return {
                getItem: (key) => data[key] || null,
                setItem: (key, value) => { data[key] = String(value); },
                removeItem: (key) => { delete data[key]; },
                clear: () => { data = {}; },
                key: (index) => Object.keys(data)[index],
                get length() { return Object.keys(data).length; }
            };
        }

        try {
            if (!window.localStorage) { window.localStorage = createStorage(); }
        } catch(e) {
            Object.defineProperty(window, 'localStorage', { value: createStorage() });
        }

        try {
            if (!window.sessionStorage) { window.sessionStorage = createStorage(); }
        } catch(e) {
            Object.defineProperty(window, 'sessionStorage', { value: createStorage() });
        }
      })();
    </script>
    `;

  // Injection Logic
  let processed = html;

  // Inject CSP, Base, Polyfills into Head
  if (processed.match(/<head>/i)) {
    processed = processed.replace(
      /<head>/i,
      `<head>
             ${csp}
             ${baseTag}
             ${polyfills}`
    );
  } else if (processed.match(/<html>/i)) {
    processed = processed.replace(
      /<html>/i,
      `<html>
             <head>
             ${csp}
             ${baseTag}
             ${polyfills}
             </head>`
    );
  } else {
    processed = `${csp}${baseTag}${polyfills}${processed}`;
  }

  return processed;
}

function getErrorHtml(errorMessage: string): string {
  return `<html><body><h1>Error</h1><pre>${errorMessage}</pre></body></html>`;
}
