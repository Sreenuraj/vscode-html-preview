# VSCode Extension: Simple Browser Caller

## Overview
A VSCode extension that intercepts HTML file open operations and displays them in VSCode's **Webview Panel** instead of opening in an external system browser.

---

## Functional Requirements

### FR-001: HTML File Interception
- **Description**: The extension shall detect when a user attempts to open an HTML file
- **Trigger Methods**:
  - Clicking an HTML file in Explorer
  - Using "Open" command from context menu
  - Keyboard shortcut (Enter/Return) on selected HTML file
  - Command palette "Open With" action

### FR-002: Webview Panel Invocation
- **Description**: Open HTML files in VSCode's Webview Panel
- **Behavior**:
  - Use VSCode's built-in Webview API
  - Render HTML content directly in a sandboxed environment
  - Display in a new Webview tab
  - Support for CSS and JavaScript execution within the webview

### FR-003: File Type Support
- **Supported Extensions**: `.html`, `.htm`
- **Case Insensitive**: Handle both uppercase and lowercase extensions

### FR-004: Context Menu Integration
- **Description**: Add "Open in Simple Browser" option to right-click context menu
- **Location**: Explorer context menu for HTML files
- **Icon**: Use browser icon from VSCode icon library

---

## Non-Functional Requirements

### NFR-001: Performance
- **Startup Time**: Extension activation < 100ms
- **Open Latency**: HTML file to Webview < 500ms

### NFR-002: Compatibility
- **VSCode Version**: ^1.74.0
- **Platforms**: Windows, macOS, Linux

### NFR-003: User Experience
- **No Disruption**: Seamless integration with existing workflows
- **Fallback**: If Webview fails, show error notification

---

## Technical Requirements

### TR-001: Extension Manifest
```json
{
  "name": "simple-browser-caller",
  "displayName": "Simple Browser Caller",
  "version": "1.0.0",
  "engines": {
    "vscode": "^1.74.0"
  },
  "categories": ["Other"],
  "activationEvents": [
    "onLanguage:html"
  ],
  "contributes": {
    "commands": [...],
    "menus": {...}
  }
}
```

### TR-002: Command Registration
- Register command: `simpleBrowserCaller.open`
- Register context menu item for HTML files

### TR-003: Webview Implementation
- Use `vscode.WebviewPanel` API
- **Rendering Strategy**: Direct HTML injection with correct `<base>` tag
- **Resource Loading**:
  - Injects a `<base href="...">` tag using `webview.asWebviewUri` to resolve relative paths (CSS, JS, Images) correctly
  - Does NOT use iframes to ensure correct execution context
- **Polyfills**:
  - Injects in-memory polyfills for `localStorage` and `sessionStorage` in the webview
  - Prevents crashes for apps (like Playwright reports) that access storage APIs in the restricted environment
- **Error Handling**:
  - Bridges `console.error` and `window.onerror` from the webview to the VS Code host for debugging

### TR-004: Extension Icon (Optional)
- Create a 128x128px PNG icon named `icon.png` in the root directory
- Icon should represent HTML/preview functionality visually
- Will be displayed in VSCode marketplace and extension list

---

## Configuration Options

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `simpleBrowserCaller.enabled` | boolean | `true` | Enable/disable extension |
| `simpleBrowserCaller.preserveFocus` | boolean | `false` | Keep focus on editor when opening |

---

## Edge Cases

1. **Non-existent files**: Show error message if file doesn't exist
2. **Binary files with .html extension**: Show error in webview
3. **Remote workspaces**: Support VSCode Remote (SSH, Containers, WSL)
4. **Multiple files selected**: Open each in separate Webview tabs

---

## Success Criteria

- [ ] HTML files open in Webview by default
- [ ] Context menu option visible for HTML files
- [ ] Extension activates only when needed (lazy loading)
- [ ] No external browser window opens for HTML files
- [ ] Works across all supported platforms

---

## Future Enhancements (Optional)

1. **Live Reload**: Auto-refresh Webview on file save
2. **Custom Port**: Option to serve files on specific port
3. **URL Mapping**: Map local files to custom URLs
4. **Keyboard Shortcut**: Configurable keybinding for quick open

---

## References

- [VSCode Webview API](https://code.visualstudio.com/api/extension-guides/webview)
- [VSCode Extension API](https://code.visualstudio.com/api)
