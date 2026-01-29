# HTML Preview

A VSCode extension that lets you preview HTML files directly in VSCode using the built-in Webview panel. No external browser needed!

## Features

- 🚀 **Instant Preview** - Open HTML files directly in VSCode
- 🧪 **Report Support** - Works perfectly with **Playwright**, **Jest**, and **Cypress** HTML reports
- 🎨 **CSS & JS Support** - Styles and scripts (including React/Vue apps) work correctly
- 🖼️ **Image Support** - Local images load properly
- 📁 **Multiple Files** - Open multiple HTML files in separate tabs
- ⚡ **Fast & Lightweight** - No external dependencies
- 🔒 **Secure** - Sandboxed Webview environment with polyfills for storage

## Installation

### From VSCode Marketplace
1. Open VSCode
2. Go to Extensions (`Cmd+Shift+X` / `Ctrl+Shift+X`)
3. Search for "HTML Preview"
4. Click Install

### From Source
1. Clone this repository
2. Run `npm install`
3. Run `npm run compile`
4. Press `F5` to open Extension Development Host

## Usage

### Right-Click Menu
1. Right-click on any `.html` or `.htm` file in the Explorer (including complex reports like `index.html` from Playwright)
2. Select **"Preview HTML"**
3. The HTML renders in a new Webview tab

### Command Palette
1. Open Command Palette (`Cmd+Shift+P` / `Ctrl+Shift+P`)
2. Type "Preview HTML"
3. Select the command

## Configuration

| Setting | Type | Default | Description |
|---------|------|---------|-------------|
| `simpleBrowserCaller.enabled` | boolean | `true` | Enable/disable the extension |
| `simpleBrowserCaller.preserveFocus` | boolean | `false` | Keep focus on editor when opening preview |

## Supported File Types

- `.html`
- `.htm`
- Case-insensitive (`.HTML`, `.HTM` also work)

## Requirements

- VSCode 1.74.0 or higher

## Known Issues

- Binary files with `.html` extension will show an error message
- External URLs in HTML (http/https) work, but local file references are preferred

## Release Notes

### 1.0.0
- Initial release
- **Robust Rendering Engine:** Direct rendering with base URI injection supports complex Single Page Apps (SPAs)
- **Polyfills Included:** Built-in mocks for `localStorage` and `sessionStorage` prevent crashes in complex reports (Playwright, etc.)
- Webview-based HTML preview with full JS/CSS support
- Context menu integration

## License

MIT License - see LICENSE file for details

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
