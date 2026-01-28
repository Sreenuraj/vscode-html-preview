# VSCode Extension: Simple Browser Caller

## Overview
A VSCode extension that intercepts HTML file open operations and displays them in VSCode's built-in **Simple Browser** instead of opening in an external system browser.

---

## Functional Requirements

### FR-001: HTML File Interception
- **Description**: The extension shall detect when a user attempts to open an HTML file
- **Trigger Methods**:
  - Clicking an HTML file in Explorer
  - Using "Open" command from context menu
  - Keyboard shortcut (Enter/Return) on selected HTML file
  - Command palette "Open With" action

### FR-002: Simple Browser Invocation
- **Description**: Open HTML files in VSCode's Simple Browser panel
- **Behavior**:
  - Use VSCode's built-in `simpleBrowser.show` command
  - Pass the file path as a URI parameter
  - Display in a new Simple Browser tab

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
- **Open Latency**: HTML file to Simple Browser < 500ms

### NFR-002: Compatibility
- **VSCode Version**: ^1.74.0 (when Simple Browser was stabilized)
- **Platforms**: Windows, macOS, Linux

### NFR-003: User Experience
- **No Disruption**: Seamless integration with existing workflows
- **Fallback**: If Simple Browser fails, show error notification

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

### TR-003: File URI Handling
- Convert file path to `file://` URI scheme
- Handle relative and absolute paths
- Support workspace-relative paths

---

## Configuration Options

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `simpleBrowserCaller.enabled` | boolean | `true` | Enable/disable extension |
| `simpleBrowserCaller.preserveFocus` | boolean | `false` | Keep focus on editor when opening |

---

## Edge Cases

1. **Non-existent files**: Show error message if file doesn't exist
2. **Binary files with .html extension**: Let Simple Browser handle the error
3. **Remote workspaces**: Support VSCode Remote (SSH, Containers, WSL)
4. **Multiple files selected**: Open each in separate Simple Browser tabs

---

## Success Criteria

- [ ] HTML files open in Simple Browser by default
- [ ] Context menu option visible for HTML files
- [ ] Extension activates only when needed (lazy loading)
- [ ] No external browser window opens for HTML files
- [ ] Works across all supported platforms

---

## Future Enhancements (Optional)

1. **Live Reload**: Auto-refresh Simple Browser on file save
2. **Custom Port**: Option to serve files on specific port
3. **URL Mapping**: Map local files to custom URLs
4. **Keyboard Shortcut**: Configurable keybinding for quick open

---

## References

- [VSCode Simple Browser API](https://code.visualstudio.com/api/extension-guides/webview#simple-browser)
- [VSCode Extension API](https://code.visualstudio.com/api)
