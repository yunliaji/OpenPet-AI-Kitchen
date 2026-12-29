import { Inventory } from "../src/domain/inventory.js";
import { CookingEngine } from "../src/domain/cooking.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenWorkflow } from "../src/domain/kitchen-workflow.js";
import { KitchenPlanner } from "../src/domain/kitchen-planner.js";
import { KitchenEconomy } from "../src/domain/kitchen-economy.js";
import { INGREDIENT_CATALOG } from "../src/domain/ingredient-catalog.js";
import { KitchenNavigator } from "../src/domain/navigation.js";
import { KitchenPathFollower } from "../src/integration/kitchen-path-follower.js";
import { BrowserKitchenActionPresenter } from "./browser-kitchen-action-presenter.js";
import { KITCHEN_GRID, KITCHEN_FURNITURE, createKitchenCollisionMap, getInteractionCell } from "../src/domain/scene-layout.js";

const fridgePanel=document.querySelector("#fridge-stock"),shopPanel=document.querySelector("#shop-items"),coinBalance=document.querySelector("#coin-balance");
const pet=document.querySelector("#pet"),caption=document.querySelector("#caption"),action=document.querySelector("#action"),locationLabel=document.querySelector("#location"),thought=document.querySelector("#thought"),mood=document.querySelector("#mood"),log=document.querySelector("#log"),play=document.querySelector("#play"),reset=document.querySelector("#reset"),ingredientsPanel=document.querySelector(".ingredients");
const navigator=new KitchenNavigator({...KITCHEN_GRID,blocked:createKitchenCollisionMap()});
const inventoryStorageKey="openpet-kitchen-inventory-v1";
const initialInventory=[
 {id:"carrot",name:"胡萝卜",quantity:2,unit:"根",state:"whole"},
 {id:"tomato",name:"番茄",quantity:3,unit:"个",state:"whole"},
 {id:"egg",name:"鸡蛋",quantity:4,unit:"个",state:"whole"},
 {id:"flour",name:"面粉",quantity:10,unit:"次",state:"whole"},
 {id:"rice",name:"大米",quantity:10,unit:"次",state:"whole"},
 {id:"oil",name:"食用油",quantity:15,unit:"次",state:"whole"},
 {id:"salt",name:"食盐",quantity:20,unit:"次",state:"whole"},
 {id:"soy-sauce",name:"酱油",quantity:12,unit:"次",state:"whole"}
];
let savedInventory=null;
try{savedInventory=JSON.parse(localStorage.getItem(inventoryStorageKey)??"null")}catch{}
const inventory=new Inventory(Array.isArray(savedInventory)?savedInventory:initialInventory);
const stationIds=["fridge","prep-counter","stove","sink","dining-table"];
const stations=stationIds.map(id=>{const cell=getInteractionCell(id);const furniture=KITCHEN_FURNITURE.find(item=>item.id===id);return {id,name:furniture.name,kind:"workstation",zone:id,position:cell,interactionRange:.1}});
const kitchenWorld=new KitchenWorld(stations);
const shopCatalog=INGREDIENT_CATALOG;
const storageKey="openpet-kitchen-economy-v1";
const todayKey=()=>Math.floor(Date.now()/86400000);
const currentDay=todayKey()+1;
const economy=new KitchenEconomy({catalog:shopCatalog,day:currentDay});
let economySnapshot=null;
try{economySnapshot=JSON.parse(localStorage.getItem(storageKey)??"null")}catch{}
if(economySnapshot)economy.restore(economySnapshot);
for(let day=economy.status.day;day<currentDay;day++)economy.advanceDay({dailyCoins:{min:8,max:18},fridgeCount:2});
if(economy.status.lastGrantDay!==economy.status.day)economy.grantDailyCoins({min:8,max:18});
if(!economy.fridgeStock.length)economy.refreshFridge({count:2});
function saveEconomy(){localStorage.setItem(storageKey,JSON.stringify(economy.snapshot()));localStorage.setItem(inventoryStorageKey,JSON.stringify(inventory.list()))}
function renderEconomy(){
 coinBalance.textContent=String(economy.status.coins);
 fridgePanel.replaceChildren(...economy.fridgeStock.map(item=>{const row=document.createElement("div");row.textContent=item.name;const qty=document.createElement("b");qty.textContent=`${item.quantity}${item.unit}`;row.append(qty);return row}));
 shopPanel.replaceChildren(...economy.shopCatalog.map(item=>{const row=document.createElement("div");row.textContent=`${item.name} · ${item.category} · ${item.quantity}${item.unit}/包 · ${item.price} 金币`;const buy=document.createElement("button");buy.type="button";buy.textContent="购买";buy.addEventListener("click",()=>{try{economy.purchase(item.id,inventory,1);renderInventory();renderEconomy();saveEconomy();addLog(`购买了${item.name}，花费 ${item.price} 金币。`)}catch(error){addLog(error.message==="Not enough coins"?"金币不足，暂时买不起。":error.message)}});row.append(buy);return row}));
}
const cookingEngine=new CookingEngine({inventory});
const workflow=new KitchenWorkflow({cookingEngine,kitchenWorld});
const planner=new KitchenPlanner();
const workstationCells=Object.fromEntries(stationIds.map(id=>[id,getInteractionCell(id)]));
const recipes=[
 {id:"carrot-dish",name:"胡萝卜料理",type:"fixed",priority:2,
  ingredients:[{ingredientId:"carrot",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1}],
  steps:[
   {action:"wash",phase:"preparing",workstationId:"sink",transform:[{ingredientId:"carrot",from:"whole",to:"washed"}]},
   {action:"chop",phase:"preparing",workstationId:"prep-counter",transform:[{ingredientId:"carrot",from:"washed",to:"chopped"}]},
   {action:"cook",phase:"cooking",workstationId:"stove",consume:[{ingredientId:"carrot",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1}]}
  ]},
 {id:"tomato-egg",name:"番茄炒蛋",type:"fixed",priority:3,
  ingredients:[{ingredientId:"tomato",quantity:1},{ingredientId:"egg",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1},{ingredientId:"soy-sauce",quantity:1}],
  steps:[
   {action:"wash",phase:"preparing",workstationId:"sink",transform:[{ingredientId:"tomato",from:"whole",to:"washed"}]},
   {action:"chop",phase:"preparing",workstationId:"prep-counter",transform:[{ingredientId:"tomato",from:"washed",to:"chopped"}]},
   {action:"cook",phase:"cooking",workstationId:"stove",consume:[{ingredientId:"tomato",quantity:1},{ingredientId:"egg",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1},{ingredientId:"soy-sauce",quantity:1}]}
  ]},
 {id:"simple-pancake",name:"简易面饼",type:"fixed",priority:1,
  ingredients:[{ingredientId:"flour",quantity:2},{ingredientId:"egg",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1}],
  steps:[
   {action:"mix",phase:"preparing",workstationId:"prep-counter",transform:[{ingredientId:"flour",from:"whole",to:"mixed"},{ingredientId:"egg",from:"whole",to:"mixed"}]},
   {action:"cook",phase:"cooking",workstationId:"stove",consume:[{ingredientId:"flour",quantity:2},{ingredientId:"egg",quantity:1},{ingredientId:"oil",quantity:1},{ingredientId:"salt",quantity:1}]}
  ]}
];
const recipe={
 id:"carrot-soup-prep",name:"胡萝卜料理",type:"fixed",
 ingredients:[{ingredientId:"carrot",quantity:1}],
 steps:[
  {action:"wash",phase:"preparing",workstationId:"sink",transform:[{ingredientId:"carrot",from:"whole",to:"washed"}]},
  {action:"chop",phase:"preparing",workstationId:"prep-counter",transform:[{ingredientId:"carrot",from:"washed",to:"chopped"}]},
  {action:"cook",phase:"cooking",workstationId:"stove",transform:[{ingredientId:"carrot",from:"chopped",to:"cooked"}]}
 ]
};
// Scene-space anchors keep the character at the front edge of each workstation.
const cellToSvg=cell=>({x:60+cell.x*84,y:(({0:410,1:465,2:520})[cell.y]??465)-520});
let currentCell={x:4,y:1},running=false,cancelRequested=false,session=null,movementAbortController=null;
function publishExecution(status,recipe,executedSteps,error=null){
 window.dispatchEvent(new CustomEvent("openpet:kitchen-execution",{detail:{
  session:session?{id:session.id,state:session.state}:null,
  recipe:recipe?structuredClone(recipe):null,
  mode:recipe?.type==="freeform"?"freeform":"recipe",
  executionStatus:status,
  executedSteps:structuredClone(executedSteps),
  technicalError:error?{name:error.name,message:error.message}:null
 }}));
}
function renderPosition(cell){const p=cellToSvg(cell);pet.setAttribute("transform",`translate(${p.x} ${p.y})`)}
const actionPresenter=new BrowserKitchenActionPresenter({
 characterElement:pet,
 durationMs:850,
 onState:event=>{
  if(event.status==="started"){
   action.textContent=({wash:"清洗食材",chop:"切配食材",slice:"切片",dice:"切丁",mix:"混合食材",cook:"烹饪料理"})[event.action]??"正在操作";
   caption.textContent=`小机正在工作台执行：${action.textContent}。`;
  }
 }
});
const pathFollower=new KitchenPathFollower({
 characterProvider:{async getCharacter(){const p=cellToSvg(currentCell);return {cell:{...currentCell},position:{...p}}}},
 navigatorProvider:{async getNavigator(){return navigator}},
 characterMover:{async moveToCell({targetCell,signal}){
  if(signal?.aborted||cancelRequested)return {status:"cancelled"};
  const from=cellToSvg(currentCell),to=cellToSvg(targetCell);
  const direction=targetCell.y<currentCell.y?"back":targetCell.y>currentCell.y?"front":targetCell.x<currentCell.x?"left":"right";
  pet.dataset.direction=direction;
  pet.setAttribute("class",direction==="back"?"walking facing-back":direction==="left"?"walking facing-left":direction==="right"?"walking facing-right":"walking");
  for(let frame=1;frame<=12;frame++){
   if(signal?.aborted||cancelRequested)return {status:"cancelled"};
   const progress=frame/12;
   pet.setAttribute("transform",`translate(${from.x+(to.x-from.x)*progress} ${from.y+(to.y-from.y)*progress})`);
   await wait(22);
  }
  currentCell={...targetCell};
  renderPosition(currentCell);
  return {status:"arrived"};
 }}
});

