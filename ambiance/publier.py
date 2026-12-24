"""Publie la prochaine vidéo de videos.json : montage, envoi en privé, puis passage en public à l'heure prévue.

Variables : YT_CLIENT_ID, YT_CLIENT_SECRET, YT_REFRESH_TOKEN. HEURE (0-23, heure de Paris) ; vide = tout de suite.
Ce qui est déjà en ligne est lu sur la chaîne elle-même (marqueur dans la description) : aucun doublon possible.
"""
import datetime as dt
import json, os, pathlib, sys, tempfile, time, zoneinfo

from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

from monter import ICI, monter

PIED = ("\n\n———\nImages générées par IA (décor et animation), son de feu synthétisé, montage original. "
        "Images are AI-generated.\n")


def marqueur(v):
    return f"[ref:{v['scene']}]"


def deja_en_ligne(yt):
    liste = yt.channels().list(part="contentDetails", mine=True).execute().get("items")
    if not liste:
        sys.exit("Aucune chaîne YouTube sur ce compte : créez-la d'abord.")
    pl, page, textes = liste[0]["contentDetails"]["relatedPlaylists"]["uploads"], None, []
    while True:
        try:
            r = yt.playlistItems().list(part="snippet", playlistId=pl, maxResults=50, pageToken=page).execute()
        except Exception as e:
            if getattr(getattr(e, "resp", None), "status", 0) == 404:  # chaîne encore vide
                return ""
            raise
        textes += [i["snippet"]["description"] for i in r["items"]]
        page = r.get("nextPageToken")
        if not page:
            return "\n".join(textes)


def main():
    yt = build("youtube", "v3", cache_discovery=False, credentials=Credentials(
        None, refresh_token=os.environ["YT_REFRESH_TOKEN"], client_id=os.environ["YT_CLIENT_ID"],
        client_secret=os.environ["YT_CLIENT_SECRET"], token_uri="https://oauth2.googleapis.com/token"))
    vus = deja_en_ligne(yt)
    v = next((v for v in json.loads((ICI / "videos.json").read_text()) if marqueur(v) not in vus), None)
    if v is None:
        sys.exit("Toutes les vidéos sont déjà publiées : ajoutez de nouvelles scènes (voir README).")
    with tempfile.TemporaryDirectory() as d:
        f = pathlib.Path(d) / "video.mp4"
        monter(v, f)
        print("montée :", v["scene"], round(f.stat().st_size / 1e9, 2), "Go", flush=True)
        statut = {"privacyStatus": "private", "selfDeclaredMadeForKids": False, "containsSyntheticMedia": True}
        req = yt.videos().insert(part="snippet,status", body={
            "snippet": {"title": v["titre"], "description": v["description"] + PIED + marqueur(v), "tags": v["tags"],
                        "categoryId": "24", "defaultLanguage": "fr"},
            "status": statut}, media_body=MediaFileUpload(str(f), chunksize=64 << 20, resumable=True))
        rep = None
        while rep is None:
            _, rep = req.next_chunk(num_retries=8)
    vid = rep["id"]
    print("envoyée en privé : https://youtu.be/" + vid, flush=True)
    try:
        yt.thumbnails().set(videoId=vid, media_body=MediaFileUpload(str(ICI / "miniatures" / f"{v['scene']}.jpg"))).execute()
    except Exception as e:  # nécessite un numéro de téléphone vérifié ; non bloquant
        print("miniature refusée :", e, flush=True)
    if os.environ.get("HEURE"):
        paris = zoneinfo.ZoneInfo("Europe/Paris")
        now = dt.datetime.now(paris)
        attente = (now.replace(hour=int(os.environ["HEURE"]), minute=0, second=0) - now).total_seconds()
        print("attente (s) :", max(0, round(attente)), flush=True)
        time.sleep(max(0, attente))
    yt.videos().update(part="status", body={"id": vid, "status": statut | {"privacyStatus": "public"}}).execute()
    print("PUBLIÉE : https://youtu.be/" + vid)


if __name__ == "__main__":
    main()
