# Curb Mishaps

**[curbmishaps.com](https://curbmishaps.com)**

In almost every episode of *Curb Your Enthusiasm*, Larry David talks himself into a situation that costs him money. This project tallies every one of those mishaps across all 12 seasons (2000 to 2024), prices each one, and sets the total against Larry David's real net worth.

Larry's mishaps are the hook. The point is the **dbt semantic layer**. Define a metric once, in YAML, and use it everywhere. Every number on the site is a MetricFlow metric requested by name, with no hand-written SQL behind any chart and no math in the front end.

## How It Works

```text
        Google Sheet                 Net worth + CPI
     one row per mishap                 dbt seed
              │                             │
              ▼                             │
   BigQuery external table                  │
              │                             │
              ▼                             │
 dbt · staging → star schema ◄──────────────┘
              │
              ▼
 MetricFlow · mishap metrics
              │
              ├──────── mf query ───────────┐
              │                             ▼
              │                 forecast.py · Monte Carlo
              │                     runs outside dbt
              │                             │ writes
              │                             ▼
              │                       Forecast seed
              │                             │
              │                             ▼
              │                 dbt · fct_season_forecast
              │                             │
              │                             ▼
              │               MetricFlow · forecast metrics
              │                             │
              ▼                             │
  Saved queries · from prod ◄───────────────┘
              │
              ▼
      Next.js dashboard
      static, on Vercel
```

1. **Research.** Every episode was checked against Wikipedia and IMDb synopses and re-watched. Each mishap gets a row in a Google Sheet with a review call (keep, drop, unsure), a price, how it was priced, a confidence level and a source.
2. **Warehouse.** BigQuery reads the Sheet live as an external table ([dbt-external-tables](https://github.com/dbt-labs/dbt-external-tables)). Larry David's reported net worth and the CPI multipliers are a dbt seed.
3. **Models.** Staging views cast each column to its proper type with plain `cast`, so a bad cell fails the build with its value in the error instead of becoming a silent null. The marts are a star schema, one fact table of mishaps (`fct_mishap`) with dimensions for episodes, net worth by year and the calendar. This is where the rules live, like which rows count and which price to use.
4. **Semantic layer.** Four semantic models and 20 metrics (simple, ratio, derived and cumulative) in [`_semantic_models.yml`](models/marts/_semantic_models.yml) and [`_metrics.yml`](models/marts/_metrics.yml).
5. **Saved queries.** The site reads six saved queries in [`_saved_queries.yml`](models/marts/_saved_queries.yml), each one metrics by name, sliced by season, year or loss type.
6. **Export.** [`scripts/export_metrics.py`](scripts/export_metrics.py) runs every saved query against production, along with the filtered versions the page's filters need, and writes the results to `web/data/*.json`.
7. **Dashboard.** A static Next.js site that only sorts, picks and formats those values. It never adds, divides or aggregates, so it can't invent its own version of a figure.

## Why the Numbers Are Exported

In most setups, a dashboard or an AI agent queries the semantic layer live. MetricFlow writes the SQL, runs it in the warehouse and hands back the number. This site skips that on purpose. The show is finished and the data only changes when the Sheet is reviewed, so each query is run once against production and saved as a file. Pages load instantly, there's no warehouse cost per visit, and every figure is still exactly what the semantic layer produced.

## Modeling Decisions Worth a Look

- **Semi-additive net worth.** Net worth is a balance, not a flow, so it is never summed across years or joined onto mishap rows (that would fan out). The `net_worth` semantic model uses `non_additive_dimension` and MetricFlow aligns it with mishaps on `metric_time__year`.
- **A stable natural key.** The Sheet's row number gets renumbered after review, so nothing is keyed on it. A mishap is identified by `episode_id` + `mishap_num`, a number assigned once within its episode and never reused.
- **Hypothetical losses always count.** Missed income (the shelved musical, the car periscope stake) is part of every total. `realized` and `hypothetical` are only a slice, never a filter.
- **One divorce, counted once.** The show's 2011 divorce is valued at the real 2007 settlement, and the real divorce cost is added back to his net worth so it isn't counted twice.
- **Nominal dollars.** Every amount is in the dollars of the year the episode aired. Today's prices were converted back with the CPI-U annual averages.
- **Tests on the grain.** `unique` + `not_null` on single-column grains, `unique_combination_of_columns` on multi-column ones, and a column test only where a Sheet typo would silently change a number.
- **Dev to prod, reconciled.** Everything builds in a dev dataset. A release to prod must match dev's total to the dollar, and the Sheet's own year-by-year tab, before the dashboard reads it.

## The Forecast

The Future Flops page asks what Seasons 13 and 14 would have cost if the show had kept going. [`scripts/forecast.py`](scripts/forecast.py) is a frequency-severity model in insurance style. Mishap counts come from a negative binomial fit to everyday mishaps per episode, and each simulated mishap costs what a real one of its kind did, drawn at random. Catastrophes are a separate switch. Only the house fire and Latte Larry's can happen again (the show's one divorce is left out), so the chance is their real rate, 2 in 12 seasons. A trend across seasons is used only if it's statistically significant, and neither is, so the 12 seasons are pooled. Its inputs come from `mf query`, so the forecast reads the same governed numbers as the dashboard. Its output is a seed that goes through its own dbt models and semantic model to the dashboard, like every other number. The script runs between builds, outside dbt, so dbt's DAG has no cycle. The forecast seed has no parents, and nothing in the mishap models depends on it. [`scripts/audit_forecast.py`](scripts/audit_forecast.py) runs 13 checks on the inputs, the fit, a backtest against the real seasons and the currency conversion.

## Stack

BigQuery · dbt Core 1.10+ · MetricFlow · dbt-external-tables · dbt-utils · SQLFluff · Python 3.12 (pandas, statsmodels) · Next.js 16 · Vercel

## Repository Layout

```
models/
  staging/     one view per source, cast and rename only
  core/        dim_date (calendar and MetricFlow time spine)
  marts/       fct_mishap, dim_episode, dim_net_worth, fct_season_forecast,
               semantic models, metrics, saved queries
seeds/         net worth + CPI by year, forecast output
macros/        clean_usd
scripts/       export_metrics.py, forecast.py, audit_forecast.py
web/           the Next.js dashboard
DEFINITIONS.md every column description, as dbt doc blocks
docs/          PROJECT_BRIEF.md (the thesis and data rules), SETUP.md
```

## Running It

The dashboard runs on its own from the committed JSON in `web/data/`, with no Google Cloud setup.

```bash
cd web && npm install && npm run dev        # http://localhost:3000
```

The dbt project needs a Google Cloud project with BigQuery, a service account, and a Sheet with the same columns shared with that account (the master Sheet isn't public). [`docs/SETUP.md`](docs/SETUP.md) walks through all of it.

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
cp profiles.example.yml profiles.yml        # the key path comes from $CURB_GCP_KEYFILE
dbt deps
dbt run-operation stage_external_sources    # external table over the Sheet
dbt build                                   # seeds, models and tests
mf query --metrics total_mishap_loss --group-by metric_time__year
```

## Built With AI

The dashboards were built with Claude, working from the conventions in [`CLAUDE.md`](CLAUDE.md). Every figure they show comes straight from the semantic layer. The page only sorts, picks and formats those values, and never writes its own query or does its own math, so it can't invent its own version of a figure.

## Author

**Rich Marafioti** is an analytics engineer working in K–12 education, with proficiencies in SQL, dbt, data modeling and BI development. [LinkedIn](https://www.linkedin.com/in/richmarafioti/) · [GitHub](https://github.com/rmarafioti)
