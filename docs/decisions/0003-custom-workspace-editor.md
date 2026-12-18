# 0003: The custom workspace editor uses rich dropdowns in a dialog

_Date: 2026-12-14 · Status: accepted_

## Context

A custom workspace (see [0002](0002-workspace-is-standard-or-custom.md)) is edited value
by value: the image, its version and one option per resource category and spawn role.
Options have a description and may have a warning, and one is the category's default.
How many categories and options a provider defines is unknown.

Requirements that came up while trying designs:

- **Informed choice:** descriptions and warnings must be visible *before* choosing.
- **Only the options of the value being chosen** are shown, not all options of all
  categories at once.
- **Nothing moves on its own:** no field or dialog changes size because of a choice.
- **Context stays:** the rest of the workspace stays visible while choosing, close to
  where the user clicked, with few clicks.

## Decision

- The editor is a compact grid in the centered Change dialog: image, image version, and
  per spawn role every category, each with its description and a **rich dropdown**.
- The rich dropdown (`RichSelect`) is like GitHub's merge and watch menus: the list
  opens at the field, over the content, and shows each option's name, "(default)",
  description and warning. One click chooses. The field keeps its height; a chosen
  option with a warning shows a warning icon in it.
- The image and its version are two dropdowns of the same kind; choosing another
  family sets the family's default version.
- `RichSelect` is built on **Radix Select** (`@radix-ui/react-select`), which handles
  keyboard use, screen readers, positioning and not being cut off by the dialog's
  scrolling.

## Rejected alternatives (tried)

1. **Native dropdowns with the chosen option's description and warning below.** The
   information only appeared after choosing, and fields grew and shrank with it, moving
   everything below.
2. **The same, in a dialog with a fixed height (60% of the window).** The height was
   arbitrary, the dialog scrolled while screen space was left, and fields below a
   warning still moved.
3. **A side panel with an overview and a separate choosing view per value** (Edit →
   list of options → back). Stable in size, but the panel was far from where the user
   clicked, choosing hid the rest of the workspace, and every change took several
   clicks. Felt less clear and clunky.

Not tried: all options of all categories as radio lists (too long for an unknown number
of categories), and a second dialog on top for choosing (stacked dialogs).

## Consequences

- New dependency `@radix-ui/react-select` (MIT), with Floating UI for positioning. The
  bundle grows; the other Radix packages in `package.json` were unused before this.
  Risk: Radix is maintained by a company and its pace has varied; with the MIT license
  the code stays usable, and `RichSelect` is the only place to change if it is replaced.
- Switching between the cards and the editor changes the dialog's height; that is a
  deliberate navigation and was found acceptable.
- Lesson: compare interaction patterns in real products (here GitHub's menus) before
  implementing; two of the three failed attempts would have been visible there.
