import { KitchenNavigator } from "../src/domain/navigation.js";
import { KITCHEN_GRID, createKitchenCollisionMap, getInteractionCell } from "../src/domain/scene-layout.js";

const pet=document.querySelector("#pet"),caption=document.querySelector("#caption"),action=document.querySelector("#action"),locationLabel=document.querySelector("#location"),thought=document.querySelector("#thought"),mood=document.querySelector("#mood"),log=document.querySelector("#log"),play=document.querySelector("#play"),reset=document.querySelector("#reset");
const navigator=new KitchenNavigator({...KITCHEN_GRID,blocked:createKitchenCollisionMap()});
const destinations=[
{cell:getInteractionCell("fridge",{x:4,y:1}),location:"冰箱旁边",action:"检查食材",thought:"看看还有什么可以用。",caption:"小机走到冰箱旁，准备检查食材。",mood:"有点好奇 · 注意力集中",cls:"walking"},
{cell:getInteractionCell("prep-counter",{x:1,y:1}),location:"料理台前",action:"准备食材",thought:"先把食材准备好。",caption:"小机来到料理台前，开始准备。",mood:"专注 · 心情不错",cls:"walking"},
{cell:getInteractionCell("stove",{x:4,y:1}),location:"灶台前",action:"模拟烹饪",thought:"火候还需要留意。",caption:"小机在灶台前进行烹饪动作预览。",mood:"认真 · 有点期待",cls:"cooking"},
{cell:getInteractionCell("dining-table",{x:7,y:1}),location:"餐桌旁",action:"准备享用料理",thought:"忙完了，休息一下。",caption:"小机把料理端到餐桌旁。",mood:"满足 · 放松",cls:"eating"}
];
const cellToSvg=cell=>({x:40+cell.x*80,y:(cell.y-1)*48});
let currentCell={x:4,y:1},running=false,cancelRequested=false;
function renderPosition(cell){const p=cellToSvg(cell);pet.setAttribute("transform",`translate(${p.x} ${p.y})`)}
function setStatus(s){locationLabel.textContent=s.location;action.textContent=s.action;thought.textContent=s.thought;caption.textContent=s.caption;mood.textContent=s.mood;pet.setAttribute("class",s.cls)}
function addLog(message){const li=document.createElement("li"),small=document.createElement("small");li.append(document.createTextNode(message));small.textContent="刚刚";li.append(small);log.prepend(li);while(log.children.length>5)log.lastElementChild.remove()}
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function walkTo(goal,label){
 const route=navigator.createRoute(currentCell,goal);
 if(route.status!=="found"&&route.status!=="already_there"){addLog(`无法到达${label}：路线被阻挡。`);return false}
 while(route.path.length){if(cancelRequested)return false;const next=route.path.shift(),before=cellToSvg(currentCell),after=cellToSvg(next);pet.setAttribute("class",after.x<before.x?"walking facing-left":"walking");renderPosition(next);await wait(420);currentCell=next}
 return true
}
function setBusy(busy){running=busy;play.disabled=busy;reset.disabled=busy;play.textContent=busy?"小机正在行动…":"再次播放动作预览 ↗"}
async function runPreview(){
 if(running)return;cancelRequested=false;setBusy(true);addLog("小机开始规划厨房路线。");
 try{
  setStatus({location:"料理台附近",action:"观察厨房",thought:"先熟悉一下环境。",caption:"小机正在看看今天的厨房。",mood:"心情平静 · 精神不错",cls:""});
  for(const d of destinations){if(cancelRequested)break;const reached=await walkTo(d.cell,d.location);if(!reached)break;setStatus(d);addLog(`到达${d.location}，开始${d.action}。`);await wait(650)}
  if(!cancelRequested)addLog("厨房路线预览完成。");
 }catch(error){addLog(`移动停止：${error.message}`)}
 finally{setBusy(false);if(cancelRequested){pet.setAttribute("class","");action.textContent="移动已停止";thought.textContent="路线已暂停，没有继续原地踏步。";caption.textContent="小机停下了，等待新的路线。";mood.textContent="平静 · 等待中"}}
}
play.addEventListener("click",runPreview);
reset.addEventListener("click",()=>{cancelRequested=true;currentCell={x:4,y:1};renderPosition(currentCell);pet.setAttribute("class","");action.textContent="观察厨房";locationLabel.textContent="料理台附近";thought.textContent="先熟悉一下环境。";caption.textContent="小机回到初始位置。";mood.textContent="心情平静 · 精神不错";addLog("小机回到初始位置，当前移动已停止。")});
renderPosition(currentCell);
