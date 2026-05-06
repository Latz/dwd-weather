# Contributing to dwd-weather

Thanks for your interest in contributing!

## Getting Started

1. Clone the repository
2. Install dependencies: `npm install`
3. System requirement: `sudo apt install libeccodes-tools` (for GRIB2 support)

## Development

Each tool is in `src/`:
- `dwd-forecast/` — MOSMIX weather forecasts
- `dwd-storm/` — ICON-D2 severe weather (experimental)
- `shared/` — Common utilities

Run locally:
```bash
node src/dwd-forecast/cli.js Berlin
node src/dwd-storm/cli.js --lat 51.313 --lon 9.481
```

## Code Style

- Concise, readable JavaScript
- No unnecessary abstractions
- Consistent naming: `fetch-*`, `parse-*`, `display-*`
- Comments only for non-obvious logic

## Pull Requests

- Describe what and why, not what you changed
- Keep commits focused and atomic
- Test your changes before submitting

## Issues

Use GitHub issues to:
- Report bugs
- Suggest features
- Ask questions

See [ARCHITECTURE.md](./ARCHITECTURE.md) for technical deep-dive.
