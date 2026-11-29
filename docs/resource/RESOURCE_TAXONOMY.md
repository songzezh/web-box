# Taxonomy and seed audit

## Organization rules

Space distinguishes a usage scenario. Category gives a resource a durable structural location. Tags connect resources across scenarios. Collections group resources for a current task. Favorite marks importance, while read-later/archive are statuses. These dimensions remain independent; resource entities are reused across all relationships.

## Default spaces

- Software Engineering: Workspace, Development, Documentation, Developer Tools, Cloud & DevOps, Architecture, AI & LLM, Testing, Learning, Productivity, Tech News, Archive.
- Photography: Workspace, Photography Learning, Genres, Gear, Post Processing, Inspiration, Planning, Creative Assets, Business, Workflow, Community and News, Archive.
- Daily Life: Dashboard, News, Shopping, Finance, Travel, Life Services, Learning, Entertainment, Health, Communication, Utilities, Services & Archive.
- General Resources: the eight existing `ext-*` categories plus Fonts. Existing registry labels and IDs are preserved for compatibility.

All secondary folders from the source files are retained, including empty folders. Numeric prefixes are removed from displayed names while folder encounter order is retained. Bilingual names have separate fields; an explicit dictionary covers Chinese-only and mixed-language software folders. Brand names and imported resource titles remain unchanged. Default tags exist independently and are not guessed from website names.

## Exact counts

| Input | Original bookmarks | Unique within file | New after preceding files | Duplicates against preceding/current file | Categories excluding space root | Invalid |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Software Engineering | 150 | 140 | 140 | 10 | 87 | 0 |
| Photography | 138 | 120 | 116 | 22 | 81 | 0 |
| Daily Life | 120 | 119 | 106 | 14 | 72 | 0 |
| Total | 408 | — | 362 | 46 | 240 | 0 |

All 408 original bookmark source records remain after URL deduplication. The ten legacy registry resources add six unique URLs and ten General Resources category associations. Four URLs already exist: regex101, CyberChef, Photopea and Excalidraw. The two existing IBM Plex font files add two resources. Final initialization: **370 resources, 249 categories, four spaces, 17 default tags**. No user collections/favorites are invented.

The machine-readable audit is `src/features/resource/data/import-report.json`. The canonical ordered source trees are in `data/source/bookmarks.source.json`; `bookmarks.json` is their generated runtime representation. Both contain the complete dataset, not a selected sample. The three original HTML files are not retained or needed by tests or seed generation. Counts describe parsed data, not remote link availability.
