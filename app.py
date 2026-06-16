import os
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request
import time
import re

app = Flask(__name__)

# Cache configuration
FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
cache = {
    "data": None,
    "last_fetched": 0
}
CACHE_DURATION = 600  # 10 minutes cache

def clean_html_text(html_content):
    """Converts HTML to clean plain text for Tweet description."""
    soup = BeautifulSoup(html_content, 'html.parser')
    # Replace links with text
    for a in soup.find_all('a'):
        a.replace_with(a.get_text())
    
    text = soup.get_text(separator=' ')
    # Normalize whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def parse_release_notes():
    """Fetches and parses the BigQuery release notes XML feed."""
    try:
        response = requests.get(FEED_URL, timeout=10)
        if response.status_code != 200:
            return None, f"Failed to fetch feed: HTTP {response.status_code}"
            
        root = ET.fromstring(response.content)
        namespaces = {'atom': 'http://www.w3.org/2005/Atom'}
        
        entries = root.findall('atom:entry', namespaces)
        parsed_updates = []
        
        for entry_idx, entry in enumerate(entries):
            date_str = entry.find('atom:title', namespaces).text
            updated_str = entry.find('atom:updated', namespaces).text
            
            link_elem = entry.find('atom:link', namespaces)
            base_link = link_elem.attrib.get('href') if link_elem is not None else ""
            final_link = base_link if "#" in base_link else f"{base_link}#{date_str.replace(' ', '_').replace(',', '')}"
            
            content_elem = entry.find('atom:content', namespaces)
            content_html = content_elem.text if content_elem is not None else ""
            
            # Parse the HTML content of the entry to extract individual updates
            soup = BeautifulSoup(content_html, 'html.parser')
            
            current_type = None
            current_elements = []
            update_counter = 0
            
            # We want to group everything under each <h3> heading as a separate update
            # Some entries might start directly with paragraphs without h3, we handle that as "General"
            for child in soup.children:
                if child.name == 'h3':
                    # Save the previous update before starting a new one
                    if current_elements:
                        update_id = f"{date_str.replace(' ', '_').replace(',', '')}_{update_counter}"
                        raw_html = "".join(str(el) for el in current_elements).strip()
                        clean_txt = clean_html_text(raw_html)
                        
                        parsed_updates.append({
                            "id": update_id,
                            "date": date_str,
                            "updated_raw": updated_str,
                            "type": current_type or "General",
                            "content_html": raw_html,
                            "content_text": clean_txt,
                            "link": final_link
                        })
                        update_counter += 1
                        current_elements = []
                        
                    current_type = child.get_text().strip()
                elif child.name in ['p', 'ul', 'ol', 'div', 'pre']:
                    current_elements.append(child)
                elif isinstance(child, str) and child.strip():
                    # If there's text outside of elements, wrap in a paragraph
                    p = soup.new_tag("p")
                    p.string = child.strip()
                    current_elements.append(p)
            
            # Add the last update of the entry
            if current_elements:
                update_id = f"{date_str.replace(' ', '_').replace(',', '')}_{update_counter}"
                raw_html = "".join(str(el) for el in current_elements).strip()
                clean_txt = clean_html_text(raw_html)
                parsed_updates.append({
                    "id": update_id,
                    "date": date_str,
                    "updated_raw": updated_str,
                    "type": current_type or "General",
                    "content_html": raw_html,
                    "content_text": clean_txt,
                    "link": final_link
                })
                
        return parsed_updates, None
    except Exception as e:
        return None, f"Error parsing feed: {str(e)}"

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    now = time.time()
    
    if force_refresh or not cache["data"] or (now - cache["last_fetched"]) > CACHE_DURATION:
        data, error = parse_release_notes()
        if error:
            # If we have cached data, fall back to it on error
            if cache["data"]:
                return jsonify({
                    "success": True,
                    "data": cache["data"],
                    "source": "cache_fallback",
                    "warning": f"Refreshed failed ({error}). Showing cached data."
                })
            return jsonify({"success": False, "error": error}), 500
            
        cache["data"] = data
        cache["last_fetched"] = now
        source = "network"
    else:
        source = "cache"
        
    return jsonify({
        "success": True,
        "data": cache["data"],
        "source": source,
        "last_fetched": cache["last_fetched"]
    })

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5001)
