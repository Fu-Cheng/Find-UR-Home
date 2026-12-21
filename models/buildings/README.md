# Building modules for the True Form town

Landmark models live here, one glTF .json (embedded buffers; the artifact can't serve .glb) plus .glb per building.
`index.json` lists them: `{id, name, name_en, file, glb, x, z, rot, w, d, h, osm, poly}`.
Units are town units (1 = 4 m, x east, z south), origin = footprint centre on the ground; the town places
each model at (x, 0, z) rotated by `rot`. Heights are toy scale (towers about 11-16, malls 3.5-4.5).

Which models the game uses: `map/buildings.json` -> `{"use":["taipei101","twtc-hall1",...]}`.
On load the town (src/town.js, placeMod) finds the OSM building whose footprint contains (x, z), drops its
extruded box, keeps the footprint as collision, and swaps materials to MeshToonMaterial (colour, map, vertex
colours, emissive kept) with the see-through cutaway and shadows. The gym model keeps the GYM door and sign.
A model that fails to load leaves the plain footprint. Keep each model light (< ~20k triangles).
