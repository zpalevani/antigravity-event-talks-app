# Antigravity Event Talks App — BigQuery Release Radar

A beautiful, modern Flask-based web application with a glassmorphism dark-mode UI. It connects to the official Google Cloud BigQuery RSS release notes feed, parses the entries dynamically, splits them into individual updates, and enables searching, filtering, and tweeting.

## Architecture

```mermaid
graph TD
    A[GCP BigQuery RSS Feed] -->|XML| B(Flask Backend)
    B -->|Parse dates & categories| C{JSON API}
    C -->|Fetch & Filter| D[HTML/CSS/JS Frontend]
    D -->|Compose Tweet| E[X/Twitter Web Intent]
```

## Key Features

- **Dynamic Feed Parsing & Atomization**: Groups release notes by date, but splits multi-topic logs into distinct items (e.g. Features, Issues, Announcements) for fine-grained interaction.
- **Interactive Search**: Search updates in real-time by keyword.
- **Category Filtering**: Filter updates using pill selectors for *Features*, *Announcements*, *Issues*, *Deprecated*, and *Other*.
- **Tweet Composer Modal**: Allows you to customize the post text, showing a character counter and circular progress indicator (280-char limit validation) before launching X/Twitter.
- **Caching Mechanism**: Memory cache of 5 minutes to avoid rate-limiting GCP servers, with manual refresh override.

---

## File Directory

- `app.py`: Backend Flask server. It fetches and parses the BigQuery release notes feed. Features are atomized into individual sub-updates (e.g. Features, Issues, Announcements) for clean interaction. Includes a 5-minute memory cache.
- `templates/index.html`: Standard HTML5 structure incorporating Outfit and Plus Jakarta Sans fonts and SVG icons.
- `static/css/styles.css`: Complete custom stylesheet implementing dark gradient backgrounds, glassmorphism cards, glowing tag highlights, loading state animations, responsive grids, and layout scales.
- `static/js/main.js`: Orchestrates loading state logic, real-time keywords and tags filtering, refresh trigger, and a Custom Tweet Composer Modal.

## Getting Started

### Prerequisites

Ensure you have `uv` installed. If not, follow instructions from [Astral](https://github.com/astral-sh/uv).

### Installation

1. Clone this repository.
2. Run the development server:
   ```bash
   uv run app.py
   ```
3. Open `http://127.0.0.1:5000/` in your browser.
