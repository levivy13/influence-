#!/usr/bin/env python3
"""Upload one rendered video. It stays private until its publish time, so there is always time to review it.
   python upload.py out/x.mp4 [--at 2027-01-01T15:00:00Z]"""
import argparse
import json
import os

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from googleapiclient.http import MediaFileUpload

SCOPES = ["https://www.googleapis.com/auth/youtube.upload"]


def client():
    e = os.environ
    return build("youtube", "v3", cache_discovery=False, credentials=Credentials(
        None, refresh_token=e["YT_REFRESH_TOKEN"], client_id=e["YT_CLIENT_ID"], client_secret=e["YT_CLIENT_SECRET"],
        token_uri="https://oauth2.googleapis.com/token", scopes=SCOPES))


def body(meta, at=None):
    tags = " ".join("#" + t.replace(" ", "") for t in (meta.get("tags") or [])[:3])
    kids, lang = meta.get("kids", True), meta.get("lang", "en")
    about = "Juicy Town Tales: original stories, characters and music for kids aged 3 to 7.\n\n" if kids else ""
    desc = f"{meta['description']}\n\n{about}{tags}"
    st = {"privacyStatus": "private", "selfDeclaredMadeForKids": kids, "embeddable": True}
    if at:
        st["publishAt"] = at
    title = meta["title"]
    return {"snippet": {"title": title if len(title) <= 100 else title[:99] + "…", "description": desc, "tags": meta.get("tags") or [], "categoryId": "1" if kids else "27",
                        "defaultLanguage": lang, "defaultAudioLanguage": lang}, "status": st}


def upload(fn, at=None, yt=None):
    yt = yt or client()
    meta = json.load(open(fn[:-4] + ".json"))
    req = yt.videos().insert(part="snippet,status", body=body(meta, at), media_body=MediaFileUpload(fn, chunksize=8 << 20, resumable=True))
    r = None
    while r is None:
        _, r = req.next_chunk(num_retries=5)
    if meta["format"] == "long":
        try:
            yt.thumbnails().set(videoId=r["id"], media_body=MediaFileUpload(fn[:-4] + ".jpg")).execute()
        except HttpError as e:
            print("thumbnail refused (is the channel phone-verified?):", e.reason)
    return r["id"]


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("file")
    ap.add_argument("--at")
    a = ap.parse_args()
    print("https://studio.youtube.com/video/" + upload(a.file, a.at))
