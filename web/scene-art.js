import { resolveCharacterPose } from "../src/domain/character-pose.js";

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

  Promise.all([loadImage(sceneImage, sceneUrl), loadImage(characterImage, characterUrl)]).then(() => {
    const layer = document.createElement("div");
    layer.className = "illustrated-scene";
    layer.setAttribute("role", "img");
    layer.setAttribute("aria-label", "二次元厨房场景，小机在厨房里活动");
    sceneImage.className = "illustrated-scene__background";
    characterImage.className = "illustrated-scene__character";
    const emotion = document.createElement("span");
    emotion.className = "character-emotion";
    emotion.setAttribute("aria-hidden", "true");
    emotion.textContent = "♪";
    layer.append(sceneImage, characterImage, emotion);
    root.insertBefore(layer, root.firstChild);
    legacyScene.classList.add("legacy-scene-hidden");

    const actionForClass = () => {
      const classes = legacyPet.classList;
      if (classes.contains("action-fridge")) return "open_fridge";
      if (classes.contains("action-pickup")) return "pickup";
      if (classes.contains("action-carry")) return "carry";
      if (classes.contains("action-serve")) return "serve";
      if (classes.contains("action-wash")) return "wash";
      if (classes.contains("action-chop")) return "chop";
      if (classes.contains("action-slice")) return "slice";
      if (classes.contains("action-dice")) return "dice";
      if (classes.contains("action-mix")) return "mix";
      if (classes.contains("action-cook")) return "cook";
      if (classes.contains("eating")) return "eat";
      if (classes.contains("walking")) return "walk";
      return "idle";
    };

    const directionForClass = () => {
      const explicit = legacyPet.dataset.direction;
      if (explicit) return explicit;
      if (legacyPet.classList.contains("facing-back")) return "back";
      if (legacyPet.classList.contains("facing-left")) return "left";
      if (legacyPet.classList.contains("facing-right")) return "right";
      return "front";
    };

    let lastPoseKey = "";
    let poseRequest = 0;
    const poseAssetsReady = new Set();

    const syncCharacter = async () => {
      const transform = legacyPet.getAttribute("transform") ?? "translate(390 0)";
      const match = transform.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
      if (match) {
        const x = Number(match[1]);
        const y = Number(match[2]);
        const viewBox = legacyScene.viewBox.baseVal;
        const xPercent = (x / viewBox.width) * 100;
        const yPercent = ((y + 520) / 590) * 100;
        characterImage.style.left = `${Math.max(8, Math.min(86, xPercent))}%`;
        characterImage.style.bottom = `${Math.max(2, Math.min(38, 100 - yPercent))}%`;
        emotion.style.left = characterImage.style.left;
        emotion.style.bottom = `${Math.min(94, Math.max(18, 100 - yPercent + 52))}%`;
        emotion.style.transform = "translateX(14px)";
      }

      const pose = resolveCharacterPose({ direction: directionForClass(), action: actionForClass() });
      const poseKey = `${pose.asset}:${pose.direction}:${pose.action}`;
      characterImage.classList.toggle("is-facing-left", pose.mirrored);
      characterImage.dataset.pose = poseKey;
      characterImage.classList.toggle("is-walking", pose.action === "walk");
      characterImage.classList.toggle("is-idle", pose.action === "idle" || pose.action === "rest");
      characterImage.classList.toggle("is-eating", pose.action === "eat");
      characterImage.classList.toggle("is-washing", pose.action === "wash");
      characterImage.classList.toggle("is-chopping", ["chop", "slice", "dice"].includes(pose.action));
      characterImage.classList.toggle("is-mixing", pose.action === "mix");
      characterImage.classList.toggle("is-cooking", pose.action === "cook");

      if (poseKey === lastPoseKey) return;
      lastPoseKey = poseKey;
      const request = ++poseRequest;
      const candidateUrl = assetUrl(pose.asset);
      try {
        if (!poseAssetsReady.has(pose.asset)) {
          await loadImage(new Image(), candidateUrl);
          poseAssetsReady.add(pose.asset);
        }
        if (request !== poseRequest) return;
        characterImage.src = candidateUrl;
        characterImage.dataset.poseSource = "directional";
      } catch {
        // Never show a front-facing portrait as a fake back/side view.
        if (request !== poseRequest) return;
        const correctViewFallback = pose.fallbackAsset;
        if (correctViewFallback !== pose.asset && poseAssetsReady.has(correctViewFallback)) {
          characterImage.src = assetUrl(correctViewFallback);
          characterImage.dataset.poseSource = "directional-fallback";
        } else if (pose.view === "front") {
          characterImage.src = characterUrl;
          characterImage.dataset.poseSource = "base-front-fallback";
        } else {
          characterImage.removeAttribute("src");
          characterImage.dataset.poseSource = "missing-view-asset";
          root.dataset.missingPose = pose.asset;
        }
      }
    };

    const observer = new MutationObserver(syncCharacter);
    observer.observe(legacyPet, { attributes: true, attributeFilter: ["class", "transform", "data-direction"] });
    syncCharacter();
    const idleReactions = ["♪", "…", "？", "♡", "！"];
    let reactionIndex = 0;
    window.setInterval(() => {
      const action = actionForClass();
      if (action !== "idle" && action !== "rest") return;
      reactionIndex = (reactionIndex + 1) % idleReactions.length;
      emotion.textContent = idleReactions[reactionIndex];
    }, 4300);
    root.dataset.illustrated = "ready";
  }).catch((error) => {
    root.dataset.illustrated = "fallback";
    console.error("[OpenPet Kitchen] Anime art assets could not be loaded.", error);
    const caption = document.querySelector("#caption");
    if (caption) caption.textContent = "二次元素材暂时无法加载，正在显示备用预览。";
  });
}