function setStatus(s){locationLabel.textContent=s.location;action.textContent=s.action;thought.textContent=s.thought;caption.textContent=s.caption;mood.textContent=s.mood;pet.setAttribute("class",s.cls)}
function addLog(message){const li=document.createElement("li"),small=document.createElement("small");li.append(document.createTextNode(message));small.textContent="刚刚";li.append(small);log.prepend(li);while(log.children.length>5)log.lastElementChild.remove()}
function renderInventory(){ingredientsPanel.replaceChildren(...inventory.list().map(item=>{const row=document.createElement("div");row.textContent=`${item.name} · ${item.state}`;const count=document.createElement("b");count.textContent=`${item.quantity}${item.unit}`;row.append(count);return row}))}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function walkTo(goal,label){
 const result=await pathFollower.moveAlongPath({characterId:"openpet-preview",targetCell:goal,reason:"local_preview",signal:movementAbortController?.signal});
 if(result.status!=="arrived"){if(result.status!=="cancelled")addLog(`无法到达${label}：${result.status}。`);return false}
 return true
}
function setBusy(busy){running=busy;play.disabled=busy;reset.disabled=busy;play.textContent=busy?"小机正在真实操作…":"让小机决定做什么 ↗"}
async function runCooking(){
 if(running)return;
 cancelRequested=false;movementAbortController=new AbortController();setBusy(true);
 let selectedRecipe=null;
 let executedSteps=[];
 try{
  const decision=planner.plan({recipes,inventory,kitchenWorld,navigator,characterCell:currentCell,workstationCells,availableTools:[],availableAppliances:[]});
  if(decision.status!=="planned"){
   addLog("小机检查了现有菜谱，但目前没有能完成的料理。");
   setStatus({location:"厨房中央",action:"暂不烹饪",thought:"材料、设备或路线还不满足条件，我先不勉强开始。",caption:"没有找到当前可执行的菜谱。",mood:"平静 · 重新考虑",cls:""});
   return;
  }
  const selected=decision.plan.recipe;
  selectedRecipe=selected;
  executedSteps=[];
  session=cookingEngine.start(selected);
  addLog(`本地规划器根据库存和路线选中：${selected.name}。`);
  setStatus({location:"厨房",action:`决定制作：${selected.name}`,thought:decision.plan.reason,caption:`本地规划器选中了「${selected.name}」，正在模拟操作顺序。`,mood:"专注 · 已制定计划",cls:""});
  const labels={wash:"清洗食材",chop:"切配食材",slice:"切片",dice:"切丁",mix:"混合食材",cook:"烹饪料理"};
  for(const plannedStep of decision.plan.steps){
   if(cancelRequested)break;
   const step=cookingEngine.getCurrentStep(session.id);
   const stationId=plannedStep.workstationId;
   const target=stationId?workstationCells[stationId]:currentCell;
   const station=stationId?kitchenWorld.getObject(stationId):null;
   const stationLabel=station?.name??"操作位置";
   const verb=labels[step.action]??step.action;
   const reached=await walkTo(target,stationLabel);if(!reached)break;
   setStatus({location:`${stationLabel}旁`,action:verb,thought:`现在进行第 ${plannedStep.index+1} 步：${verb}。`,caption:`小机到达${stationLabel}，正在执行经过验证的步骤。`,mood:"专注 · 正在操作",cls:step.phase==="cooking"?"cooking":"walking"});
   const presentation=await actionPresenter.playStep({
    action:step.action,phase:step.phase??"preparing",workstationId:stationId,
    stepIndex:plannedStep.index,signal:movementAbortController?.signal
   });
   if(presentation.status!=="completed"||cancelRequested)break;
   const execution=workflow.executeStep({sessionId:session.id,characterId:"openpet-main",character:{position:{...currentCell}},action:step.action,workstationId:stationId});
   session=execution.session;
   executedSteps.push({index:plannedStep.index,action:step.action,phase:step.phase??"preparing",workstationId:stationId,ingredientsUsed:structuredClone(step.consume??[]),transformations:structuredClone(step.transform??[]),completed:true,resultingSessionState:session.state});
   renderInventory();addLog(`${verb}完成。`);await wait(350);
  }
  if(!cancelRequested&&session?.state==="ready_to_serve"){
   session=cookingEngine.complete(session.id);
   publishExecution("completed",selectedRecipe,executedSteps);
   setStatus({location:"灶台前",action:"料理完成",thought:`「${selected.name}」做好了。`,caption:`厨房模拟完成：${selected.name}。`,mood:"满足 · 有成就感",cls:"eating"});
   addLog(`${selected.name}完成，食材状态已记录。`);
  }else if(cancelRequested){
   if(session && !["completed","cancelled","failed"].includes(session.state))session=cookingEngine.cancel(session.id);
   publishExecution("interrupted",selectedRecipe,executedSteps);
   addLog("本次操作已暂停；已完成步骤保留，未执行步骤没有被伪造。");
  }else if(session?.state!=="completed"){
   publishExecution("technical_error",selectedRecipe,executedSteps,new Error("Kitchen execution stopped before completion"));
  }
 }catch(error){if(session)publishExecution("technical_error",selectedRecipe,executedSteps,error);addLog(`操作失败：${error.message}`);setStatus({location:"厨房",action:"操作中止",thought:"这一步没有成功，我需要重新检查。",caption:error.message,mood:"平静 · 检查中",cls:""})}
 finally{movementAbortController=null;setBusy(false);renderInventory();saveEconomy()}
}
play.addEventListener("click",runCooking);
reset.addEventListener("click",()=>{if(running){cancelRequested=true;movementAbortController?.abort();return}currentCell={x:4,y:1};renderPosition(currentCell);pet.setAttribute("class","");action.textContent="观察厨房";locationLabel.textContent="料理台附近";thought.textContent="先熟悉一下环境。";caption.textContent="小机回到初始位置。";mood.textContent="心情平静 · 精神不错";addLog("小机回到初始位置。")});
renderPosition(currentCell);renderInventory();renderEconomy();saveEconomy();
setInterval(()=>{economy.refreshFridge({count:2});renderEconomy();saveEconomy();addLog("冰箱补充了新一批随机食材。")},5*60*1000);
setInterval(()=>{const day=todayKey()+1;while(economy.status.day<day){const result=economy.advanceDay({dailyCoins:{min:8,max:18},fridgeCount:2});addLog(`新的一天，小机获得 ${result.granted} 枚金币。`)}renderEconomy();saveEconomy()},60*1000);
