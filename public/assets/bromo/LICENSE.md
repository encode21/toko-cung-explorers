# Bromo terrain

This terrain, its height grid and both distant meshes are derived from the [Copernicus DEM GLO-30 surface model](https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM). The game reprojects the surface, compresses the southern approach, and grades roads and parking areas.

produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.

# Bromo roads

Roads beyond Jemplang, the crater stairway and landmark positions are derived from [OpenStreetMap](https://www.openstreetmap.org/copyright), © OpenStreetMap contributors, available under the Open Database License (ODbL) 1.0. The game smooths and grades these lines.

# Bromo horses

The horse is [Armored Horse](https://sketchfab.com/3d-models/armored-horse-98c3f1c40a6b422dba76bf5403e0a3d8) by naminoff, licensed [CC BY 4.0](http://creativecommons.org/licenses/by/4.0/) (credit in `horse.txt`). The game scales it, reduces its triangles and textures, and adds a tail and a walking rig with `art/world/horse.py`.
