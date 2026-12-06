# Grand Reims Mobilités

## Overview

This integration brings the **Grand Reims Mobilités network** into Gladys: the tram and the buses of Reims (Grand Reims). It gives the **next departures, corrected in real time, with their delay**, at the stops you choose (three in the form, up to 10 more with a button), filtered by line and direction. Each stop becomes a device to show on a dashboard and to use in scenes.

The data come from the **official open data of the Grand Reims Mobilités network** (formerly Citura, Communauté urbaine du Grand Reims, published by Fluo Grand Est) under the Licence Ouverte 2.0 (Etalab): no account and no key. The **timetable** (GTFS) is asked again once a day, downloaded only when it changed, and kept by the integration. The **real time** (GTFS-RT) of the whole network is read in **one single request for all the followed stops**, every minute by default (every 10 minutes when no stop announces anything in the next half hour, at night).

Grand Reims Mobilités gives the **estimated time of its tram and buses for the next hour**: those departures have their estimated time and their delay. The others are the **timetable**, marked "(timetable)". **Cancelled trips** and **stops not served** (diversions) are shown; a tram or bus that has already passed is no longer announced, even if it was early.

Grand Reims Mobilités publishes **no traffic messages** in its open data (no alerts, works or announced diversions): the integration therefore shows none. The disruption messages stay on [grandreims-mobilites.fr](https://www.grandreims-mobilites.fr/).

This is a **cloud** integration: it contacts `api.grandest2.cityway.fr` (timetable, the open data platform of the Grand Est region) and `proxy.transport.data.gouv.fr` (real time). Nothing else leaves your network.

## Requirements

- Gladys Assistant 5.3.0 or later.
- Nothing else: the open data of Grand Reims Mobilités need no account and no key.

## Configuration

| Field                    | What to enter                                                                                                  |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Stop 1, 2, 3             | The name of the stop as written on it ("Opéra-Cathédrale", "Gare Centre") or the id of a platform ("596").     |
| Line                     | Only this line: "tram", "U1", "O2", "20" or "C". Empty: every line of the stop.                                |
| Direction                | Only the destinations holding these words: "Hôpital Debré", "Neufchâtel \| Gare Champ. TGV". Empty: both ways. |
| Reading of the real time | Every 30 seconds, every minute, every 2 minutes or every 5 minutes.                                            |
| Language of the texts    | Names of the devices, summaries and outputs of the scenes. Stop names and destinations stay in French.         |

A stop gathers the platforms of one name in one place: "Gare Centre" gives both ways of the tram and the buses of every bay. The **Find a stop** button gives the stops holding a few words, with the ids of their platforms and their lines ("Comédie [146, 147, 149, 150] → TRAM, U1, U7, U8"). A few words are enough when only one stop holds them. **Test the connection** asks for the timetable again and reads each stop right away.

A line is written as on the vehicle: "tram" (one line for the trunk and both branches, towards Hôpital Debré or Gare Champagne TGV), "U1" to "U8", "20" to "25", "O1" and "O2", "C" (the city centre shuttle), "E1" to "E7" (express), "S1" and "S2" (school). The stop names come in capitals in the open data: the integration writes them in title case and gives the common words their accents back ("Hôpital Debré"), but a few proper names stay without ("Saint-Andre"); type them either way.

More stops than the three of the form (home, work, school…): **Add a stop** takes the same three fields — stop, line, direction — and follows up to 10 more stops. **List the stops** shows every followed stop, numbered; **Remove a stop** takes that number (or the name). The added stops are kept in the configuration of Gladys, so in its backups.

## Usage

### Devices

In the **Discover** tab, create the devices you want: **Grand Reims Mobilités \<stop\>**, with the next departure as text ("TRAM → Hôpital Debré · 3 min (+2 min late)"), the wait of the next departure and of the following one (minutes), and the delay of the next one (minutes, published only when it is followed in real time).

At night, without a departure in the next three hours, the device gives the first departure of the morning.

### Dashboard widget

![The Reims departures widget at Gare Centre (generated illustration, not a screenshot)](https://raw.githubusercontent.com/William-De71/gladys-grand-reims-mobilites/main/docs/assets/widgets.en.png)

**Reims departures**: the next departures of a stop, compact. One row per line and destination, with its next two departures, each with its unit ("2 min · 17 min"; the time beyond an hour of waiting: "23:55 · 00:05"). A departure of another day gives its day ("tomorrow 05:30") and is then shown alone. Trips cancelled within the hour and stops not served are shown ("7 min · cancelled 18:58 · 22 min") and turn the row orange, like a delay of 5 minutes or more. When a row is too long, the departure after next goes first, then the cancellations: the next departure always stays. The **Trips shown** setting sets the number of rows. Choose a followed stop, or type any stop (and a line) in the widget settings. With **Several stops**, one widget shows several stop devices: those of one stop are merged under its name; for different stops, each stop starts with a row bearing its name.

### Scenes

Triggers, once per change (the first reading is only a baseline):

- **Grand Reims Mobilités: departure soon**: a departure of a followed stop leaves in 2, 3, 5, 10, 15 or 20 minutes, counted on its real-time estimate.
- **Grand Reims Mobilités: departure cancelled**: a trip of the next hour at a followed stop is cancelled, or does not serve the stop (diversion).

Each gives a ready-made sentence, `{{triggerEvent.data.summary}}`, and its values (line, destination, time, delay…). The **Grand Reims Mobilités: next departures** action returns the same kind of values, to put in a message or to test in a condition.

Examples:

- When the tram towards Hôpital Debré leaves Opéra-Cathédrale in 10 minutes → turn the hall lamp green.
- When a departure of your stop is cancelled → send the summary to your phone before you leave.
- Every weekday at 7:30 → read the next departures of your stop and have the kitchen speaker announce them.

### Transport

Cloud only: the data come from the internet. The timetable once a day, the real time of the whole network in one request.

## Troubleshooting

- **"Unknown or ambiguous"**: use **Find a stop**, then copy the exact name or a platform id; for a line, its name as on the vehicle ("tram", "U4", "20", "C").
- **"(timetable)" after a departure**: the trip is not followed in real time (Grand Reims Mobilités sends the next hour only); the time is the one of the timetable.
- **No departure in the typed direction**: the destinations are the last stops of the trips, sometimes shortened by Grand Reims Mobilités ("Hôpital Debré", "Neufchâtel", "Gare Champ. TGV", "C.C. Cernay"); empty the direction to see them all.
- **No traffic messages**: Grand Reims Mobilités does not publish them in its open data; see grandreims-mobilites.fr.
- **"The open data of Grand Reims Mobilités do not answer"**: the integration tries again at each reading; meanwhile, the departures come from the timetable kept.
- **To report a problem**: press **Diagnostic**, then copy the lines starting with "Grand Reims Mobilités diagnostic" from the Logs tab into a GitHub issue or a forum reply, with the versions of Gladys and of the integration.
