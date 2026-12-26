# Purple Dragon PowerTools

A Windows system utility and AI command center by **Purple Dragon Foundation Ltd**. Monitor your PC, manage Windows tools, automate routine jobs and work with local or cloud AI models from one app.

**[Download the latest release](https://github.com/bubblegump30/PurpleDragonPowerTools/releases/latest)** · [Release notes](docs/releases/) · [Changelog](CHANGELOG.md)

Windows x64 · Electron 44.13.3 · MIT License

![Purple Dragon PowerTools dashboard](docs/screenshots/dashboard.svg)

## What's inside

| Center | What it does |
| --- | --- |
| **Dashboard** | Live system overview, pinned tools and recent activity |
| **AI Command Center** | Local and cloud models through Direct Model, Dragon Router or Dragon Council |
| **Performance & Hardware** | CPU, GPU, temperature, memory, disk and network readings, plus power profiles |
| **System PowerTools** | System identity, firmware security, startup inventory and Windows tools |
| **Windows Feature Lab** | Find, check and change optional Windows features |
| **Storage & Data Hub** | Drive inventory, large files and previewed cleanup |
| **Process & Apps** | Running processes and installed apps |
| **Network PowerTools** | Adapters, ping, DNS, IP lookup, NordVPN and ExpressVPN |
| **Privacy & App Trust** | File metadata, DNS exposure, app signatures and hashes |
| **Automation Engine** | Rules and schedules using a fixed list of safe actions |
| **Change Journal** | History of changes made through PowerTools, with guarded undo |
| **Updates & Releases** | Verified app updates and GitHub publishing |
| **Security Center** | Defender, Firewall, Secure Boot, TPM and BitLocker status |

![Purple Dragon PowerTools settings](docs/screenshots/settings.svg)

## What's new in v2.6.0 — Always Ready

- Keep PowerTools running in the system tray, so automation rules, alerts and update checks continue after you close the window.
- Optionally start with Windows.
- Settings save automatically, and the process list is easier to use.

See the [v2.6.0 release notes](docs/releases/RELEASE_NOTES_v2.6.0.md).

## Privacy and safety

- API keys are encrypted with Electron `safeStorage`. There is no intended plaintext fallback.
- Cloud providers are contacted only when you configure and use them. Sharing system context with cloud AI is a separate opt-in.
- Custom local AI endpoints are limited to this computer.
- AI responses never change Windows, end processes, run cleanup or write to GitHub by themselves.
- VPN usernames, passwords and activation codes are never stored. VPN status comes from local Windows data, so treat the provider's own app as authoritative.
- Start with Windows is off by default, and uninstalling removes its startup entry.
- Readings your PC doesn't support are shown as unavailable.

## Release integrity

Releases include SHA-256 checksums, a signed release manifest and a verified signed Git tag. The Windows executables themselves are **not code-signed yet**, so Windows may show a warning. See [CODE_SIGNING.md](CODE_SIGNING.md) and [UPDATE_RELEASE_TRUST.md](UPDATE_RELEASE_TRUST.md).

## Run from source

You need Windows 11 (recommended), Node.js 22 or later, PowerShell, and internet access for the first install.

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\run.ps1
```

To build the Setup and Portable packages into `dist/`:

```powershell
.\scripts\build-windows.ps1
```

## Contributing and security

Read [CONTRIBUTING.md](.github/CONTRIBUTING.md) to contribute. Report vulnerabilities as described in [SECURITY.md](SECURITY.md), and never post passwords, API keys, tokens or unsanitized diagnostics in a public issue.

## License

[MIT](LICENSE)
