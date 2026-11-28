// Builds the home page globe's land dots (public/globe/land.bin) from Natural
// Earth's 1:50m country borders (the world-atlas package). Run when the map or
// the dot density should change:
//
//   node scripts/build-globe-dots.mjs
//
// Evenly spaced points over the sphere (a Fibonacci lattice) are kept when they
// fall inside a country, and tagged with it. Countries too small to catch a
// point (Singapore, Malta…) get one dot at their centre so they stay visible.
//
// File layout (little-endian):
//   "RJG1"  uint32 header length  header JSON (padded to 4 bytes)
//   Int16[count] latitude × 100   Int16[count] longitude × 100   Uint8[count] country index
// The header holds { count, countries: [{ name, center: [lat, lng] }] }.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { geoArea, geoBounds, geoCentroid, geoContains } from "d3-geo";
import { feature } from "topojson-client";

const POINTS = 60_000;

// Natural Earth's short names, spelled out; and the two the site spells differently.
const NAMES = {
  "United States of America": "United States",
  "Dominican Rep.": "Dominican Republic",
  "Bosnia and Herz.": "Bosnia and Herzegovina",
  "Central African Rep.": "Central African Republic",
  "Dem. Rep. Congo": "DR Congo",
  "Eq. Guinea": "Equatorial Guinea",
  "S. Sudan": "South Sudan",
  "N. Cyprus": "Northern Cyprus",
  "W. Sahara": "Western Sahara",
  "Solomon Is.": "Solomon Islands",
  "Falkland Is.": "Falkland Islands",
  "Fr. Polynesia": "French Polynesia",
  "Fr. S. Antarctic Lands": "French Southern Lands",
  "Antigua and Barb.": "Antigua and Barbuda",
  "St. Vin. and Gren.": "St Vincent and the Grenadines",
  "St. Kitts and Nevis": "St Kitts and Nevis",
  "Macedonia": "North Macedonia",
  "eSwatini": "Eswatini",
  "Faeroe Is.": "Faroe Islands",
  "Marshall Is.": "Marshall Islands",
  "Cayman Is.": "Cayman Islands",
  "Turks and Caicos Is.": "Turks and Caicos Islands",
  "British Virgin Is.": "British Virgin Islands",
  "U.S. Virgin Is.": "US Virgin Islands",
  "N. Mariana Is.": "Northern Mariana Islands",
  "Cook Is.": "Cook Islands",
  "Pitcairn Is.": "Pitcairn Islands",
  "Wallis and Futuna Is.": "Wallis and Futuna",
  "S. Geo. and the Is.": "South Georgia",
  "Heard I. and McDonald Is.": "Heard and McDonald Islands",
  "Ashmore and Cartier Is.": "Ashmore and Cartier Islands",
  "Br. Indian Ocean Ter.": "British Indian Ocean Territory",
  "Indian Ocean Ter.": "Australian Indian Ocean Territories",
  "St. Pierre and Miquelon": "St Pierre and Miquelon",
};

const topology = JSON.parse(readFileSync(new URL("../node_modules/world-atlas/countries-50m.json", import.meta.url), "utf8"));
const countries = feature(topology, topology.objects.countries).features.map((country) => {
  // The country's main landmass: France's centre is in France, not between it and Guiana.
  const parts = country.geometry.type === "MultiPolygon" ? country.geometry.coordinates.map((coordinates) => ({ type: "Polygon", coordinates })) : [country.geometry];
  const main = parts.reduce((best, part) => (geoArea(part) > geoArea(best) ? part : best));
  const [lng, lat] = geoCentroid(main);
  return { name: NAMES[country.properties.name] ?? country.properties.name, feature: country, bounds: geoBounds(country), center: [lat, lng] };
});

const inBounds = ([[west, south], [east, north]], lng, lat) =>
  lat >= south && lat <= north && (west <= east ? lng >= west && lng <= east : lng >= west || lng <= east);

const lat = [];
const lng = [];
const owner = [];
const golden = Math.PI * (3 - Math.sqrt(5));
for (let i = 0; i < POINTS; i++) {
  const y = 1 - (2 * (i + 0.5)) / POINTS;
  const latitude = (Math.asin(y) * 180) / Math.PI;
  let longitude = ((((i * golden) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) * (180 / Math.PI);
  if (longitude > 180) longitude -= 360;
  const index = countries.findIndex((country) => inBounds(country.bounds, longitude, latitude) && geoContains(country.feature, [longitude, latitude]));
  if (index === -1) continue;
  lat.push(latitude);
  lng.push(longitude);
  owner.push(index);
}

// One dot for every country the lattice missed.
const caught = new Set(owner);
countries.forEach((country, index) => {
  if (caught.has(index)) return;
  lat.push(country.center[0]);
  lng.push(country.center[1]);
  owner.push(index);
});

const header = JSON.stringify({
  count: lat.length,
  countries: countries.map(({ name, center }) => ({ name, center: center.map((value) => Math.round(value * 100) / 100) })),
});
const headerBytes = Buffer.from(header, "utf8");
const padded = Math.ceil(headerBytes.length / 4) * 4;
const count = lat.length;
const buffer = Buffer.alloc(8 + padded + count * 5);
buffer.write("RJG1", 0, "ascii");
buffer.writeUInt32LE(padded, 4);
headerBytes.copy(buffer, 8);
buffer.fill(0x20, 8 + headerBytes.length, 8 + padded);
let offset = 8 + padded;
for (let i = 0; i < count; i++, offset += 2) buffer.writeInt16LE(Math.round(lat[i] * 100), offset);
for (let i = 0; i < count; i++, offset += 2) buffer.writeInt16LE(Math.round(lng[i] * 100), offset);
for (let i = 0; i < count; i++, offset += 1) buffer.writeUInt8(owner[i], offset);

mkdirSync(new URL("../public/globe/", import.meta.url), { recursive: true });
writeFileSync(new URL("../public/globe/land.bin", import.meta.url), buffer);
console.log(`globe: ${count} land dots across ${caught.size} countries (+${countries.length - caught.size} tiny ones), ${(buffer.length / 1024).toFixed(1)} KB`);
