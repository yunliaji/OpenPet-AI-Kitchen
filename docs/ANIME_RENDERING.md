# Anime Character Rendering

The browser scene uses two independently loaded image assets: the illustrated kitchen background and the anime 小机 character. The legacy SVG scene remains the source of preview position and action state only; after both images load, the SVG is hidden and the illustrated layer is shown.

The renderer resolves assets relative to `scene-art.js` with `import.meta.url`, so it works from the repository's nested GitHub Pages path as well as local hosting. It observes the preview character's class and transform changes and mirrors walking, washing, chopping, mixing, cooking, eating, and facing direction onto the anime character. Each activity has its own motion treatment. If either asset fails to load, the page keeps the fallback preview and exposes a clear diagnostic caption rather than silently failing.

This is still a single-illustration motion layer, not a frame-by-frame sprite rig. The next art milestone is a consistent set of transparent action poses and expressions, followed by state-driven pose selection and transitions.
