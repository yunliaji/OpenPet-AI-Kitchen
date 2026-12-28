import { Inventory } from "../src/domain/inventory.js";
import { CookingEngine } from "../src/domain/cooking.js";
import { KitchenWorld } from "../src/domain/kitchen-world.js";
import { KitchenWorkflow } from "../src/domain/kitchen-workflow.js";
import { KitchenNavigator } from "../src/domain/navigation.js";
import { KITCHEN_GRID, KITCHEN_FURNITURE, createKitchenCollisionMap, getInteractionCell } from "../src/domain/scene-layout.js";

const pet=document.querySelector("#pet"),caption=document.querySelector("#caption"),action=document.querySelector("#action"),locationLabel=document.querySelector("#location"),thought=document.querySelector("#thought"),mood=document.querySelector("#mood"),log=document.querySelector("#log"),play=document.querySelector("#play"),reset=document.querySelector("#reset"),ingredientsPanel=document.querySelector(".ingredients");
const navigator=new KitchenNavigator({...KITCHEN_GRID,blocked:createKitchenCollisionMap()});
const inventory=new Inventory([
 {id:"carrot",name:"胡萝卜",quantity:2,unit:"根",state:"whole"},
 {id:"tomato",name:"番茄",quantity:3,unit:"个",state:"whole"},
 {id:"egg",name:"鸡蛋",quantity:4,unit:"个",state:"whole"},
 {id:"flour",name:"面粉",quantity:1,unit:"袋",state:"whole"}
]);
const stationIds=["fridge","prep-counter","stove","sink","dining-table"];
const stations=stationIds.map(id=>{const cell=getInteractionCell(id);const furniture=KITCHEN_FURNITURE.find(item=>item.id===id);return {id,name:furniture.name,kind:"workstation",zone:id,position:cell,interactionRange:.1}});
const kitchenWorld=new KitchenWorld(stations);
const cookingEngine=new CookingEngine({inventory});
const workflow=new KitchenWorkflow({cookingEngine,kitchenWorld});
const recipe={
 id:"carrot-soup-prep",name:"胡萝卜料理",type:"fixed",
 ingredients:[{ingredientId:"carrot",quantity:1}],
 steps:[
  {action:"wash",phase:"preparing",workstationId:"sink",transform:[{ingredientId:"carrot",from:"whole",to:"washed"}]},
  {action:"chop",phase:"preparing",workstationId:"prep-counter",transform:[{ingredientId:"carrot",from:"washed",to:"chopped"}]},
  {action:"cook",phase:"cooking",workstationId:"stove",transform:[{ingredientId:"carrot",from:"chopped",to:"cooked"}]}
 ]
};
const cellToSvg=cell=>({x:40+cell.x*80,y:(cell.y-1)*48});
let currentCell={x:4,y:1},running=false,cancelRequested=false,session=null;
function renderPosition(cell){const p=cellToSvg(cell);pet.setAttribute("transform",`translate(${p.x} ${p.y})`)}
function setStatus(s){locationLabel.textContent=s.location;action.textContent=s.action;thought.textContent=s.thought;caption.textContent=s.caption;mood.textContent=s.mood;pet.setAttribute("class",s.cls)}
function addLog(message){const li=document.createElement("li"),small=document.createElement("small");li.append(document.createTextNode(message));small.textContent="刚刚";li.append(small);log.prepend(li);while(log.children.length>5)log.lastElementChild.remove()}
function renderInventory(){ingredientsPanel.replaceChildren(...inventory.list().map(item=>{const row=document.createElement("div");row.textContent=`${item.name} · ${item.state}`;const count=document.createElement("b");count.textContent=`${item.quantity}${item.unit}`;row.append(count);return row}))}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function walkTo(goal,label){
 const route=navigator.createRoute(currentCell,goal);
 if(route.status!=="found"&&route.status!=="already_there"){addLog(`无法到达${label}：路线被阻挡。`);return false}
 while(route.path.length){if(cancelRequested)return false;const next=route.path.shift(),before=cellToSvg(currentCell),after=cellToSvg(next);pet.setAttribute("class",after.x<before.x?"walking facing-left":"walking");renderPosition(next);await wait(420);currentCell=next}
 return true
}
function setBusy(busy){running=busy;play.disabled=busy;reset.disabled=busy;play.textContent=busy?"小机正在真实操作…":"再做一次胡萝卜料理 ↗"}
async function runCooking(){
 if(running)return;
 cancelRequested=false;setBusy(true);addLog("小机检查库存，开始准备胡萝卜料理。");
 try{
  session=cookingEngine.start(recipe);
  const sequence=[
   {station:"sink",cell:getInteractionCell("sink",currentCell),location:"水槽旁",verb:"清洗胡萝卜",thought:"先把胡萝卜洗干净。",cls:"walking"},
   {station:"prep-counter",cell:getInteractionCell("prep-counter",getInteractionCell("sink")),location:"料理台前",verb:"切胡萝卜",thought:"洗好了，现在切成小块。",cls:"walking"},
   {station:"stove",cell:getInteractionCell("stove",getInteractionCell("prep-counter")),location:"灶台前",verb:"烹饪胡萝卜",thought:"开始加热，注意火候。",cls:"cooking"}
  ];
  for(const item of sequence){
   if(cancelRequested)break;
   const reached=await walkTo(item.cell,item.location);if(!reached)break;
   const station=kitchenWorld.getObject(item.station);
   setStatus({location:item.location,action:item.verb,thought:item.thought,caption:`小机到达${item.location}，正在${item.verb}。`,mood:"专注 · 正在操作",cls:item.cls});
   await wait(550);
   if(cancelRequested)break;
   const result=workflow.executeStep({sessionId:session.id,characterId:"openpet-main",character:{position:{...currentCell}},action:cookingEngine.getCurrentStep(session.id).action,workstationId:item.station});
   renderInventory();
   addLog(`${item.verb}完成，胡萝卜状态：${inventory.get("carrot").state}。`);
   await wait(350);
  }
  if(!cancelRequested&&session?.state==="ready_to_serve"){
   cookingEngine.complete(session.id);
   setStatus({location:"灶台前",action:"料理完成",thought:"终于做好了，可以端上桌了。",caption:"胡萝卜料理已完成，食材状态已同步。",mood:"满足 · 有成就感",cls:"eating"});
   addLog("胡萝卜料理完成。后台库存已记录熟食状态。");
  }else if(cancelRequested){addLog("本次操作已暂停；已完成步骤保留，未执行步骤没有被伪造。")}
 }catch(error){addLog(`操作失败：${error.message}`);setStatus({location:"厨房",action:"操作中止",thought:"这一步没有成功，我需要重新检查。",caption:error.message,mood:"平静 · 检查中",cls:""})}
 finally{setBusy(false);renderInventory()}
}
play.addEventListener("click",runCooking);
reset.addEventListener("click",()=>{if(running){cancelRequested=true;return}currentCell={x:4,y:1};renderPosition(currentCell);pet.setAttribute("class","");action.textContent="观察厨房";locationLabel.textContent="料理台附近";thought.textContent="先熟悉一下环境。";caption.textContent="小机回到初始位置。";mood.textContent="心情平静 · 精神不错";addLog("小机回到初始位置。")});
renderPosition(currentCell);renderInventory();
