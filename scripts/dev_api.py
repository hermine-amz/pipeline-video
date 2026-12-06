"""Serveur local pour la fonction api/voix.py (en production, c'est Vercel qui l'exécute)."""
import sys
from http.server import ThreadingHTTPServer
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "api"))
from voix import handler  # noqa: E402

print("API voix sur http://127.0.0.1:8001/api/voix")
ThreadingHTTPServer(("127.0.0.1", 8001), handler).serve_forever()
