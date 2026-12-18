# Comet Showcase

Five page-builder elements for portfolios. Upload `examples/extensions/comet-showcase.zip` in **Website Settings → Extensions**, allow its script and reload an open builder. The elements appear in the **Showcase** group. Editor texts are available in German.

- **Portrait hero**: your name in large type next to a portrait. Choose Split for an edge-to-edge image or Orbit for a circular portrait with an orbital line. An optional short line above the name can introduce your role. Add a second image for the dark theme and the portrait changes with the theme. The pointer, or a tap, reveals the other image through a lens. Elements placed inside, such as buttons, appear below the introduction.
- **Project tile**: a cover with title, year and short description. Without a cover, the title fills its place.
- **Project row**: one line of a project index with year, title, description and a small cover. Place a Field element inside to show categories as badges.
- **Project facts**: year, client, type of work and links for a project page. Empty facts and links are left out. Place a Field element inside to list technologies.
- **Journey**: up to six stages, each with a period, title, text and image.

The script belongs to Portrait hero: it moves the lens and follows the theme. Without it, the portraits still change when a visitor picks a theme. The opening hint on Split and the sweep between themes are skipped for visitors who prefer reduced motion.

## Lists of projects

Place a Project tile or Project row in a **Collection** and bind its properties to your fields. Two classes, set on the Collection under **Style → CSS class**, change the list:

| Class | Use with | Result |
| --- | --- | --- |
| `showcase-mosaic` | Project tiles, two columns | Rows alternate between wide-narrow and narrow-wide; a last odd tile fills its row |
| `showcase-index` | Project rows, one column | Rows without gaps, with a closing line |

## Responsive images

The covers use `{{image.srcset}}`, which lists every size the CMS has for a media property, so phones do not load the original upload:

```html
<img src="{{image}}" srcset="{{image.srcset}}" sizes="(min-width: 768px) 50vw, 100vw" alt="{{image.alt}}">
```

It must be the only value in `srcset`. The extension needs a CMS version whose template compiler supports it.

## Developing and packaging

```sh
npm run extensions -- validate examples/extensions/comet-showcase
npm run extensions -- pack examples/extensions/comet-showcase examples/extensions/comet-showcase.zip
```
