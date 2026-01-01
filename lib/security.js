/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

import Gio from 'gi://Gio';
import GLib from 'gi://GLib';

import { debug, warn } from './logger.js';

export class SecurityChecker {
    constructor() {
        this._cache = {};
        this._cacheTimeout = 5; // Cache results for 5 seconds
    }

    async checkAll() {
        const [secureBoot, diskEncryption, firewall, selinux, apparmor, uptime, reboots] = await Promise.all([
            this.checkSecureBoot(),
            this.checkDiskEncryption(),
            this.checkFirewall(),
            this.checkSELinux(),
            this.checkAppArmor(),
            this.getUptime(),
            this.getRecentReboots(),
        ]);

        return {
            secureBoot,
            diskEncryption,
            firewall,
            selinux,
            apparmor,
            uptime,
            reboots,
        };
    }

    async checkSecureBoot() {
        const cacheKey = 'secureBoot';
        if (this._isCached(cacheKey)) {
            return this._cache[cacheKey].value;
        }

        try {
            // Try reading EFI variable directly
            const efiPath = '/sys/firmware/efi/efivars';
            const efiDir = Gio.File.new_for_path(efiPath);
            if (!efiDir.query_exists(null)) {
                debug('EFI not available, Secure Boot check skipped');
                return { enabled: false, available: false };
            }

            // Try to find SecureBoot variable
            const children = await this._listDirectory(efiPath);
            const secureBootVar = children.find(name => name.includes('SecureBoot'));
            
            if (secureBootVar) {
                const varPath = `${efiPath}/${secureBootVar}`;
                const bytes = await this._readFileAsync(varPath);
                if (bytes && bytes.length > 4) {
                    // EFI variables have 4-byte attributes header, then the value
                    const value = bytes[4];
                    const enabled = value === 1;
                    const result = { enabled, available: true };
                    this._setCache(cacheKey, result);
                    return result;
                }
            }

            // Fallback: try mokutil command
            const [ok, stdout] = GLib.spawn_command_line_sync('mokutil --sb-state 2>/dev/null');
            if (ok && stdout) {
                const output = new TextDecoder().decode(stdout).trim().toLowerCase();
                const enabled = output.includes('secureboot enabled');
                const result = { enabled, available: true };
                this._setCache(cacheKey, result);
                return result;
            }

            return { enabled: false, available: false };
        } catch (e) {
            warn('Secure Boot check failed:', e);
            return { enabled: false, available: false };
        }
    }

    async checkDiskEncryption() {
        const cacheKey = 'diskEncryption';
        if (this._isCached(cacheKey)) {
            return this._cache[cacheKey].value;
        }

        try {
            // Check /etc/crypttab
            const crypttabPath = '/etc/crypttab';
            const crypttabFile = Gio.File.new_for_path(crypttabPath);
            if (crypttabFile.query_exists(null)) {
                const contents = await this._readFileAsync(crypttabPath);
                if (contents) {
                    const text = new TextDecoder().decode(contents).trim();
                    if (text && !text.startsWith('#')) {
                        const result = { detected: true, method: 'LUKS' };
                        this._setCache(cacheKey, result);
                        return result;
                    }
                }
            }

            // Check /dev/mapper for LUKS devices
            const mapperPath = '/dev/mapper';
            const mapperDir = Gio.File.new_for_path(mapperPath);
            if (mapperDir.query_exists(null)) {
                const children = await this._listDirectory(mapperPath);
                const luksDevices = children.filter(name => 
                    name !== 'control' && name !== '.' && name !== '..'
                );
                if (luksDevices.length > 0) {
                    const result = { detected: true, method: 'LUKS', devices: luksDevices.length };
                    this._setCache(cacheKey, result);
                    return result;
                }
            }

            const result = { detected: false };
            this._setCache(cacheKey, result);
            return result;
        } catch (e) {
            warn('Disk encryption check failed:', e);
            return { detected: false };
        }
    }

    async checkFirewall() {
        const cacheKey = 'firewall';
        if (this._isCached(cacheKey)) {
            return this._cache[cacheKey].value;
        }

        try {
            // Check firewalld via systemd
            const firewalldActive = await this._isServiceActive('firewalld.service');
            if (firewalldActive) {
                const result = { active: true, type: 'firewalld' };
                this._setCache(cacheKey, result);
                return result;
            }

            // Check nftables service
            const nftablesActive = await this._isServiceActive('nftables.service');
            if (nftablesActive) {
                const result = { active: true, type: 'nftables' };
                this._setCache(cacheKey, result);
                return result;
            }

            // Check ufw (Ubuntu)
            const ufwActive = await this._isServiceActive('ufw.service');
            if (ufwActive) {
                const result = { active: true, type: 'ufw' };
                this._setCache(cacheKey, result);
                return result;
            }

            const result = { active: false };
            this._setCache(cacheKey, result);
            return result;
        } catch (e) {
            warn('Firewall check failed:', e);
            return { active: false };
        }
    }

    async checkSELinux() {
        const cacheKey = 'selinux';
        if (this._isCached(cacheKey)) {
            return this._cache[cacheKey].value;
        }

        try {
            const enforcePath = '/sys/fs/selinux/enforce';
            const enforceFile = Gio.File.new_for_path(enforcePath);
            if (!enforceFile.query_exists(null)) {
                return { enabled: false, mode: null };
            }

            const contents = await this._readFileAsync(enforcePath);
            if (contents) {
                const text = new TextDecoder().decode(contents).trim();
                const enforce = text === '1';
                const mode = enforce ? 'enforcing' : 'permissive';
                const result = { enabled: true, mode };
                this._setCache(cacheKey, result);
                return result;
            }

            return { enabled: false, mode: null };
        } catch (e) {
            warn('SELinux check failed:', e);
            return { enabled: false, mode: null };
        }
    }

