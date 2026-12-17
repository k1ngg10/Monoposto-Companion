# Custom championship grid

Start a new championship and choose **Edit teams & drivers**. Choose any one of the 12 slots, then select a replacement. The original drivers remain in those seats. The Drivers tab lets you load a preset pair, choose a free driver, swap two drivers, or create a driver by name, number, age, speed and risk. Apply the grid, select your own constructor and finish the normal setup. Closing the editor without applying discards the draft.

The original preset keeps the 12 teams from this project. The second preset includes all 11 [2026 F1 constructors](https://www.formula1.com/en/teams) plus Porsche as the required 12th entrant. It retains the companion's existing drivers and numbers for the nine shared teams. Alpine uses Gasly and Colapinto. Racing Bulls uses Lawson and Lindblad. Any slot, including Porsche, can be replaced.

Extra teams use fantasy budgets, existing sponsor contracts, and development curves matched to starting power. Ratings, headquarters, numbers and engine pairings are gameplay choices. They should not be taken as real commercial or sporting arrangements. Customer teams can choose any of 13 suppliers. The original works teams retain their factory allocations.

The setup applies to this companion only. It does not change the separate racing game. Existing careers keep their grids. Export a backup in Settings before deleting an existing career. Run the app with `node server.js` and the regression suite with `node --test`.

## Logo sources

- [Alpine racing mark on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Alpine_logo.png) and the [Formula 1 Racing Bulls team page](https://www.formula1.com/en/teams/racing-bulls) supply the two additional F1 team marks. Each has a local fallback.
- The local manufacturer badges in `assets/logos/grid-*.png` are from [Car Logos Dataset](https://github.com/filippofilip95/car-logos-dataset/tree/v2.8.0/logos/optimized), which records the [original brand image sources](https://github.com/filippofilip95/car-logos-dataset/blob/v2.8.0/logos/data.json). The Racing Bulls fallback is from the [2026 team logo collection](https://github.com/teresakrchen/f1-team-logo-2026).
- The original logos and circuit maps are still in place. All marks belong to their respective owners. This is an unofficial fan project.
