# Farlanders module v1

A module is a standalone JSON document. It specifies a data-only branching narrative, not a JavaScript plugin. A new campaign stores a deep-copy of the complete package and an append-only history of choices.

## Shape

- format: `farlanders-module`; schema: 1.
- id: stable lowercase ASCII identifier (letters, digits, hyphens), 1–64 characters; starts with a letter. `constructor` and `prototype` prohibited.
- version, title, author, description, world: author metadata.
- start: existing scene ID.
- flags: array of {id,label,initial:boolean}.
- quests: array of {id,title,description}; all start inactive.
- npcs: array of {id,name,description}.
- scenes: array of {id,title,location,text,x,y,npcs,choices}.
- scene x/y: normalized map coordinates (0–100); npcs references existing NPC IDs.
- choices: array of {id,label,to,conditions,effects,result}; to references scene. Local IDs unique within a scene.
- conditions: AND of zero or more {kind:"flag",id,value:boolean} or {kind:"quest",id,value:"inactive"|"active"|"completed"|"failed"}.
- effects: ordered list of the same typed operations. A flag sets its boolean. Quest transitions may stay unchanged or move inactive → active → completed/failed; completed and failed are terminal. No executable scripts.
- Empty choices mark a terminal scene. Cycles are allowed; runtime history is limited to 2000 choices.

The engine validates IDs, reference integrity, type/size bounds, coordinates and allowed operations. It verifies saved histories by replay, checking the source scene and conditions before applying each choice's effects. Illegal effects abort the entire transition. Structural validation does not prove all conditional branches are reachable or all stories have endings.

See `../examples/lantern-tides.module.json` for a complete example. The actual semantic validator and reducer are `../src/modules.ts`. Template library records separately track a local UUID and optimistic revision; authors set the content version explicitly. Importing a file creates a new template, never overwrites a previous one. A campaign snapshot is independent of later template edits, imports or deletion.

Runtime progress is derived, not stored twice: `adventure: {definition, history:[{sceneId,choiceId,at}]}`. Campaign schema 3 remains backwards compatible with P1 when adventure is absent. P1 itself is not guaranteed to understand P2 narrative semantics; use P2 for P2 backups.

Current limits: 100 scenes; 200 NPCs, quests or flags each; 50 choices per scene; 30 conditions and 30 effects per choice; 2000 history entries; UI imports up to 2 MB per module. Module titles and names max 160 characters, scene/world text max 10,000; descriptive fields max 4,000. Map is a schematic connection graph, not a battle grid.
