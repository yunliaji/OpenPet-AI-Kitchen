const DIRECTIONS = new Set(["front","front-left","left","back-left","back","back-right","right","front-right"]);
const ACTION_POSES = Object.freeze({
  idle: "idle",
  walk: "walk",
  wash: "wash",
  chop: "chop",
  slice: "chop",
  dice: "chop",
  mix: "mix",
  cook: "cook",
  open_fridge: "fridge",
  pickup: "pickup",
  carry: "carry",
  serve: "serve",
  eat: "eat",
  clean: "clean",
  rest: "rest",
  talk: "talk"
});
const POSE_FILES = Object.freeze({
  "idle-front": "idle-front.webp",
  "idle-side": "idle-side.webp",
  "idle-back": "idle-back.webp",
  "walk-front": "walk-front.webp",
  "walk-side": "walk-side.webp",
  "walk-back": "walk-back.webp",
  "wash-side": "wash-side.webp",
  "chop-side": "chop-side.webp",
  "mix-side": "mix-side.webp",
  "cook-side": "cook-side.webp",
  "fridge-back": "fridge-back.webp",
  "pickup-back": "pickup-back.webp",
  "carry-three-quarter": "carry-three-quarter.webp",
  "serve-three-quarter": "serve-three-quarter.webp",
  "eat-front": "eat-front.webp",
  "clean-side": "clean-side.webp",
  "rest-front": "rest-front.webp",
  "talk-front": "talk-front.webp"
});

function viewForDirection(direction) {
  if (direction === "back" || direction.startsWith("back-")) return "back";
  if (direction === "left" || direction === "right" || direction.endsWith("-left") || direction.endsWith("-right")) return "side";
  return "front";
}

export function resolveCharacterPose({ direction = "front", action = "idle" } = {}) {
  if (!DIRECTIONS.has(direction)) throw new TypeError(`Unsupported character direction: ${direction}`);
  const normalizedAction = ACTION_POSES[action] ? action : "idle";
  const pose = ACTION_POSES[normalizedAction];
  const preferredView = viewForDirection(direction);
  const poseView = ({
    fridge: "back",
    pickup: "back",
    carry: "three-quarter",
    serve: "three-quarter",
    wash: "side",
    chop: "side",
    mix: "side",
    cook: "side",
    clean: "side",
    eat: "front",
    rest: "front",
    talk: "front"
  })[pose] ?? preferredView;
  const key = `${pose}-${poseView}`;
  const fallbackKey = `idle-${preferredView}`;
  return Object.freeze({
    direction,
    action: normalizedAction,
    pose,
    view: poseView,
    asset: POSE_FILES[key] ?? POSE_FILES[fallbackKey] ?? POSE_FILES["idle-front"],
    fallbackAsset: POSE_FILES[fallbackKey] ?? POSE_FILES["idle-front"],
    mirrored: direction === "right" || direction.endsWith("-right")
  });
}
