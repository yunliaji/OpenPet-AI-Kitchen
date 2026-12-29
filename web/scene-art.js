const root = document.querySelector(".scene-wrap");
const legacyScene = root?.querySelector("svg");
const legacyPet = legacyScene?.querySelector("#pet");

if (root && legacyScene && legacyPet) {
  const assetUrl = (name) => new URL(`./assets/${name}`, import.meta.url).href;
  const sceneImage = new Image();
  const characterImage = new Image();

  sceneImage.alt = "";
  sceneImage.decoding = "async";
  characterImage.alt = "小机，黑发蓝眼，穿白蓝连帽衫和猫咪围裙";
  characterImage.decoding = "async";

  const loadImage = (image, url) => new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error(`无法加载素材：${url}`));
    image.src = url;
    if (image.complete && image.naturalWidth > 0) resolve();
  });

  const sceneUrl = assetUrl("kitchen-scene.webp");
  const characterUrl = assetUrl("kitchen-pet.webp");

  Promise.all([
    loadImage(sceneImage, sceneUrl),
    loadImage(characterImage, characterUrl)
  ]).then(() => {
    const layer = document.createElement("div");
    layer.className = "illustrated-scene";
    layer.setAttribute("role", "img");
    layer.setAttribute("aria-label", "二次元厨房场景，小机在厨房里活动");

    sceneImage.className = "illustrated-scene__background";
    characterImage.className = "illustrated-scene__character";
    layer.append(sceneImage, characterImage);
    root.insertBefore(layer, root.firstChild);
    legacyScene.classList.add("legacy-scene-hidden");

    const actionClasses = [
      ["action-wash", "is-washing"],
      ["action-chop", "is-chopping"],
      ["action-slice", "is-chopping"],
      ["action-dice", "is-chopping"],
      ["action-mix", "is-mixing"],
      ["action-cook", "is-cooking"]
    ];

    const syncCharacter = () => {
      const transform = legacyPet.getAttribute("transform") ?? "translate(390 0)";
      const match = transform.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
      if (match) {
        const x = Number(match[1]);
        const y = Number(match[2]);
        const viewBox = legacyScene.viewBox.baseVal;
        const xPercent = (x / viewBox.width) * 100;
        const yPercent = ((y + 520) / 590) * 100;
        characterImage.style.left = `${Math.max(8, Math.min(86, xPercent))}%`;
        characterImage.style.bottom = `${Math.max(2, Math.min(28, 100 - yPercent))}%`;
      }

      characterImage.classList.toggle("is-walking", legacyPet.classList.contains("walking"));
      characterImage.classList.toggle("is-eating", legacyPet.classList.contains("eating"));
      for (const [sourceClass, visualClass] of actionClasses) {
        characterImage.classList.toggle(visualClass, legacyPet.classList.contains(sourceClass));
      }
      characterImage.classList.toggle("is-facing-left", legacyPet.classList.contains("facing-left"));
    };

    const observer = new MutationObserver(syncCharacter);
    observer.observe(legacyPet, { attributes: true, attributeFilter: ["class", "transform"] });
    syncCharacter();
    root.dataset.illustrated = "ready";
  }).catch((error) => {
    root.dataset.illustrated = "fallback";
    console.error("[OpenPet Kitchen] Anime art assets could not be loaded.", error);
    const caption = document.querySelector("#caption");
    if (caption) caption.textContent = "二次元素材暂时无法加载，正在显示备用预览。";
  });
}
