# BigQuery Release Pulse 🚀

A sleek, modern web application built using Python Flask, vanilla HTML5, CSS3, and JavaScript. It fetches live BigQuery release notes, organizes them into an interactive chronological timeline, and lets you select and share individual updates on X (formerly Twitter) with a custom Tweet Composer.

## Features

- **Live XML Parsing**: Dynamically fetches and parses the official Google Cloud BigQuery Atom RSS feed (`https://docs.cloud.google.com/feeds/bigquery-release-notes.xml`).
- **Interactive Timeline**: Displays release notes grouped by date. Includes neon-styled badges indicating update types (`Feature`, `Issue`, `Deprecated`, `Changed`, `General`).
- **Tweet Composer**: Select any update to load it into a side-panel Tweet Composer. It generates a pre-filled, formatted tweet including the update type, date, a summary snippet, and the official release notes link.
- **X/Twitter Web Intent Integration**: Automatically encodes and handles tweets. Links are treated as exactly 23 characters matching X's `t.co` shortening mechanism for accurate character countdowns.
- **Live Search & Filtering**: Filter updates instantly by category pills or search keywords.
- **Interactive UI**: Dark-mode styling, glassmorphism panel overlays, micro-animations, loading spinners, and clipboard copying.

---

## File Structure

```
bq-releases-notes/
├── app.py                  # Flask Web Server & API endpoint
├── requirements.txt        # Python Dependencies
├── templates/
│   └── index.html          # Frontend structure and DOM
└── static/
    ├── css/
    │   └── style.css       # Core design system & responsive layout
    └── js/
        └── app.js          # Main JS logic (state, filtering, Tweet logic)
```

---

## Running the Application

The Flask server is already running in your terminal environment. If you want to start it manually:

### 1. Set Up Environment & Install Dependencies
```bash
# Create virtual environment
python3 -m venv venv

# Activate virtual environment
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 2. Start the Server
```bash
python3 app.py
```
*The application will boot up at `http://127.0.0.1:5001/`.*

---

## How it works

1. **Backend parsing**: When `/api/releases` is requested, `app.py` makes an HTTP request to the Google feed, parses it using `xml.etree.ElementTree`, and uses `BeautifulSoup` to divide each day's entry into separate, heading-based updates.
2. **Link integrity**: The parser detects anchors in Google's Atom feed to link users to the specific day's anchor page on Google Cloud Docs.
3. **Sharing**: Clicking **Post to X** will launch the official Web Intent flow. The composer validates your tweet length and features a circular SVG loading gauge.
