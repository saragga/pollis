# Interactive Maps — Factsheet

**OpenStreetMap base maps** put data on a map of streets, places, water and land made from OpenStreetMap, the map of the world that volunteers edit together ([Haklay and Weber (2008)](#ref-HW2008a)). The Interactive Maps panel, in the Explore menu, shows a place, or the features of a file read with DuckDB, on such a map in Pollis's browser, on OpenStreetMap's own tiles or OpenFreeMap's, made from the same data ([OpenStreetMap Foundation (2026)](#ref-OSMF2026a); [Ero (2026)](#ref-Ero2026a)). MapLibre GL JS or Leaflet draws it ([MapLibre Contributors (2026)](#ref-MLC2026a)).

| Item | Interactive Maps panel |
|---|---|
| **Purpose** | See where places and features are, over streets and names, and how a value varies across them |
| **Input** | A centre and a zoom, or a GeoJSON, GeoPackage, Shapefile, FlatGeobuf, KML or GPX file |
| **Core packages** | [DuckDB.jl](https://github.com/duckdb/DuckDB.jl), [Tables.jl](https://github.com/JuliaData/Tables.jl) |
| **Tabs** | Place, Features, Colour by Column |
| **Base maps** | OpenStreetMap, and Positron, Bright, Liberty, Dark and Fiord of OpenFreeMap |
| **Map libraries** | MapLibre, Leaflet |
| **Output** | An interactive map on a page in Pollis's browser, or in a notebook output: zoom, pan, and a click on a feature for its attributes |
| **Key choices** | The base map, the map library, the file's coordinate system, a SQL filter, and the column that colours the features |

## How Does the Interactive Maps Panel Draw a Map?

The Example Code of the Interactive Maps panel puts the features in a DuckDB table named `features`: the place as a point on the Place tab, or the features of a file read with `ST_Read` of DuckDB's spatial extension on the other two tabs ([DuckDB Labs and contributors (2026)](#ref-DDBL2026b)). `ST_Transform` moves them from the File Coordinate System input into longitude and latitude on WGS 84, which GeoJSON and web maps use ([Butler et al. (2016)](#ref-BDDGH...2016a)). The table is written as a GeoJSON layer, and `Pollis.webmap` puts the layer and the base map's name on a page in Pollis's browser, where MapLibre GL JS or Leaflet draws the base map and the layer on it ([MapLibre Contributors (2026)](#ref-MLC2026a)).

## The Two Lists on Every Map: Base Map and Map Library

Every map of `Pollis.webmap` has two lists at its top right, whichever choices it opens with. Base Map changes between OpenStreetMap's own map and the five styles of OpenFreeMap, and Map Library between MapLibre and Leaflet; the view, and the layers shown or hidden, stay as they were. After a choice, the map gives the options that keep it in the code, such as `style = "dark", library = "leaflet"`. The Base Map and Map Library inputs of the Interactive Maps panel write the same options, so a notebook made from the panel has them, and a panel made from that notebook has the inputs back. A map that needs what only one library draws stays with it, and says why.

## Pollis.webmap and Pollis.layer

`Pollis.webmap(layers...; style, library, center, zoom, title, globe)` makes a map, which opens on a page in Pollis's browser from the REPL, named after its title so that a map with the same title opens again in its tab, and is drawn in the output of a cell in a notebook. Each layer is a `Pollis.layer(geojson; name, color, column, opacity)`, where `geojson` is a GeoJSON text or the path of a GeoJSON file in longitude and latitude, or a `Pollis.layer(points; names)` of points and curves computed in Julia, each a vector of longitude and latitude. Without `color` a layer takes a colour of the map's palette; with `column` its features are coloured by that property. `style` is `"openstreetmap"`, the default, one of the five styles of OpenFreeMap, or the address of any MapLibre style; `library` is `"maplibre"` or `"leaflet"`. Without `center`, the map fits every layer; `zoom` runs from 0, the whole world, to about 18, a few streets. `globe = true` draws the map on a globe that a drag turns. Several layers are drawn in the order given, the first at the bottom, with a legend for each.

## What the Next Steps of the Interactive Maps Panel Do

| Group | Action | What it shows |
|---|---|---|
| Visualise | Every Base Map | The same map on OpenStreetMap's own map and in OpenFreeMap's five styles |
| Visualise | Bounding Box | The features with the rectangle that holds them |
| Visualise | Route With Its Heights | A route moving along its line, with its height profile under the map |
| Visualise | Wind Around the Place | The wind now, as moving lines coloured by speed |
| Visualise | Old Plan Pulled by Its Corners | A plan without coordinates laid on today's map |
| Visualise | Deep Zoom of a Scan | A library's scan, down to its finest detail |
| Visualise | National Grid | The features on a map in a national grid |
| Diagnose | Coordinates in Range | Features without a geometry, outside longitude and latitude, or beyond 85.05 degrees |
| Diagnose | Layer Size | Kilobytes of GeoJSON, features and vertices by geometry type |
| Compare | MapLibre and Leaflet | The same map drawn by each library |
| Compare | Three Zoom Levels | The place three levels out, as given, and three levels in |
| Compare | All and Filtered Features | Every feature in grey and the filtered ones in colour |
| Compare | Simplified and Original | Vertices, size and shapes before and after simplification |
| Interpret | Map Scale | Metres a pixel covers at the place's latitude and zoom |
| Interpret | Distance from the Centre | The ten features nearest the centre, in km |
| Export | Save the Map Layer | The layer as map-layer.geojson in the folder |

## References

<a id="ref-BDDGH...2016a"></a>Butler, H., Daly, M., Doyle, A., Gillies, S., Hagen, S. and Schaub, T. (2016). The GeoJSON format. RFC 7946, Internet Engineering Task Force. [doi:10.17487/RFC7946](https://doi.org/10.17487/RFC7946)

<a id="ref-DDBL2026b"></a>DuckDB Labs and contributors (2026). duckdb-spatial: geospatial extension for DuckDB. [github.com/duckdb/duckdb-spatial](https://github.com/duckdb/duckdb-spatial)

<a id="ref-Ero2026a"></a>Ero, Z. (2026). OpenFreeMap: free and open-source map hosting with OpenStreetMap data. [github.com/hyperknot/openfreemap](https://github.com/hyperknot/openfreemap)

<a id="ref-HW2008a"></a>Haklay, M. and Weber, P. (2008). OpenStreetMap: user-generated street maps. *IEEE Pervasive Computing*, 7(4), 12–18. [doi:10.1109/MPRV.2008.80](https://doi.org/10.1109/MPRV.2008.80)

<a id="ref-MLC2026a"></a>MapLibre Contributors (2026). MapLibre GL JS: interactive vector tile maps in the browser. [github.com/maplibre/maplibre-gl-js](https://github.com/maplibre/maplibre-gl-js)

<a id="ref-OSMF2026a"></a>OpenStreetMap Foundation (2026). Tile usage policy. [operations.osmfoundation.org/policies/tiles](https://operations.osmfoundation.org/policies/tiles/)

## See Also
- [Overview](overview.md) · [Base Map Styles](base-map-styles.md) · [MapLibre and Leaflet](maplibre-and-leaflet.md) · [Vector Tiles and Raster Tiles](vector-and-raster-tiles.md) · [Tile Usage and Attribution](tile-usage-and-attribution.md) · [Web Mercator](web-mercator.md) · [Decision Guide](decision-guide.md)
