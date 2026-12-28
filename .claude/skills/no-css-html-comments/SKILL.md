---
name: no-css-html-comments
description: Never add comments to CSS or HTML files in the S2N Solution site. Use whenever creating, editing or reviewing any .css or .html file in this project (styles, tokens, views, partials, styleguide) — no /* … */ and no <!-- … -->, with one exception for the check-allow marker that scripts/check.js reads.
---

# No comments in CSS and HTML (S2N)

Do not add comments to `.css` or `.html` files. This covers new files, new blocks in existing files, and `<style>` blocks inside HTML.

## Rules

1. **No `/* … */` in CSS and no `<!-- … -->` in HTML.** That includes section dividers, file headers, explanations, TODOs and commented-out code.
2. **Make the code say it instead.** Use a clear class name, custom property or partial name.
3. **Put a reason that must be kept elsewhere:** design decisions go in `docs/decisions.md`; anything else goes in the commit message or the reply to the user.
4. **Leave existing comments alone** unless the user asks to remove them. They are not a pattern to copy into new code.

## The one exception

`scripts/check.js` reads this marker to allow a rule on one line:

```css
display: none !important; /* check-allow: important — [hidden] must always win */
```

- Keep the existing markers; removing one makes `npm run check` fail.
- Add a new one only when the rule really has to be broken, on the same line, in exactly this format. First try to write the CSS so that no marker is needed.

## Before finishing

Look at the added lines of the diff (and at whole new files, which `git diff` does not show). The only comments there should be `check-allow` markers.
