/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

// The selected pane's border, shadow and glow can be changed from the
// zen.splitView.highlight.* prefs.

const kWidthPref = "zen.splitView.highlight.width";
const kOpacityPref = "zen.splitView.highlight.opacity";
const kColorPref = "zen.splitView.highlight.color";
const kShadowPref = "zen.splitView.highlight.shadow";
const kGlowPref = "zen.splitView.highlight.glow";

// The drop shadow, as zen-tokens.css defines --zen-big-shadow.
const kDropShadowColor = "rgba(0, 0, 0, 0.24)";

function containerOf(tab) {
  return tab.linkedBrowser.closest(".browserSidebarContainer");
}

// Colors made with color-mix() serialize as color(srgb ...), so they are
// compared as rgba channels.
function rgba(color) {
  const { r, g, b, a } = InspectorUtils.colorToRGBA(color, document);
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
}

function borderOf(tab) {
  const style = getComputedStyle(containerOf(tab), "::after");
  return { width: style.borderTopWidth, color: rgba(style.borderTopColor) };
}

function shadowOf(tab) {
  return getComputedStyle(containerOf(tab)).boxShadow;
}

// -moz-pref() media queries only see a pref change on a later tick.
async function waitForShadow(tab, test, message) {
  await TestUtils.waitForCondition(
    () => test(shadowOf(tab)),
    `${message}: ${shadowOf(tab)}`
  );
  ok(true, message);
}

async function withSelectedPane(callback) {
  await basicSplitNTabs(async tabs => {
    gBrowser.selectedTab = tabs[0];
    await TestUtils.waitForCondition(
      () => containerOf(tabs[0]).classList.contains("deck-selected"),
      "The first pane should be selected"
    );
    await callback(tabs);
  });
}

add_task(async function test_Default_Border_Is_2px() {
  await withSelectedPane(async ([tab]) => {
    is(borderOf(tab).width, "2px", "The border should be 2px by default");
  });
});

add_task(async function test_Border_Width_Follows_Pref() {
  await withSelectedPane(async ([tab]) => {
    for (const [value, expected] of [
      [4, "4px"],
      [0, "0px"],
      [9, "6px"],
      [-3, "0px"],
    ]) {
      await SpecialPowers.pushPrefEnv({ set: [[kWidthPref, value]] });
      is(
        borderOf(tab).width,
        expected,
        `A width of ${value} draws ${expected}`
      );
      await SpecialPowers.popPrefEnv();
    }
  });
});

add_task(async function test_Custom_Color_And_Opacity() {
  await withSelectedPane(async ([tab]) => {
    const accentColor = borderOf(tab).color;

    await SpecialPowers.pushPrefEnv({ set: [[kColorPref, "#ff0000"]] });
    is(borderOf(tab).color, "rgba(255, 0, 0, 1)", "A picked color is used");

    await SpecialPowers.pushPrefEnv({ set: [[kOpacityPref, 50]] });
    is(
      borderOf(tab).color,
      "rgba(255, 0, 0, 0.5)",
      "The opacity fades the border"
    );
    await SpecialPowers.popPrefEnv();
    await SpecialPowers.popPrefEnv();

    await SpecialPowers.pushPrefEnv({ set: [[kColorPref, "not a color"]] });
    is(
      borderOf(tab).color,
      accentColor,
      "A color CSS can't read falls back to the accent color"
    );
    await SpecialPowers.popPrefEnv();

    is(
      borderOf(tab).color,
      accentColor,
      "Clearing the color goes back to the accent color"
    );
  });
});

add_task(async function test_Dragged_Pane_Uses_The_Picked_Color() {
  await withSelectedPane(async ([, other]) => {
    const container = containerOf(other);
    container.setAttribute("zen-split-dragging", "true");
    try {
      await SpecialPowers.pushPrefEnv({ set: [[kColorPref, "#00ff00"]] });
      is(
        rgba(getComputedStyle(container).borderTopColor),
        "rgba(0, 255, 0, 1)",
        "A pane being dragged takes the picked color"
      );
      await SpecialPowers.popPrefEnv();
    } finally {
      container.removeAttribute("zen-split-dragging");
    }
  });
});

add_task(async function test_Shadow_And_Glow_Can_Be_Turned_Off() {
  await withSelectedPane(async ([tab]) => {
    const hasDropShadow = shadow => shadow.includes(kDropShadowColor);
    ok(
      hasDropShadow(shadowOf(tab)),
      `The drop shadow is drawn by default: ${shadowOf(tab)}`
    );

    await SpecialPowers.pushPrefEnv({ set: [[kShadowPref, false]] });
    await waitForShadow(
      tab,
      shadow => !hasDropShadow(shadow),
      "Turning the shadow off removes it"
    );
    await SpecialPowers.popPrefEnv();

    await SpecialPowers.pushPrefEnv({
      set: [
        [kShadowPref, false],
        [kGlowPref, false],
      ],
    });
    await waitForShadow(
      tab,
      shadow =>
        shadow
          .split(/,(?![^(]*\))/)
          .every(part => part.includes("rgba(0, 0, 0, 0)")),
      "With both off, only transparent shadows are left"
    );
    await SpecialPowers.popPrefEnv();

    await waitForShadow(tab, hasDropShadow, "The drop shadow comes back");
  });
});
