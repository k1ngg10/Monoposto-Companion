<p align="center">
  <a href="https://k1ngg10.github.io/Monoposto-Companion/">
    <img src="docs/showcase/monoposto-porsche.jpg" width="100%" alt="Monoposto Companion — launch the simulator">
  </a>
</p>

<h1 align="center">Championship simulator</h1>

<p align="center">
  <strong><a href="https://k1ngg10.github.io/Monoposto-Companion/">Launch simulator →</a></strong>
  · <a href="docs/career.md">Career guide</a>
  · <a href="docs/custom-grid.md">Grid guide</a>
  · <a href="https://github.com/k1ngg10/Monoposto-Companion/issues">Feedback</a>
</p>

**Monoposto Companion** simulates car development, driver form and team finances across a custom grid. Choose any constructor, race in Monoposto and log your results. All 11 rivals keep developing while you manage your team.

The simulator calculates **five settings per team** on Monoposto’s 1–10 scale. Copy one car power rating and each driver’s speed and risk into the game.

![Custom grid editor with 27 constructors, 12 teams, 24 drivers and 22 rounds. The example grid mixes F1 teams with Lamborghini, BMW and Koenigsegg.](docs/showcase/grid-editor.jpg)

**Custom championships** · Choose 12 of 27 constructors. Replace any team, swap drivers between seats or create a driver with a name, race number, age, speed and risk rating.

Set your starting cash, facilities and car development independently. Customer teams can choose from **13 engine suppliers**. Works teams run their factory power units.

![Constructor R&D comparison with active upgrades, weekly development rates and wind tunnel allowances ranging from 70% for first to 120% for twelfth.](docs/showcase/constructors.jpg)

**Rival development** · The R&D matrix ranks cars by power and shows each rival’s active upgrade, factory level and weekly progress. After rounds **7 and 14**, the constructors’ standings reset wind tunnel allowances from **70% for first** to **120% for last**.

**100 development points add one level of car power.** The simulator tracks hundredths and rounds down for Monoposto. A car at **6.95** needs just 5 more points to reach 7. A car at **6.05** needs 95. Both currently race at 6.

![Four R&D departments covering 46 parts and 56 upgrades. Research options compare time, cost and failure risk. Manufacturing options show the cost of fitting one car or both.](docs/showcase/engineering.jpg)

**Research and manufacturing** · Develop 46 parts across aerodynamics, chassis, powertrain and durability. Compare the time, resource cost and failure risk of three research approaches before committing to a design.

Fit a part to one car first, or unlock dual production to equip both. Depending on how the part performs on track, the driver using it can gain or lose speed temporarily even if the team’s power slider stays the same.

![Expected finishes by car power. Power 1–4 targets P17–24, 5 targets P9–16, 6 targets P3–8 and 7–10 targets P1–3. Gold arrows show changed Monoposto settings.](docs/showcase/ratings.jpg)

**Driver form** · The simulator compares each driver’s last three finishes with the range expected for their car. Three P6 finishes can earn a speed boost at car power **5**. At car power **6**, P6 falls within the expected range.

**Driver risk** responds separately. Losing to a teammate three races in a row can raise risk. Repeated DNFs or a comfortable championship lead can lower it.

## Team management

| System | What you control |
| --- | --- |
| Sponsors and budget | Pick two of three partners each season. Compare signing cash, weekly income and performance bonuses. The third pays a retainer. |
| Power units | Report a DNF and inspect simulated damage across six component types. Reuse spares or budget for excess units. Grid drops are for reference only. |
| Facilities | Choose from 30 upgrades across engineering, personnel and corporate operations. Expand research capacity, unlock parallel builds or increase income. |
| Driver market | Track seats at risk, scout reserves and negotiate contracts after rounds 12 and 22. Car performance and fan rating affect who will sign. |
| Season transition | Focus on the current car, split development evenly or prioritise next season. Preview how regulation changes affect every constructor’s starting power. |

## Using the simulator with Monoposto

1. **Set up the grid.** Create a championship and copy the initial values from **World Standings & R&D Matrix → Monoposto 1–10 Sliders** into the game.
2. **Log your results.** In **Race Control**, enter results manually or import one or more screenshots. Check the remaining places, then save your actual Monoposto results.
3. **Apply the changes.** Copy the gold values into Monoposto by hand and confirm them in the companion. The sheet tracks changes for the entire grid.

Your save stays in your browser. Use **Settings → Export save (JSON)** for a backup and **Import championship backup** to restore it on another device.

<p align="center"><strong><a href="https://k1ngg10.github.io/Monoposto-Companion/">Open Monoposto Companion →</a></strong></p>

---

<details>
<summary><strong>Run locally and explore the code</strong></summary>

The app uses JavaScript modules and CSS. With Node.js installed, you can start it without installing packages or running a build.

```bash
git clone https://github.com/k1ngg10/Monoposto-Companion.git
cd Monoposto-Companion
node server.js
```

Open [127.0.0.1:3000](http://127.0.0.1:3000/). Run `node --test` from the project root in a second terminal.

| Directory | Contents |
| --- | --- |
| [data](data/) | Constructors, drivers, calendar, sponsors, power units and upgrade trees |
| [engine](engine/) | Saves, time, research, rival development, race results and contracts |
| [views](views/) | Championship setup and management screens |
| [css](css/) | Fonts, layout and team colours |
| [assets](assets/) | Local logos and other artwork |
| [tests](tests/) | Regression tests |

</details>

<details>
<summary><strong>Fan project, credits and rights</strong></summary>

This is an **unofficial, fan-made, non-commercial project**, built for personal entertainment. It is **not affiliated with, endorsed by, or connected to** Formula 1, the FIA, the Monoposto game or its developers, or any real-world racing team, driver, or company mentioned in it.

All company names, team names, sponsor names, logos and other trademarks shown in this project belong to their respective owners. They are used for identification and fan purposes only, and no copyright or trademark infringement is intended. If you are a rights holder and would like any material removed, please [open an issue](https://github.com/k1ngg10/Monoposto-Companion/issues) and it will be taken down.

Players configure their own single-player championships. Ratings, team pairings and commercial terms are simulation settings.

This app was developed independently. Any resemblance between its systems, layout or appearance and those of any other game, application or product — existing or otherwise — is **purely coincidental**.

See the [grid guide and logo credits](docs/custom-grid.md#logo-sources) for the additional manufacturer and team marks.

</details>
