# Scene art assets

The browser scene renderer expects two production asset files in this folder:

- `kitchen-scene.webp`: clean 2D kitchen background, no character baked into it.
- `kitchen-pet.webp`: transparent full-body PNG/WebP of the canonical chibi 小机.

The renderer is intentionally fail-closed: if either image is missing or fails to decode, it keeps the existing preview visible rather than showing a broken image. The legacy SVG is hidden only after both assets load successfully.

## Current asset status

The generated kitchen background and character cutout exist in the working session, but have not yet been committed as binary GitHub assets. Do not mark the visual replacement complete until both files are present in this folder and verified in Safari.

## Required art direction

- Character: black tousled hair, bright blue eyes, white/blue hoodie, dark apron with a small cat emblem, dark trousers, blue/white sneakers.
- Scene: warm sunlit Japanese-style kitchen with window and sink on the left, prep counter and stove in the middle, refrigerator and shelves on the right, dining table in the foreground.
- Keep character and background separate. Never bake UI panels or the character into the background.
