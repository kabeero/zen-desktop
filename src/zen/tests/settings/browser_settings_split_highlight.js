/* Any copyright is dedicated to the Public Domain.
   https://creativecommons.org/publicdomain/zero/1.0/ */

"use strict";

// The Split View group of the Appearance pane, which sets how the selected
// pane is highlighted.

const kWidthPref = "zen.splitView.highlight.width";
const kOpacityPref = "zen.splitView.highlight.opacity";
const kColorPref = "zen.splitView.highlight.color";

function slide(win, slider, value) {
  slider.value = value;
  slider.dispatchEvent(new win.Event("input", { bubbles: true }));
}

add_task(async function test_split_highlight_controls() {
  await SpecialPowers.pushPrefEnv({
    set: [
      [kWidthPref, 2],
      [kOpacityPref, 100],
      [kColorPref, ""],
    ],
  });
  const win = await openSettingsWindow(() => ZenSettings.open("appearance"));
  ok(isPaneShown(win, "appearance"), "The Appearance pane is shown");
  const doc = win.document;
  const $ = id => doc.getElementById(`zen-settings-split-highlight-${id}`);
  const dependentRows = [...doc.querySelectorAll("[data-needs-split-border]")];

  // Width
  is($("width").value, "2", "The width slider shows the pref");
  slide(win, $("width"), 5);
  is(Services.prefs.getIntPref(kWidthPref), 5, "Sliding sets the width");
  await TestUtils.waitForCondition(
    () => $("width-value").textContent == "5 px",
    "The width is shown next to the slider"
  );

  slide(win, $("width"), 0);
  is(Services.prefs.getIntPref(kWidthPref), 0, "The width can be 0");
  await TestUtils.waitForCondition(
    () => $("width-value").textContent == "Off",
    "A width of 0 reads as Off"
  );
  is(
    $("width-description").dataset.l10nId,
    "zen-settings-split-highlight-width-off",
    "and says that no border is drawn"
  );
  ok(
    dependentRows.every(row => row.inert),
    "Without a border, its opacity and color can't be changed"
  );
  slide(win, $("width"), 2);
  ok(
    dependentRows.every(row => !row.inert),
    "With a border, they can be changed again"
  );

  // Opacity
  slide(win, $("opacity"), 40);
  is(Services.prefs.getIntPref(kOpacityPref), 40, "Sliding sets the opacity");
  await TestUtils.waitForCondition(
    () => $("opacity-value").textContent == "40%",
    "The opacity is shown next to the slider"
  );

  // Color
  ok($("color-reset").hidden, "While following the accent, there's no reset");
  $("color").value = "#123456";
  $("color").dispatchEvent(new win.Event("input", { bubbles: true }));
  is(
    Services.prefs.getStringPref(kColorPref),
    "#123456",
    "Picking a color sets it"
  );
  ok(!$("color-reset").hidden, "A picked color can be reset");
  $("color-reset").click();
  ok(
    !Services.prefs.prefHasUserValue(kColorPref),
    "Resetting goes back to the accent color"
  );
  ok($("color-reset").hidden, "and hides the reset button");

  await BrowserTestUtils.closeWindow(win);
  await SpecialPowers.popPrefEnv();
});
