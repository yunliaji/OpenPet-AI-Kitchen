const root=document.querySelector(".scene-wrap");
const legacyScene=root?.querySelector("svg");
const character=legacyScene?.querySelector("#pet");
if(root&&legacyScene&&character){
 const sceneImage=new Image();
 const characterImage=new Image();
 sceneImage.src="./assets/kitchen-scene.webp";
 characterImage.src="./assets/kitchen-pet.webp";
 Promise.all([sceneImage.decode(),characterImage.decode()]).then(()=>{
  const layer=document.createElement("div");
  layer.className="illustrated-scene";
  layer.setAttribute("role","img");
  layer.setAttribute("aria-label","温暖的二次元厨房，小机在厨房里活动");
  sceneImage.className="illustrated-scene__background";
  characterImage.className="illustrated-scene__character";
  characterImage.alt="小机，黑发蓝眼，穿白蓝连帽衫和猫咪围裙";
  layer.append(sceneImage,characterImage);
  root.insertBefore(layer,root.firstChild);
  legacyScene.classList.add("legacy-scene-hidden");
  const syncCharacter=()=>{
   const transform=character.getAttribute("transform")??"translate(390 0)";
   const match=transform.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/);
   if(match){
    const x=Number(match[1]),y=Number(match[2]);
    const svgBox=legacyScene.viewBox.baseVal;
    const xPercent=(x/svgBox.width)*100;
    const yPercent=((y+520)/590)*100;
    characterImage.style.left=`${Math.max(8,Math.min(86,xPercent))}%`;
    characterImage.style.bottom=`${Math.max(2,Math.min(28,100-yPercent))}%`;
   }
   characterImage.classList.toggle("is-walking",character.classList.contains("walking"));
   characterImage.classList.toggle("is-cooking",["action-wash","action-chop","action-mix","action-cook"].some(c=>character.classList.contains(c)));
   characterImage.classList.toggle("is-eating",character.classList.contains("eating"));
   characterImage.style.transform=character.classList.contains("facing-left")?"translateX(-50%) scaleX(-1)":"translateX(-50%)";
  };
  const observer=new MutationObserver(syncCharacter);
  observer.observe(character,{attributes:true,attributeFilter:["class","transform"]});
  syncCharacter();
 }).catch(()=>{});
}