    async checkAppArmor() {
        const cacheKey = 'apparmor';
        if (this._isCached(cacheKey)) {
            return this._cache[cacheKey].value;
        }

        try {
            const profilesPath = '/sys/kernel/security/apparmor/profiles';
            const profilesFile = Gio.File.new_for_path(profilesPath);
            if (!profilesFile.query_exists(null)) {
                return { enabled: false };
            }

            const contents = await this._readFileAsync(profilesPath);
            if (contents) {
                const text = new TextDecoder().decode(contents).trim();
                const enabled = text.length > 0;
                const profileCount = enabled ? text.split('\n').filter(l => l.trim()).length : 0;
                const result = { enabled, profileCount };
                this._setCache(cacheKey, result);
                return result;
            }

            return { enabled: false };
        } catch (e) {
            warn('AppArmor check failed:', e);
            return { enabled: false };
        }
    }

    async getUptime() {
        try {
            const uptimePath = '/proc/uptime';
            const contents = await this._readFileAsync(uptimePath);
            if (contents) {
                const text = new TextDecoder().decode(contents).trim();
                const [uptimeSeconds] = text.split(' ').map(Number);
                const days = Math.floor(uptimeSeconds / 86400);
                const hours = Math.floor((uptimeSeconds % 86400) / 3600);
                const minutes = Math.floor((uptimeSeconds % 3600) / 60);
                return { seconds: uptimeSeconds, days, hours, minutes };
            }
        } catch (e) {
            warn('Uptime check failed:', e);
        }
        return { seconds: 0, days: 0, hours: 0, minutes: 0 };
    }

    async getRecentReboots() {
        try {
            // Note: spawn_command_line_sync is used here as it's a very quick command
            // The main async operations (file I/O) are already async
            const [ok, stdout] = GLib.spawn_command_line_sync('last reboot 2>/dev/null | head -5');
            if (ok && stdout) {
                const output = new TextDecoder().decode(stdout).trim();
                const lines = output.split('\n').filter(l => l.trim() && !l.includes('wtmp'));
                return lines.slice(0, 5);
            }
        } catch (e) {
            debug('Recent reboots check failed (may require permissions):', e);
        }
        return [];
    }

    async _isServiceActive(serviceName) {
        try {
            const bus = Gio.DBus.system;
            const proxy = await new Promise((resolve, reject) => {
                bus.call(
                    'org.freedesktop.systemd1',
                    '/org/freedesktop/systemd1',
                    'org.freedesktop.systemd1.Manager',
                    'GetUnit',
                    new GLib.Variant('(s)', [serviceName]),
                    null,
                    Gio.DBusCallFlags.NONE,
                    -1,
                    null,
                    (conn, res) => {
                        try {
                            const [unitPath] = conn.call_finish(res).deep_unpack();
                            resolve(unitPath);
                        } catch (e) {
                            reject(e);
                        }
                    }
                );
            });

            if (!proxy || proxy === '/') {
                return false;
            }

            // Get unit state
            const state = await new Promise((resolve, reject) => {
                bus.call(
                    'org.freedesktop.systemd1',
                    proxy,
                    'org.freedesktop.DBus.Properties',
                    'Get',
                    new GLib.Variant('(ss)', ['org.freedesktop.systemd1.Unit', 'ActiveState']),
                    null,
                    Gio.DBusCallFlags.NONE,
                    -1,
                    null,
                    (conn, res) => {
                        try {
                            const [variant] = conn.call_finish(res).deep_unpack();
                            resolve(variant.get_string()[0]);
                        } catch (e) {
                            reject(e);
                        }
                    }
                );
            });

            return state === 'active';
        } catch (e) {
            debug(`Service check failed for ${serviceName}:`, e);
            return false;
        }
    }

    async _readFileAsync(path) {
        const file = Gio.File.new_for_path(path);
        if (!file.query_exists(null)) {
            return null;
        }

        return new Promise((resolve) => {
            file.load_contents_async(null, (fileObj, res) => {
                try {
                    const [ok, contents] = fileObj.load_contents_finish(res);
                    resolve(ok ? contents : null);
                } catch (e) {
                    debug(`Failed to read ${path}:`, e);
                    resolve(null);
                }
            });
        });
    }

    async _listDirectory(path) {
        try {
            const dir = Gio.File.new_for_path(path);
            const enumerator = dir.enumerate_children(
                'standard::name',
                Gio.FileQueryInfoFlags.NONE,
                null
            );

            const children = [];
            let info;
            while ((info = enumerator.next_file(null))) {
                children.push(info.get_name());
            }
            enumerator.close(null);
            return children;
        } catch (e) {
            debug(`Failed to list directory ${path}:`, e);
            return [];
        }
    }

    _isCached(key) {
        const cached = this._cache[key];
        if (!cached) return false;
        const age = GLib.get_monotonic_time() / 1000000 - cached.timestamp;
        return age < this._cacheTimeout;
    }

    _setCache(key, value) {
        this._cache[key] = {
            value,
            timestamp: GLib.get_monotonic_time() / 1000000,
        };
    }
}

