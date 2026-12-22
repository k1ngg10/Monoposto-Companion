<p align="center">
  <a href="https://k1ngg10.github.io/Monoposto-Companion/">
    <img src="docs/showcase/monoposto.jpg" width="100%" alt="Monoposto Companion — open the career manager">
  </a>
</p>

<h1 align="center">Drive the car. Run&nbsp;the&nbsp;team.</h1>

<p align="center">
  <strong><a href="https://k1ngg10.github.io/Monoposto-Companion/">Launch app →</a></strong>
   ·  <a href="docs/custom-grid.md">Grid guide</a>
   ·  <a href="https://github.com/k1ngg10/Monoposto-Companion/issues">Feedback</a>
</p>

**Monoposto Companion** turns five sliders per team into a 22-round career. Sign sponsors, develop your car and manage two drivers while eleven rival teams build upgrades of their own.

Race in Monoposto, log your results here, then copy the highlighted **1–10** ratings back into the game by hand. Your season saves in your browser. No account needed.

## Can Ferrari catch Mercedes?

Follow one fictional 2026 season from the team selection screen to the Sunday debrief at Suzuka.

![Grid editor with a choice of 27 constructors for 12 teams and 24 drivers, including BMW, BYD, Lamborghini and Koenigsegg](docs/showcase/grid.jpg)

**Pick your rivals.** Start with the original grid or all 11 F1 teams plus Porsche. Want Lamborghini in Porsche’s slot? Keep both drivers, swap seats or create your own rookie. For this season, we keep Porsche on the grid and take charge of Ferrari.

Before the opener, copy each team’s starting values from **World Standings & R&D Matrix → Monoposto 1–10 Sliders**. Set **car power** once per team, then set **speed** and **risk** for each driver.

![Ferrari R&D screen showing the four development departments and the full field, with Mercedes at 7.21 and Ferrari at 7.02](docs/showcase/development.jpg)

**The front wing is ready for Japan.** Ferrari starts at **6.78** car power. We spend research points on a new front wing and pay the factory to build it for both cars. That brings us to **7.02**. Mercedes has reached **7.21**.

Both teams now run at **7** in Monoposto. The companion keeps the decimals, so Mercedes still has a head start in the race to **8**.

![Suzuka qualifying screen and Charles Leclerc’s post-race driver card showing three podiums, a 3–0 record against Hamilton and a temporary speed boost](docs/showcase/suzuka.jpg)

**Leclerc finishes second at Suzuka.** In **Race Control**, enter the qualifying order or skip straight to the Grand Prix. Log the race results, then select a driver in the matrix to see how they’re performing against their teammate.

Hamilton has finished behind Leclerc three races in a row, so his risk rises from **6 to 7**. The front wing boosts Leclerc’s speed from **8 to 9** for two more races.

![The slider sheet highlights Ferrari car power from 6 to 7, Leclerc speed from 8 to 9 and Hamilton risk from 6 to 7](docs/showcase/sliders.jpg)

**Before the next race**, open **Monoposto 1–10 Sliders** again. Copy the gold numbers for every team into the game and confirm the changes in the companion. Ferrari has three adjustments this weekend. Red Bull’s Isack Hadjar has a new risk setting, too.

## The rest of the season

| When | What to watch |
| --- | --- |
| Between races | Sponsor targets and weekly income shape your budget. Decide whether to build a part now or upgrade the factory for the next one. |
| Rounds 7 and 14 | The constructors’ standings determine how much wind tunnel time each rival gets. Lower-ranked teams get more. |
| Spa and Abu Dhabi | Contract windows open after rounds 12 and 22. Compare teammates, check which seats are at risk and negotiate your next signing. |

**Taking your career to another device?** Choose **Settings → Export save (JSON)** before switching browsers or clearing site data. Open **Import championship backup** on the start screen to pick up where you left off.

<p align="center"><strong><a href="https://k1ngg10.github.io/Monoposto-Companion/">Start your championship →</a></strong></p>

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

The 2026 grid, teams and season depicted here are a fictional scenario created for a single-player career mode.

This app was developed independently. Any resemblance between its systems, layout or appearance and those of any other game, application or product — existing or otherwise — is **purely coincidental**.

See the [grid guide and logo credits](docs/custom-grid.md#logo-sources) for the additional manufacturer and team marks.

</details>
