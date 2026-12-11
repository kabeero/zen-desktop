/* This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/. */

const kSingleToolbarPref = "zen.view.use-single-toolbar";
const kExpandedSidebarPref = "zen.view.sidebar-expanded";
const kBackdropPref = "widget.windows.mica.toplevel-backdrop";
const kHighlightWidthPref = "zen.splitView.highlight.width";
const kHighlightOpacityPref = "zen.splitView.highlight.opacity";
const kHighlightColorPref = "zen.splitView.highlight.color";
const kAccentColorPref = "zen.theme.accent-color";

export class ZenSettingsAppearance {
  constructor(settings) {
    this.settings = settings;
    this.#initLayout();
    this.#initBackdrop();
    this.#initSplitHighlight();
  }

  /**
   * Binds a range input to an int pref. The pref is written while the slider
   * is dragged, so open windows show the change as it is made.
   *
   * @param {string} pref
   * @param {string} id The id of the range input.
   * @param {Function} describe Sets the text of the slider's value label.
   */
  #bindSlider(pref, id, describe) {
    const slider = document.getElementById(id);
    const output = document.getElementById(`${id}-value`);
    this.settings.watchPrefs([pref], () => {
      const value = Services.prefs.getIntPref(pref, 0);
      slider.value = value;
      slider.disabled = Services.prefs.prefIsLocked(pref);
      describe(output, parseInt(slider.value, 10));
    });
    slider.addEventListener("input", () => {
      Services.prefs.setIntPref(pref, parseInt(slider.value, 10));
    });
  }

  #initSplitHighlight() {
    this.#bindSlider(
      kHighlightWidthPref,
      "zen-settings-split-highlight-width",
      (output, width) => {
        if (width == 0) {
          document.l10n.setAttributes(
            output,
            "zen-settings-split-highlight-width-value-off"
          );
        } else {
          document.l10n.setAttributes(
            output,
            "zen-settings-split-highlight-width-value",
            { width }
          );
        }
      }
    );
    this.#bindSlider(
      kHighlightOpacityPref,
      "zen-settings-split-highlight-opacity",
      (output, opacity) => {
        document.l10n.setAttributes(
          output,
          "zen-settings-split-highlight-opacity-value",
          { opacity }
        );
      }
    );

    // Without a border there is nothing for the opacity and color to change.
    // The width's description says so instead.
    const widthDescription = document.getElementById(
      "zen-settings-split-highlight-width-description"
    );
    this.settings.watchPrefs([kHighlightWidthPref], () => {
      const hasBorder = Services.prefs.getIntPref(kHighlightWidthPref, 2) > 0;
      for (const row of document.querySelectorAll(
        "[data-needs-split-border]"
      )) {
        row.inert = !hasBorder;
      }
      document.l10n.setAttributes(
        widthDescription,
        hasBorder
          ? "zen-settings-split-highlight-width-description"
          : "zen-settings-split-highlight-width-off"
      );
    });

    const picker = document.getElementById(
      "zen-settings-split-highlight-color"
    );
    const reset = document.getElementById(
      "zen-settings-split-highlight-color-reset"
    );
    const description = document.getElementById(
      "zen-settings-split-highlight-color-description"
    );
    this.settings.watchPrefs([kHighlightColorPref, kAccentColorPref], () => {
      const color = Services.prefs.getStringPref(kHighlightColorPref, "");
      const followsAccent = !this.#toHex(color);
      // A color input can't be empty, so while the border follows the accent
      // color, the picker shows the accent color.
      picker.value =
        this.#toHex(color) ??
        this.#toHex(Services.prefs.getStringPref(kAccentColorPref, "")) ??
        "#000000";
      reset.hidden = followsAccent;
      document.l10n.setAttributes(
        description,
        followsAccent
          ? "zen-settings-split-highlight-color-accent"
          : "zen-settings-split-highlight-color-custom"
      );
      picker.disabled = reset.disabled =
        Services.prefs.prefIsLocked(kHighlightColorPref);
    });
    picker.addEventListener("input", () => {
      Services.prefs.setStringPref(kHighlightColorPref, picker.value);
    });
    reset.addEventListener("click", () => {
      Services.prefs.clearUserPref(kHighlightColorPref);
    });
  }

  /**
   * @param {string} color Any CSS color, including system colors.
   * @returns {string|null} The color as #rrggbb, which is the only form a
   *   color input takes, or null if it isn't a color.
   */
  #toHex(color) {
    const rgba = color && InspectorUtils.colorToRGBA(color, document);
    if (!rgba) {
      return null;
    }
    return (
      "#" +
      [rgba.r, rgba.g, rgba.b]
        .map(channel => Math.round(channel).toString(16).padStart(2, "0"))
        .join("")
    );
  }

  #initBackdrop() {
    const list = document.getElementById("zen-settings-backdrop");
    if (!list) {
      return;
    }
    document.getElementById("zen-settings-backdrop-group").hidden =
      !window.matchMedia("(-moz-windows-mica)").matches;
    this.settings.watchPrefs([kBackdropPref], () => {
      const backdrop = Services.prefs.getIntPref(kBackdropPref, 0);
      list.value = backdrop == 1 || backdrop == 2 ? String(backdrop) : "3";
      list.disabled = Services.prefs.prefIsLocked(kBackdropPref);
    });
    list.addEventListener("command", () => {
      Services.prefs.setIntPref(kBackdropPref, parseInt(list.value, 10));
    });
  }

  #initLayout() {
    const group = document.getElementById("zen-settings-layout");
    const options = [...group.querySelectorAll(".zen-settings-layout-option")];
    const currentLayout = () => {
      if (!Services.prefs.getBoolPref(kExpandedSidebarPref, true)) {
        return "collapsed";
      }
      return Services.prefs.getBoolPref(kSingleToolbarPref, true)
        ? "single"
        : "multiple";
    };
    const select = layout => {
      Services.prefs.setBoolPref(kExpandedSidebarPref, layout != "collapsed");
      Services.prefs.setBoolPref(kSingleToolbarPref, layout == "single");
    };
    this.settings.watchPrefs([kSingleToolbarPref, kExpandedSidebarPref], () => {
      const layout = currentLayout();
      group.dataset.value = layout;
      for (const option of options) {
        const isSelected = option.dataset.layout == layout;
        option.setAttribute("aria-checked", isSelected);
        option.tabIndex = isSelected ? 0 : -1;
      }
    });
    group.addEventListener("click", event => {
      const option = event.target.closest(".zen-settings-layout-option");
      if (option) {
        select(option.dataset.layout);
      }
    });
    group.addEventListener("keydown", event => {
      const offset = {
        ArrowRight: 1,
        ArrowDown: 1,
        ArrowLeft: -1,
        ArrowUp: -1,
      }[event.key];
      const index = options.indexOf(document.activeElement);
      const next = options[index + offset];
      if (offset && next) {
        event.preventDefault();
        next.focus();
        select(next.dataset.layout);
      }
    });
  }
}
