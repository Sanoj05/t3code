#!/usr/bin/env python3
"""Refresh a small public Arena snapshot; retain the last good snapshot on failure."""
import json
import os
from pathlib import Path
import tempfile
import ssl
import certifi
import urllib.parse
import urllib.request
from datetime import datetime, timezone

OUT = Path.home() / '.codex/skills/t3-orchestrator/references/arena-rankings.json'
CATEGORIES = ('agent', 'text', 'webdev', 'vision', 'document', 'search')
BASE = 'https://datasets-server.huggingface.co/rows'

def fetch(category):
    query = urllib.parse.urlencode(dict(dataset='lmarena-ai/leaderboard-dataset', config=category, split='latest', offset=0, length=100))
    with urllib.request.urlopen(BASE + '?' + query, timeout=20, context=ssl.create_default_context(cafile=certifi.where())) as response:
        data = json.load(response)
    if not isinstance(data.get('rows'), list) or not data['rows']:
        raise ValueError('Empty Arena data for ' + category)
    result = []
    for item in data['rows']:
        row = item.get('row', {})
        if row.get('category') != 'overall' or not isinstance(row.get('model_name'), str):
            continue
        rank = row.get('rank')
        if not isinstance(rank, (int, float)) or rank <= 0:
            continue
        result.append({k: row.get(k) for k in ('model_name', 'rank', 'rating', 'score', 'leaderboard_publish_date')})
    if not result:
        raise ValueError('No overall rankings for ' + category)
    return result

def main():
    categories = {category: fetch(category) for category in CATEGORIES}
    data = {'source': 'https://huggingface.co/datasets/lmarena-ai/leaderboard-dataset', 'retrieved': datetime.now(timezone.utc).isoformat(), 'scope': 'First 100 dataset rows per category; overall only', 'categories': categories}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', dir=OUT.parent, delete=False) as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
        name = f.name
    os.replace(name, OUT)
    print('Refreshed Arena:', ', '.join(f'{k}={len(v)}' for k,v in categories.items()))

if __name__ == '__main__':
    main()
