# Direction-aware anime character rendering

The illustrated scene now imports the domain pose resolver. The renderer derives the current action and facing direction from the preview character state, requests the corresponding independent pose asset, and ignores stale asynchronous image loads when the character changes pose quickly.

A missing side/back pose never falls back to the front portrait. Front is used only for front-facing states. Side/back states are hidden and expose the missing asset filename until the correct transparent art exists. This prevents a visually incorrect front-facing character from being shown at the refrigerator.

The renderer supports explicit `data-direction` values: `front`, `front-left`, `left`, `back-left`, `back`, `back-right`, `right`, `front-right`. The activity mapping is driven by the current preview action classes. Real station-aware facing direction still needs to be emitted by the kitchen activity controller, and the referenced individual pose files still need to be produced.
