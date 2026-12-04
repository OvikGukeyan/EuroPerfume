# Fragrance recognition reference index

The server-side index is adapted from [Scento's Perfume Database](https://www.scento.com/perfume-database) ([source snapshot](https://github.com/Scento-com/perfume-dataset/tree/086769ecf1add770ea6646bd4d88d39f0e7cddeb)), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

Changes: sorted data and retained only house, fragrance name, named concentration, and a short stable identifier derived from the source ID. The source provides 1,479 records across 160 named houses in this snapshot. No photos, descriptions, reviews, or note pyramids are imported. Additional normalization and manually verified aliases are local. The catalog recommendations, price, notes, and availability come from EURO PERFUME, not the reference index.

Rebuild from the licensed JSONL export with `python3 scripts/import-assistant-fragrance-index.py path/to/perfumes.jsonl`. Check updated licenses and attribution before refreshing, confirm duplicate/version counts, and run assistant tests. Do not copy proprietary databases or licensed product imagery.
