/* -*- mode: js; js-indent-level: 2; indent-tabs-mode: nil -*- */

import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';

import { ExtensionPreferences, gettext as _ } from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

export default class PosturePreferences extends ExtensionPreferences {
    fillPreferencesWindow(window) {
        const settings = this.getSettings();

        window.set_default_size(400, 300);

        const page = new Adw.PreferencesPage({
            title: _('Posture'),
        });
        window.add(page);

        const generalGroup = new Adw.PreferencesGroup({
            title: _('General'),
        });
        page.add(generalGroup);

        // Position (string)
        const positionOptions = [
            ['left', _('Left')],
            ['center', _('Center')],
            ['right', _('Right')],
        ];
        const positionDropDown = Gtk.DropDown.new_from_strings(positionOptions.map(([, label]) => label));
        positionDropDown.valign = Gtk.Align.CENTER;
        const positionRow = new Adw.ActionRow({
            title: _('Panel Position'),
        });
        positionRow.add_suffix(positionDropDown);
        generalGroup.add(positionRow);

        const syncPositionFromSetting = () => {
            const current = settings.get_string('position');
            const idx = Math.max(0, positionOptions.findIndex(([id]) => id === current));
            positionDropDown.selected = idx;
        };
        syncPositionFromSetting();
        positionDropDown.connect('notify::selected', () => {
            const idx = positionDropDown.selected;
            settings.set_string('position', positionOptions[idx][0]);
        });
        settings.connect('changed::position', syncPositionFromSetting);

        // Update interval (integer)
        const updateIntervalSpin = Gtk.SpinButton.new_with_range(10, 300, 10);
        updateIntervalSpin.valign = Gtk.Align.CENTER;
        const updateIntervalRow = new Adw.ActionRow({
            title: _('Update Interval (seconds)'),
        });
        updateIntervalRow.add_suffix(updateIntervalSpin);
        generalGroup.add(updateIntervalRow);

        const syncIntervalFromSetting = () => {
            updateIntervalSpin.value = settings.get_int('update-interval');
        };
        syncIntervalFromSetting();
        updateIntervalSpin.connect('value-changed', (spin) => {
            settings.set_int('update-interval', spin.value);
        });
        settings.connect('changed::update-interval', syncIntervalFromSetting);
    }
}

