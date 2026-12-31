# The Town Record

Every town gets one song that never ends. Each day, a town's real temperatures, rain and river levels become the next minute of its song.

Live at https://town-record.reloru.workers.dev

## How it works

- **A town's voice** (key, lead instrument, accompaniment) comes from its region and name, and never changes.
- **A day's readings** set the tempo, melody range, harmony, percussion and low notes. The rules are in `src/score.js`.
- **The recorder** runs twice an hour and saves each finished day for the joined towns. It fills in any of the last five days that are missing.
- **Any US town works** without joining. Its page is worked out from live data when someone opens it.
- **The browser sketch** (`public/app.js`) is a simple synth that plays the same score. Suno makes the finished songs.

## Data

| Source | Used for |
| --- | --- |
| api.weather.gov | current conditions, active alerts |
| api.water.noaa.gov | river gauges and flood stages |
| data.rcc-acis.org | daily station records, some from the 1800s |
| `zipcodes` on npm (BSD) | town names, ZIP codes and coordinates, built into `public/places.txt` |

None of them needs a key.

## API

| Request | Result |
| --- | --- |
| `GET /api/day?town=tx/crosby&date=1987-06-14` | readings and score |
| `GET /api/search?q=77532` | matching towns |
| `GET /api/towns` | joined towns |
| `GET /api/health` | counts and the latest recorded day |

These need `Authorization: Bearer <ADMIN_KEY>`:

| Request | Result |
| --- | --- |
| `GET /api/queue` | the next minute each town needs, as ready-to-send Suno arguments. Towns under a weather warning wait. |
| `POST /api/songs` `{town, date, clip_id, seconds}` | attach a finished Suno song |
| `DELETE /api/songs` `{town, date}` | remove a town's latest song |
| `POST /api/towns` `{town}` | join a town |
| `POST /api/record` | run the recorder now |

## Development

`npm install`, then `npm test` or `npm run dev`. Pushing to `main` tests and deploys. It uses the Actions secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` and `ADMIN_KEY`.
