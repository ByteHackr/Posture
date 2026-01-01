# Posture

A GNOME Shell extension that displays your system's security status at a glance in the top bar.

## Features

- **🔐 Secure Boot**: Shows if Secure Boot is enabled
- **🔑 Disk Encryption**: Detects LUKS disk encryption
- **🧱 Firewall**: Monitors firewalld, nftables, or ufw status
- **🛡️ SELinux/AppArmor**: Shows enforcement status
- **🔄 Uptime**: Displays system uptime and recent reboots
- **Color-coded Status**: Green (80-100%), Yellow (40-79%), Red (0-39%)
- **Detailed Report**: Click the indicator to see a full security report
- **Copy Report**: Copy security report for sharing with SOC or tickets

## Installation

### From Source

1. Clone or download this repository
2. Run `make install`
3. Restart GNOME Shell (Alt+F2, type 'r')
4. Enable the extension: `gnome-extensions enable posture@posture.github.io`

### Requirements

- GNOME Shell 45+
- No special permissions required (all checks are read-only)

## Usage

The extension shows a shield icon (🛡️) in your top bar with color coding:
- **Green**: Good security posture (80%+)
- **Yellow**: Moderate security posture (40-79%)
- **Red**: Poor security posture (<40%)

Click the indicator to see:
- Security score percentage
- Detailed status of each security check
- Recent system reboots
- Copy button to share the report

## Configuration

Open GNOME Extensions app to configure:
- **Panel Position**: Left, Center, or Right
- **Update Interval**: How often to refresh checks (10-300 seconds)

## Security Checks

All checks are **read-only** and do not require elevated permissions:
- Secure Boot: Reads EFI variables or uses `mokutil`
- Disk Encryption: Checks `/etc/crypttab` and `/dev/mapper`
- Firewall: Uses systemd D-Bus to check service status
- SELinux: Reads `/sys/fs/selinux/enforce`
- AppArmor: Checks `/sys/kernel/security/apparmor/profiles`
- Uptime: Reads `/proc/uptime`
- Reboots: Uses `last reboot` command

## Privacy

This extension:
- ✅ Only reads system security status (no personal data)
- ✅ All checks are local (no network calls)
- ✅ No data collection or telemetry
- ✅ Open source code

## License

MIT License

