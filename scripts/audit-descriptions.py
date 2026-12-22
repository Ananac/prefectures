"""Fetch public descriptions into a temporary file before the AI step."""
import json
import re
import sys
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path


def description(video_id):
    if not re.fullmatch(r"[\w-]{11}", video_id):
        raise ValueError("Invalid video ID")
    for attempt in range(3):
        try:
            with urllib.request.urlopen("https://www.youtube.com/watch?v=" + video_id, timeout=15) as response:
                page = response.read().decode()
            data = json.JSONDecoder().raw_decode(page.split('"videoDetails":', 1)[1].lstrip())[0]
            if data["videoId"] != video_id or data["channelId"] != "UC3di-sghKFACAaBn0O72xHg":
                raise ValueError("Unexpected video or channel")
            return data["shortDescription"]
        except (OSError, ValueError, IndexError, KeyError):
            if attempt == 2:
                raise RuntimeError(f"Could not verify metadata for {video_id}") from None
            time.sleep(2)


if __name__ == "__main__":
    sample = json.loads(Path(__file__).with_name("youtube-sample.json").read_text(encoding="utf8"))
    ids = [video["id"] for video in sample]
    with ThreadPoolExecutor(3) as pool:
        descriptions = dict(zip(ids, pool.map(description, ids)))
    Path(sys.argv[1]).write_text(json.dumps(descriptions), encoding="utf8")
