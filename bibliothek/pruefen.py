"""Liest nur öffentliche GitHub-Tickets und vergleicht Links, ohne sie aufzurufen."""

from itertools import count
import json
from pathlib import Path
import re
import subprocess
from urllib.parse import parse_qsl, urlsplit

REPO = "christianreber/mitte.de"


def offen():
    for seite in count(1):
        url = f"https://api.github.com/repos/{REPO}/issues?state=open&per_page=100&page={seite}"
        daten = json.loads(subprocess.check_output(
            ["curl", "--fail", "--silent", "--show-error", "--max-time", "25", url]))
        for eintrag in daten:
            if "pull_request" not in eintrag and eintrag["title"].lower().startswith("[bibliothek]"):
                yield eintrag
        if len(daten) < 100:
            break


def schluessel(link):
    try:
        url = urlsplit(link.strip())
        if url.scheme not in ("https", "http") or not url.hostname or url.username or url.password:
            return None
        host = url.hostname.removeprefix("www.")
        parameter = parse_qsl(url.query, keep_blank_values=True, max_num_fields=100)
        if host == "youtu.be":
            return "youtube", url.path.strip("/")
        if host == "youtube.com" and "v" in dict(parameter):
            return "youtube", dict(parameter)["v"]
        if host in ("x.com", "twitter.com") and (treffer := re.fullmatch(r"/[^/]+/status/(\d+)/?", url.path)):
            return "x", treffer[1]
        relevant = [(k, v) for k, v in parameter
                    if not k.lower().startswith("utm_") and k.lower() not in ("fbclid", "gclid")]
        return host, url.port, url.path.rstrip("/"), tuple(sorted(relevant))
    except ValueError:
        return None


def pruefen(tickets, quellen):
    bekannt = {schluessel(q[k]) for q in quellen for k in ("url", "zweitlink", "youtube", "fundstelle") if k in q}
    eingang = {}
    for ticket in sorted(tickets, key=lambda t: t["number"]):
        nummer = ticket["number"]
        text = (ticket.get("body") or "").replace("\r", "").strip()
        links, _, grund = text.partition("### Was erfahren wir dort?")
        link = links.removeprefix("### Link zur Quelle").strip()
        wert = schluessel(link) if len(link.split()) == 1 else None
        if not wert or not grund.strip():
            status = "Link oder Begründung prüfen"
        elif wert in bekannt:
            status = "Bereits in der Sammlung"
        elif wert in eingang:
            status = f"Mögliche Dopplung mit #{eingang[wert]}"
        else:
            status = "Inhalt prüfen"
            eingang[wert] = nummer
        yield f"https://github.com/{REPO}/issues/{nummer} – {status}"


if __name__ == "__main__":
    katalog = json.loads(Path(__file__).with_name("quellen.json").read_text(encoding="utf-8"))
    bericht = list(pruefen(offen(), katalog))
    print("\n".join(bericht) or "Keine offenen Bibliotheksvorschläge.")
