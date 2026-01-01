/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

import St from 'gi://St';
import Clutter from 'gi://Clutter';

import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';
import * as PopupMenu from 'resource:///org/gnome/shell/ui/popupMenu.js';

import { SecurityChecker } from './security.js';
import { computeSecurityScore, getStatusColor, getStatusIcon, formatSecurityReport } from './status.js';
import { debug } from './logger.js';

export class PostureIndicator {
    constructor({ uuid, settings }) {
        this._uuid = uuid;
        this._settings = settings;
        this._checker = new SecurityChecker();

        this._button = null;
        this._panelLabel = null;
        this._statusItem = null;
        this._reportItem = null;
        this._copyButton = null;

        this._lastChecks = null;
        this._lastScore = null;
    }

    create() {
        this._button = new PanelMenu.Button(0.0, 'Posture', false);

        this._panelLabel = new St.Label({
            text: '🛡️',
            style_class: 'secposture-panel-label',
        });
        this._panelLabel.y_align = Clutter.ActorAlign.CENTER;
        this._panelLabel.y_expand = true;

        this._button.add_child(this._panelLabel);

        const menu = this._button.menu;

        // Status summary item
        this._statusItem = new PopupMenu.PopupMenuItem('', { reactive: false, can_focus: false });
        this._statusItem.label.add_style_class_name('secposture-status-popup');
        this._statusItem.label.x_expand = true;
        menu.addMenuItem(this._statusItem);

        // Separator
        menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        // Detailed report item
        this._reportItem = new PopupMenu.PopupMenuItem('', { reactive: false, can_focus: false });
        this._reportItem.label.add_style_class_name('secposture-report-popup');
        this._reportItem.label.x_expand = true;
        this._reportItem.label.clutter_text.set_line_wrap(true);
        this._reportItem.label.clutter_text.set_line_wrap_mode(Clutter.WrapMode.WORD);
        menu.addMenuItem(this._reportItem);

        // Copy report button
        this._copyButton = new PopupMenu.PopupMenuItem('Copy Report', { reactive: true });
        this._copyButton.connect('activate', () => this._copyReport());
        menu.addMenuItem(this._copyButton);

        // Refresh when menu opens
        this._button.menu.connectObject('open-state-changed', (_menu, isOpen) => {
            if (isOpen) {
                this.update();
            }
        }, this);
    }

    addToPanel(position) {
        Main.panel.addToStatusArea(this._uuid, this._button, 0, 'right');
        this.setPosition(position);
    }

    setPosition(position) {
        if (!this._button) return;

        const container = this._button.container;
        if (!container) return;

        const parent = container.get_parent();
        if (!parent) return;

        parent.remove_child(container);

        if (position === 'left') {
            Main.panel._leftBox.insert_child_at_index(container, -1);
        } else if (position === 'center') {
            Main.panel._centerBox.insert_child_at_index(container, -1);
        } else {
            Main.panel._rightBox.insert_child_at_index(container, -1);
        }
    }

    async update() {
        try {
            const checks = await this._checker.checkAll();
            const score = computeSecurityScore(checks);

            this._lastChecks = checks;
            this._lastScore = score;

            const color = getStatusColor(score.percentage);
            const icon = getStatusIcon(score.percentage);

            // Update panel label
            if (this._panelLabel) {
                this._panelLabel.set_text(icon);
                this._panelLabel.remove_style_class_name('secposture-green');
                this._panelLabel.remove_style_class_name('secposture-yellow');
                this._panelLabel.remove_style_class_name('secposture-red');
                this._panelLabel.add_style_class_name(`secposture-${color}`);
            }

            // Update status item
            if (this._statusItem?.label) {
                const statusText = `Security: ${score.percentage}% (${score.score}/${score.maxScore})`;
                this._statusItem.label.set_text(statusText);
                this._statusItem.label.remove_style_class_name('secposture-green');
                this._statusItem.label.remove_style_class_name('secposture-yellow');
                this._statusItem.label.remove_style_class_name('secposture-red');
                this._statusItem.label.add_style_class_name(`secposture-${color}`);
            }

            // Update report
            if (this._reportItem?.label) {
                const report = formatSecurityReport(checks, score);
                this._reportItem.label.set_text(report);
            }
        } catch (e) {
            debug('Update failed:', e);
            if (this._panelLabel) {
                this._panelLabel.set_text('⚠️');
            }
        }
    }

    _copyReport() {
        if (!this._lastChecks || !this._lastScore) return;

        const report = formatSecurityReport(this._lastChecks, this._lastScore);
        const clipboard = St.Clipboard.get_default();
        clipboard.set_text(St.ClipboardType.CLIPBOARD, report);
    }

    destroy() {
        if (this._button) {
            this._button.destroy();
            this._button = null;
        }
        this._panelLabel = null;
        this._statusItem = null;
        this._reportItem = null;
        this._copyButton = null;
        this._checker = null;
    }
}

