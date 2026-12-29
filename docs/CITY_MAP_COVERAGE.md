# India city maps and languages

The public guide and dashboard share a searchable catalogue of city and locality reference points. Search by place, state, or an included alternate name. The public guide preserves the selected city and language in its share link.

The catalogue contains 407 reference points, including metropolitan, regional and smaller places. It is a practical selection, not an official tier classification or an exhaustive list of every Indian settlement. When a search has no match, the picker offers an external OpenStreetMap search for the entered place in India. Coordinates represent approximate map centers. They do not establish service boundaries, responder availability or emergency coverage.

## Data and regeneration

The bundled `india-cities-source.csv` comes from [SimpleMaps India Cities](https://simplemaps.com/data/in-cities/), which publishes the subset under the MIT license. The generator normalizes accents and selected names and adds approximate reference points for additional regional cities and capitals. The original dataset may contain localities and duplicate place names.

Run `node scripts/generate-indian-cities.mjs` from the repository root to regenerate `src/data/indianCityCatalog.ts`. Review changes to names and coordinates before publishing.

## Map behavior

The public guide offers an OpenStreetMap street reference after the visitor selects Show map. Opening the external map or loading the embed contacts OpenStreetMap. No device location is requested by this map.

Dashboard city selection changes the street reference center. Incident and vehicle plots depend on available feed records and coordinates. The current incident feed loads up to 50 records, so the map cannot establish complete coverage for any city. No city is confirmed for emergency dispatch by its presence in the catalogue.

## Languages

The public guide offers English, Hindi, Telugu, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Urdu, Assamese and Odia. Urdu uses right-to-left layout. The dashboard offers the same language choices, with English fallback for untranslated interface text. Some dashboard translations depend on the configured translation provider.

Have native speakers review safety guidance and interface translations before public release. The standalone Lovable information site is a separate deployment and does not automatically receive these repository changes.

## Standalone guide

Open `public/firebuddy-guide.html` in a browser to use the guide without installing the dashboard. It includes the language selector, searchable place catalogue and on-demand maps. Internet access is needed for OpenStreetMap. The file can also be served as a static page. Sharing a hosted link requires hosting the file first.

After changing the guide translations or city catalogue, run `npm run guide:build` to regenerate this file. The source template is `scripts/public-guide.template.html`.
