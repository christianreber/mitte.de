-- Eine Zeile pro Kalendertag in UTC. Es gibt keine Datensätze zu einzelnen Besuchen.
CREATE TABLE IF NOT EXISTS tageswerte (
  tag TEXT PRIMARY KEY NOT NULL,
  startseite INTEGER NOT NULL DEFAULT 0 CHECK (startseite >= 0),
  bibliothek INTEGER NOT NULL DEFAULT 0 CHECK (bibliothek >= 0),
  weitere INTEGER NOT NULL DEFAULT 0 CHECK (weitere >= 0)
);
