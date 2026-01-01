/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

export function computeSecurityScore(checks) {
    let score = 0;
    let maxScore = 0;

    // Secure Boot (20 points)
    maxScore += 20;
    if (checks.secureBoot?.enabled) {
        score += 20;
    }

    // Disk Encryption (20 points)
    maxScore += 20;
    if (checks.diskEncryption?.detected) {
        score += 20;
    }

    // Firewall (20 points)
    maxScore += 20;
    if (checks.firewall?.active) {
        score += 20;
    }

    // SELinux/AppArmor (20 points)
    maxScore += 20;
    if (checks.selinux?.enabled && checks.selinux?.mode === 'enforcing') {
        score += 20;
    } else if (checks.apparmor?.enabled) {
        score += 20;
    }

    // Uptime stability bonus (20 points) - systems that reboot frequently might indicate issues
    maxScore += 20;
    if (checks.reboots && checks.reboots.length === 0) {
        // No recent reboots - good stability
        score += 20;
    } else if (checks.reboots && checks.reboots.length <= 2) {
        // 1-2 reboots in recent history - acceptable
        score += 10;
    }

    const percentage = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
    return { score, maxScore, percentage };
}

export function getStatusColor(percentage) {
    if (percentage >= 80) {
        return 'green';
    } else if (percentage >= 40) {
        return 'yellow';
    } else {
        return 'red';
    }
}

export function getStatusIcon(percentage) {
    if (percentage >= 80) {
        return '🛡️';
    } else if (percentage >= 40) {
        return '⚠️';
    } else {
        return '🔴';
    }
}

export function formatSecurityReport(checks, score) {
    const lines = [];
    
    lines.push(`Security Posture: ${score.percentage}%`);
    lines.push('');

    // Secure Boot
    if (checks.secureBoot?.available) {
        lines.push(`🔐 Secure Boot: ${checks.secureBoot.enabled ? 'ON ✓' : 'OFF ✗'}`);
    } else {
        lines.push('🔐 Secure Boot: Not available');
    }

    // Disk Encryption
    if (checks.diskEncryption?.detected) {
        const method = checks.diskEncryption.method || 'Encrypted';
        const devices = checks.diskEncryption.devices ? ` (${checks.diskEncryption.devices} devices)` : '';
        lines.push(`🔑 Disk Encryption: ${method} ✓${devices}`);
    } else {
        lines.push('🔑 Disk Encryption: Not detected ✗');
    }

    // Firewall
    if (checks.firewall?.active) {
        lines.push(`🧱 Firewall: ${checks.firewall.type} Active ✓`);
    } else {
        lines.push('🧱 Firewall: Inactive ✗');
    }

    // SELinux
    if (checks.selinux?.enabled) {
        const mode = checks.selinux.mode === 'enforcing' ? 'Enforcing ✓' : 'Permissive ⚠';
        lines.push(`🛡️ SELinux: ${mode}`);
    } else if (checks.apparmor?.enabled) {
        const profiles = checks.apparmor.profileCount || 0;
        lines.push(`🛡️ AppArmor: Enabled ✓ (${profiles} profiles)`);
    } else {
        lines.push('🛡️ SELinux/AppArmor: Not enabled ✗');
    }

    // Uptime
    const uptime = checks.uptime;
    if (uptime && uptime.days > 0) {
        lines.push(`🔄 Uptime: ${uptime.days}d ${uptime.hours}h ${uptime.minutes}m`);
    } else if (uptime && uptime.hours > 0) {
        lines.push(`🔄 Uptime: ${uptime.hours}h ${uptime.minutes}m`);
    } else if (uptime) {
        lines.push(`🔄 Uptime: ${uptime.minutes}m`);
    }

    // Recent reboots
    if (checks.reboots && checks.reboots.length > 0) {
        lines.push('');
        lines.push('Recent reboots:');
        checks.reboots.slice(0, 3).forEach(reboot => {
            lines.push(`  • ${reboot}`);
        });
    }

    return lines.join('\n');
}

