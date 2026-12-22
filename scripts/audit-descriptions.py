"""Fetch public descriptions into a temporary file before the AI step."""
import hashlib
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
            # Public descriptions can be in the page metadata even when the
            # video player itself isn't available on a hosted runner.
            details = page.partition('"videoDetails":')[2].lstrip()
            data = json.JSONDecoder().raw_decode(details)[0] if details else {}
            if not data.get("videoId") or "shortDescription" not in data:
                info = json.JSONDecoder().raw_decode(page.split('"videoSecondaryInfoRenderer":', 1)[1].lstrip())[0]
                owner = info["owner"]["videoOwnerRenderer"]["navigationEndpoint"]["browseEndpoint"]["browseId"]
                if owner != "UC3di-sghKFACAaBn0O72xHg" or video_id not in page:
                    raise ValueError("Unexpected channel")
                return info.get("attributedDescription", {}).get("content", "")
            if data["videoId"] != video_id or data["channelId"] != "UC3di-sghKFACAaBn0O72xHg":
                raise ValueError("Unexpected video or channel")
            return data["shortDescription"]
        except (OSError, ValueError, IndexError, KeyError) as exc:
            if attempt == 2:
                raise RuntimeError(f"Could not verify metadata for {video_id}: {exc}") from None
            time.sleep(2)


if __name__ == "__main__":
    sample = json.loads(Path(__file__).with_name("youtube-sample.json").read_text(encoding="utf8"))
    ids = [video["id"] for video in sample]
    with ThreadPoolExecutor(3) as pool:
        descriptions = dict(zip(ids, pool.map(description, ids)))
    snapshot = json.dumps(descriptions, sort_keys=True)
    print("Description snapshot SHA256", hashlib.sha256(snapshot.encode()).hexdigest())
    if sum(bool(text) for text in descriptions.values()) < 48:
        raise RuntimeError("Incomplete YouTube descriptions")
    Path(sys.argv[1]).write_text(snapshot, encoding="utf8")
