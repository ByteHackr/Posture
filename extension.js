/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

import GLib from 'gi://GLib';

import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

import { PostureIndicator } from './lib/indicator.js';

export default class PostureExtension extends Extension {
    enable() {
        this._settings = this.getSettings();

        this._indicator = new PostureIndicator({
            uuid: this.uuid,
            settings: this._settings,
        });
        this._indicator.create();
        this._indicator.addToPanel(this._settings.get_string('position') || 'right');
        this._indicator.update();

        // Periodic update (every 30 seconds for security checks).
        this._updateIntervalId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, 30, () => {
            this._indicator?.update();
            return true;
        });

        // Settings signals (auto-cleaned via disconnectObject(this) in disable()).
        this._settings.connectObject(
            'changed::position', () => this._indicator?.setPosition(this._settings.get_string('position')),
            'changed::update-interval', () => {
                if (this._updateIntervalId) {
                    GLib.source_remove(this._updateIntervalId);
                }
                const interval = this._settings.get_int('update-interval');
                this._updateIntervalId = GLib.timeout_add_seconds(GLib.PRIORITY_DEFAULT, interval, () => {
                    this._indicator?.update();
                    return true;
                });
            },
            this
        );
    }

    disable() {
        if (this._updateIntervalId) {
            GLib.source_remove(this._updateIntervalId);
            this._updateIntervalId = 0;
        }
        this._settings?.disconnectObject(this);
        this._indicator?.destroy();
        this._indicator = null;
        this._settings = null;
    }
}

