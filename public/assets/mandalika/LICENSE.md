# Sirkuit Mandalika

Tribune, pit buildings, asphalt and gravel adapted from [Shanghai International Circuit 2018 layout](https://sketchfab.com/3d-models/shanghai-international-circuit-2018-layout-4d3365f4de6442a5ae56e8807c518c4f) by [Dave Love SketchFab](https://sketchfab.com/Tyler_Dave), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Selected meshes were separated, realigned, rematerialized and compressed. Textures were resized and converted to WebP.

## Track and terrain

The [course](https://www.openstreetmap.org/way/942267289) and [coastline](https://www.openstreetmap.org/#map=15/-8.9015/116.3030) are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The projected map and derived coastline data are available under the [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The pier, access road and offshore breakers are artistic additions.

The landscape uses [Copernicus DEM GLO-30](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). The game resamples the elevation, slopes the beach, and levels the circuit, access road and pit area.

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

Rebuild with `python3 art/world/mandalika.py lombok.osm lombok.tif` using the [OSM extract](https://api.openstreetmap.org/api/0.6/map?bbox=116.275,-8.935,116.338,-8.895) and [S09 E116 elevation tile](https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_S09_00_E116_00_DEM/Copernicus_DSM_COG_10_S09_00_E116_00_DEM.tif). Requires NumPy, Pillow, Shapely 2 and SciPy.
