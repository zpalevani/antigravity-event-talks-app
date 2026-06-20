from flask import Flask, render_template, jsonify, request
import feedparser
from bs4 import BeautifulSoup
import time
import os

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

cached_releases = None
last_fetched_time = 0
CACHE_EXPIRY_SECS = 300  # 5 minutes cache

def fetch_and_parse_releases():
    feed = feedparser.parse(FEED_URL)
    releases = []
    
    if not feed.entries:
        if hasattr(feed, 'bozo_exception') and feed.bozo_exception:
            raise Exception(f"Feed parser error: {feed.bozo_exception}")
        raise Exception("No entries found in the release notes feed.")

    for entry in feed.entries:
        date_str = entry.get("title", "Unknown Date")
        link = entry.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
        summary_html = entry.get("summary", "")
        
        if not summary_html and "content" in entry:
            summary_html = entry.content[0].value
            
        soup = BeautifulSoup(summary_html, 'html.parser')
        
        current_type = "Update"
        current_content = []
        
        def save_sub_update(q_type, q_content):
            html_str = "".join(str(c) for c in q_content)
            # Use BeautifulSoup to get clean text
            text_str = BeautifulSoup(html_str, 'html.parser').get_text().strip()
            # Clean up whitespace
            text_str = " ".join(text_str.split())
            if text_str:
                releases.append({
                    "date": date_str,
                    "type": q_type,
                    "content_html": html_str,
                    "content_text": text_str,
                    "link": link
                })

        contents = soup.contents
        if not contents:
            text_str = " ".join(soup.get_text().split())
            if text_str:
                releases.append({
                    "date": date_str,
                    "type": "Update",
                    "content_html": summary_html,
                    "content_text": text_str,
                    "link": link
                })
            continue

        for child in contents:
            if child.name == 'h3':
                if current_content or current_type != "Update":
                    save_sub_update(current_type, current_content)
                    current_content = []
                current_type = child.get_text().strip()
            elif child.name:
                current_content.append(child)
            elif isinstance(child, str) and child.strip():
                current_content.append(child)
                
        if current_content or current_type != "Update":
            save_sub_update(current_type, current_content)
            
    return releases

def get_releases(force_refresh=False):
    global cached_releases, last_fetched_time
    now = time.time()
    if force_refresh or not cached_releases or (now - last_fetched_time) > CACHE_EXPIRY_SECS:
        cached_releases = fetch_and_parse_releases()
        last_fetched_time = now
    return cached_releases

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def api_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data = get_releases(force_refresh=force_refresh)
        return jsonify({
            "status": "success",
            "last_synced": time.strftime('%I:%M:%S %p', time.localtime(last_fetched_time)),
            "releases": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
