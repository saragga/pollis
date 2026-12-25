# MapLibre and Leaflet

## What Are MapLibre GL JS and Leaflet?

MapLibre GL JS and Leaflet are open-source JavaScript libraries that draw interactive maps in web pages. MapLibre GL JS draws the whole map on the graphics processor, from vector tiles, whose features it styles itself, or from pictures ([MapLibre Contributors (2026)](#ref-MLC2026a)). [Leaflet](https://leafletjs.com) is a small library, of about 42 KB, that lays pictures side by side and draws features over them as parts of the web page, and leaves the rest to plugins, of which its site lists several hundred. Pollis comes with both, and with seven plugins of Leaflet. MapLibre draws the maps of Pollis unless Leaflet is chosen, in the Map Library input of the Interactive Maps panel or in the list on the map.

## What Each Map Library Draws in Pollis

| On a map of Pollis | MapLibre | Leaflet |
|---|---|---|
| OpenStreetMap's own map, and layers of raster tiles | Yes | Yes |
| The five styles of OpenFreeMap | Yes | Yes, with a plugin |
| Points, lines and polygons, coloured by a column, with a legend | Yes | Yes |
| Turning and tilting the map, a globe | Yes | No |
| A slider of years, an old map swiped over today's | Yes | No |
| Names of the base map drawn over polygons | Yes, with OpenFreeMap | No |
| Height profile, moving lines, wind and currents | No | Yes, with plugins |
| A scan pulled by its corners, the deep zoom of a scan | No | Yes, with plugins |
| A national grid in place of Web Mercator | No | Yes, with a plugin |

A layer of tens of thousands of features moves more smoothly in MapLibre, which draws on the graphics processor ([MapLibre Contributors (2026)](#ref-MLC2026a)).

## The Plugins of Leaflet That Come With Pollis

| Plugin | What it draws | In Julia |
|---|---|---|
| [MapLibre GL Leaflet](https://github.com/maplibre/maplibre-gl-leaflet) | OpenFreeMap's vector tiles, as a layer of Leaflet | `style = "positron"`, or another style |
| [Ant Path](https://github.com/rubenspgcavalcante/leaflet-ant-path) | Lines that move from their first point to their last | `plugins = ["ant-path"]` |
| [Elevation](https://github.com/Raruto/leaflet-elevation) | The height profile of a line, under the map | `plugins = ["elevation"]` |
| [Velocity](https://github.com/onaci/leaflet-velocity) | Wind and currents, as moving lines coloured by speed | `Pollis.flow` |
| [DistortableImage](https://github.com/publiclab/Leaflet.DistortableImage) | An image without coordinates, pulled by its corners until it fits | `Pollis.scan` |
| [IIIF](https://github.com/mejackreed/Leaflet-IIIF) | A library's scan, down to its finest detail | `Pollis.iiif` |
| [Proj4Leaflet](https://github.com/kartena/Proj4Leaflet) | A map in a national grid | `Pollis.grid` |

Each is used with `Pollis.leaflet`, which takes the layers and the options of `Pollis.webmap`.

## Using Any Other Plugin of Leaflet

`Pollis.leaflet` takes the files of any plugin written for Leaflet 1.9, and a few lines of JavaScript that start it, in which `map` is the map, `L` is Leaflet, and `layers` holds the layers in the order given:

```julia
Pollis.leaflet(Pollis.layer("places.geojson"; name = "Places");
    plugins = ["Leaflet.Measure.js", "Leaflet.Measure.css"],
    start = "L.control.measure().addTo(map)")
```

The files are downloaded from the plugin's own page, whose instructions give the lines that start it. A plugin is a program that runs in the page of the map, so it should come from a source that is trusted; in a notebook, it runs only when the workspace is trusted.

## Pollis.leaflet, Pollis.flow, Pollis.scan, Pollis.iiif and Pollis.grid

`Pollis.leaflet(layers...; plugins, start, grid, options...)` makes a map that opens drawn by Leaflet. A route takes its profile from the heights in its points, `Pollis.layer([[(longitude, latitude, height), ...]])`. `Pollis.flow(longitudes, latitudes, east, north)` takes speeds on an evenly spaced grid, in metres per second. `Pollis.scan(image; corners, opacity)` takes the address of an image or a file; Copy Corners, on the map, copies where its corners were pulled to, for the code. `Pollis.iiif(address)` takes the address of an image's `info.json`. `Pollis.grid(code, definition; resolutions, origin)` describes a grid as PROJ does, and the levels of the tiles drawn in it.

## Why a Map Stays With One Library

A map that uses what only one library draws keeps to it: a globe, a slider of years, a swipe or an image beside the map to MapLibre, and wind, a scan, a national grid or another plugin to Leaflet. The Map Library list stays on such a map, and says what holds it when the other library is chosen. A scan by IIIF and a map in a national grid have no base map of the web either: the scan is not a place on the Earth's surface, and the tiles of OpenStreetMap and OpenFreeMap are cut in Web Mercator ([Ero (2026)](#ref-Ero2026a)).

## References

<a id="ref-Ero2026a"></a>Ero, Z. (2026). OpenFreeMap: free and open-source map hosting with OpenStreetMap data. [github.com/hyperknot/openfreemap](https://github.com/hyperknot/openfreemap)

<a id="ref-MLC2026a"></a>MapLibre Contributors (2026). MapLibre GL JS: interactive vector tile maps in the browser. [github.com/maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js)

## See Also
- [Factsheet](factsheet.md) · [Overview](overview.md) · [Base Map Styles](base-map-styles.md) · [Tile Usage and Attribution](tile-usage-and-attribution.md) · [Decision Guide](decision-guide.md)
