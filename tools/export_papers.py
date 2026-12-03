"""Export accepted UserSim papers from OpenReview to ../papers.json, and list
accepted papers that still lack a camera-ready revision.

Requires program-chair credentials, because OpenReview challenges anonymous
API requests:

    pip install openreview-py
    OPENREVIEW_USERNAME=you@example.com OPENREVIEW_PASSWORD=... python3 export_papers.py

Rerun only when a title, author list, or the set of accepted papers changes.
PDF links point at OpenReview and always serve the latest revision.
"""

import json
from pathlib import Path

import openreview

VENUE = "NeurIPS.cc/2026/Workshop/UserSim"
OUT = Path(__file__).resolve().parent.parent / "papers.json"


def value(note, field, default=None):
    return note.content.get(field, {}).get("value", default)


def main():
    client = openreview.api.OpenReviewClient(baseurl="https://api2.openreview.net")
    notes = client.get_all_notes(content={"venueid": VENUE})

    papers = [
        {
            "number": note.number,
            "id": note.id,
            "title": value(note, "title", "").strip(),
            "authors": value(note, "authors", []),
            "keywords": value(note, "keywords", []),
            "tldr": (value(note, "TLDR") or "").strip(),
            "abstract": (value(note, "abstract") or "").strip(),
        }
        for note in sorted(notes, key=lambda n: n.number)
    ]

    OUT.write_text(json.dumps(papers, indent=2, ensure_ascii=False) + "\n")
    print(f"Wrote {len(papers)} papers to {OUT}")

    missing = [
        note
        for note in notes
        if not client.get_note_edits(
            note_id=note.id,
            invitation=f"{VENUE}/Submission{note.number}/-/Camera_Ready_Revision",
        )
    ]
    print(f"\nNo camera-ready revision ({len(missing)}):")
    for note in sorted(missing, key=lambda n: n.number):
        print(f"  {note.number}: {value(note, 'title', '')}")


if __name__ == "__main__":
    main()
