# Comet Essentials

The CometCMS builder extension: Before / after, Callout, Card, Logo bar, Feature, Maps, OS Download, Pricing plan, Slideshow, Stats, Testimonial and Vertical Text. They appear in their own **Essentials** group of the elements palette. Extension ID: `cometcms/essentials`.

Validate and extension from the repository root:

```sh
npm run extensions -- validate examples/extensions/comet-essentials
npm run extensions -- pack examples/extensions/comet-essentials examples/extensions/comet-essentials.zip
```

Install the ZIP in **Website Settings → Extensions**. Before / after, Logo bar, Maps, OS Download, Slideshow and Stats include JavaScript, which an administrator must allow during installation.

The Style controls apply to each block wrapper. Main surfaces use overridable background defaults, text inherits the wrapper color, and link defaults yield to the Link color control. Internal accents and map viewports retain their own colors. Reinstall the extension ZIP to update an existing installation.

Card's **Accent color → None** removes its colored top border and lets its link inherit the text color. Feature uses the shared searchable site icon picker. Updating an older Feature definition asks for confirmation because its icon property changes from an enum to an icon; saved values outside the new catalog fall back to the check icon. Empty Before / after labels omit their label boxes.

Stats has a **Number color** picker for its numbers and suffixes. Leave it unset to use the theme accent color; labels keep their own color.

Before / after compares two media images with matching crops, editable labels, four aspect ratios, an initial split and an optional caption. On published pages, drag across the image or Tab to the divider and use the arrow keys or Home/End. The native range control is visually hidden; keyboard focus is shown on the divider. Both images remain visible side by side without JavaScript or if an image fails to load. Image descriptions come from media alt text.

Testimonial displays a quote, name, role and company, with an optional portrait and one-to-five-star rating. Choose left or centered alignment. Quotes and attribution are translatable and bindable; ratings include an editable accessible label. No JavaScript is needed.

Callout, Card, Pricing plan, Logo bar and Slideshow use the builder's shared link picker for content entries, listing pages, the homepage, the current page, anchors and external URLs. Internal page links can open in the site's modal; links can also open in a new tab. Link labels stay separately editable.

Maps accepts a location as decimal `latitude, longitude`, an accessible location name, and a zoom slider (1–19). Coordinates locate the pin; the name labels the map for assistive technology and is not a search query. Zoom buttons sit inside the map at bottom-left, with the full-map link and attribution at bottom-right. The map has no title or coordinates bar. It uses OpenStreetMap raster tiles and loads only the visible area. No API key is required. Builder and full-page previews run the block scripts, including the interactive map. See the [OpenStreetMap tile usage policy](https://operations.osmfoundation.org/policies/tiles/) when choosing a provider for production traffic.

Logo bar scrolls logos infinitely to the left or right, with configurable speed, logo height and spacing. Entries accept media and optional links. **Fade at edges** gradually makes logos transparent at both ends, over any background. **Grayscale** removes logo colors. Both switches are off by default and work without JavaScript. Pause on hover is optional; keyboard focus always stops motion, clears the edge fade and reveals the focused link. Reduced-motion preferences show a static, wrapping row. Without JavaScript the original row remains visible.

Slideshow overlays titles, captions, links and navigation on the slide images, with a dark gradient for readability. Slides without images use the block background. Long captions expand the slide, and slide selectors scroll horizontally on narrow screens. Autoplay has a **Pause on hover** toggle, enabled by default; leaving the slideshow resumes rotation. Keyboard focus and manual navigation stop autoplay for that instance, and reduced-motion preferences suppress it. Slide changes are announced to screen readers without a visible counter or play/pause button.

Vertical Text displays a heading rotated 90° clockwise (top to bottom), 90° counterclockwise (bottom to top), or stacked with upright letters. Choose H1–H6 and left, center or right alignment. It uses the theme's heading typography and the standard Style controls. Text is translatable and bindable, and remains one readable text node for screen readers, copying and search. Spaces become gaps between words in stacked mode. No JavaScript is needed.

OS Download provides a list of download buttons, each with an operating system, editable button label, optional caption, shared link picker and accent color. Add the Windows, Mac and Linux download URLs to the default entries; Android, iOS / iPadOS, ChromeOS and other / unknown are also supported. Multiple entries can target the same OS, for example separate Linux packages. **All downloads** highlights matches with a filled button and an editable recommendation label. **Matching OS only** hides alternatives when a linked entry matches. Detection runs locally, is best effort, and makes no network requests. Unknown or unconfigured platforms, disabled JavaScript and denied script permission leave all configured links visible. Entries without links are omitted. Builder previews detect the browser’s OS too.

The root `icon.png` is the full-color icon shown in the Extensions list. It is a transparent 192×192 PNG below 64 KiB.
