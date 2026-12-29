const list = document.querySelector("#recipe-list");
const detail = document.querySelector("#recipe-detail");
const recipes = [
 {id:"tomato-egg",name:"番茄炒蛋",icon:"🍅",time:"约 12 分钟",ingredients:["番茄 ×1","鸡蛋 ×1","食用油 ×1","食盐 ×1","酱油 ×1"],steps:["到水槽前清洗番茄","到料理台切好番茄","在灶台炒制鸡蛋与番茄","装盘并端到餐桌"]},
 {id:"carrot-dish",name:"胡萝卜料理",icon:"🥕",time:"约 10 分钟",ingredients:["胡萝卜 ×1","食用油 ×1","食盐 ×1"],steps:["在水槽清洗胡萝卜","在料理台切配","到灶台完成烹饪","装盘并整理料理台"]},
 {id:"simple-pancake",name:"简易面饼",icon:"🥞",time:"约 15 分钟",ingredients:["面粉 ×2","鸡蛋 ×1","食用油 ×1","食盐 ×1"],steps:["在料理台混合面糊","准备平底锅","在灶台煎制面饼","装盘并端上餐桌"]}
];
function showRecipe(recipe) {
 detail.replaceChildren();
 const heading=document.createElement("div"); heading.className="recipe-detail__heading"; heading.textContent=recipe.name;
 const meta=document.createElement("small"); meta.textContent=recipe.time;
 const ingredientTitle=document.createElement("b"); ingredientTitle.textContent="需要食材";
 const ingredientLine=document.createElement("p"); ingredientLine.textContent=recipe.ingredients.join("、");
 const stepsTitle=document.createElement("b"); stepsTitle.textContent="小机的制作过程";
 const steps=document.createElement("ol");
 recipe.steps.forEach(step=>{const item=document.createElement("li");item.textContent=step;steps.append(item)});
 detail.append(heading,meta,ingredientTitle,ingredientLine,stepsTitle,steps);
 list.querySelectorAll("button").forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.recipeId===recipe.id)));
}
if(list&&detail){
 recipes.forEach(recipe=>{const button=document.createElement("button");button.type="button";button.className="recipe-choice";button.dataset.recipeId=recipe.id;button.textContent=recipe.icon+"  "+recipe.name;button.addEventListener("click",()=>showRecipe(recipe));list.append(button)});
 showRecipe(recipes[0]);
}