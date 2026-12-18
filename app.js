const $=s=>document.querySelector(s);
const defaultPlan={name:"Моє тренування",exercises:[{name:"Жим ногами",sets:4},{name:"Тяга верхнього блока",sets:3},{name:"Жим від грудей",sets:3}]};
let plan=load("gymPlan",defaultPlan), completed=load("gymCompleted",{}), currentExercise=0, restSeconds=60, timerEnd=0, timerTotal=60, ticker=null, wakeLock=null;
function load(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
function save(){localStorage.setItem("gymPlan",JSON.stringify(plan));localStorage.setItem("gymCompleted",JSON.stringify(completed))}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2200)}
function doneCount(i){return completed[i]||0}
function totalSets(){return plan.exercises.reduce((a,e)=>a+Number(e.sets||0),0)}
function allDone(){return plan.exercises.length>0&&plan.exercises.every((e,i)=>doneCount(i)>=e.sets)}
function renderWorkout(){
 const e=plan.exercises[currentExercise];
 $("#exerciseTitle").textContent=e?.name||"Додай вправу";
 $("#exercisePosition").textContent=e?`${currentExercise+1} / ${plan.exercises.length}`:"—";
 $("#setProgress").textContent=`${plan.exercises.reduce((a,x,i)=>a+Math.min(doneCount(i),x.sets),0)} / ${totalSets()}`;
 $("#setsList").innerHTML=plan.exercises.length?plan.exercises.map((x,i)=>{const count=Number(x.sets)||0,done=Math.min(doneCount(i),count);return `<button class="exercise-progress ${i===currentExercise?"current":""} ${done===count?"complete":""}" data-go="${i}"><span class="exercise-info"><strong>${escapeHtml(x.name)}</strong><small>${done===count?"Виконано":`${count} запланованих підходів`}</small></span><span class="exercise-meter">${Array.from({length:count},(_,n)=>`<i class="${n<done?"filled":""}"></i>`).join("")}</span><span class="exercise-fraction">${done}/${count}</span></button>`}).join(""):'<p class="empty">Додай вправи у вкладці «Мій план».</p>';
 $("#setsList").querySelectorAll("[data-go]").forEach(el=>el.addEventListener("click",()=>{currentExercise=Number(el.dataset.go);renderWorkout()}));
 $("#completeSet").disabled=!e||allDone()||doneCount(currentExercise)>=Number(e.sets);
 $("#completeSet").textContent=allDone()?"✓ Тренування завершено":"✓  Підхід виконано";
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setTab(tab){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===tab));$("#timerView").classList.toggle("hidden",tab!=="timer");$("#planView").classList.toggle("hidden",tab!=="plan")}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>{if(b.dataset.tab==="plan")renderEditor();setTab(b.dataset.tab)}));
function renderEditor(){
 $("#workoutName").value=plan.name||"";
 $("#exerciseEditor").innerHTML=plan.exercises.map((e,i)=>`<div class="exercise-item"><input class="exercise-name" data-name="${i}" maxlength="45" value="${escapeHtml(e.name)}" aria-label="Назва вправи"><input class="exercise-sets" data-sets="${i}" type="number" min="1" max="20" value="${e.sets}" aria-label="Кількість підходів"><button class="remove-exercise" data-remove="${i}" aria-label="Видалити">×</button></div>`).join("");
 $("#exerciseEditor").querySelectorAll("[data-name]").forEach(el=>el.addEventListener("change",()=>{plan.exercises[+el.dataset.name].name=el.value.trim()||"Нова вправа";save();renderWorkout()}));
 $("#exerciseEditor").querySelectorAll("[data-sets]").forEach(el=>el.addEventListener("change",()=>{plan.exercises[+el.dataset.sets].sets=Math.max(1,Math.min(20,+el.value||1));save();renderWorkout()}));
 $("#exerciseEditor").querySelectorAll("[data-remove]").forEach(el=>el.addEventListener("click",()=>{let i=+el.dataset.remove;plan.exercises.splice(i,1);completed={};currentExercise=Math.min(currentExercise,Math.max(0,plan.exercises.length-1));save();renderEditor();renderWorkout()}));
}
$("#workoutName").addEventListener("change",e=>{plan.name=e.target.value.trim()||"Моє тренування";save()});
$("#addExercise").addEventListener("click",()=>{plan.exercises.push({name:"Нова вправа",sets:3});save();renderEditor();renderWorkout();$("#exerciseEditor").lastElementChild?.querySelector("input")?.focus()});
$("#resetWorkout").addEventListener("click",()=>{completed={};currentExercise=0;save();renderWorkout();toast("Прогрес скинуто")});
$("#backToWorkout").addEventListener("click",()=>{setTab("timer");renderWorkout()});
document.querySelectorAll(".preset").forEach(b=>b.addEventListener("click",()=>{restSeconds=+b.dataset.seconds;document.querySelectorAll(".preset").forEach(x=>x.classList.toggle("selected",x===b));$("#startRest").textContent=`Почати відпочинок · ${restSeconds} с`;resetClock()}));
function resetClock(){stopTimer();timerTotal=restSeconds;$("#clock").textContent=format(restSeconds);$("#progressBar").style.width="0%";$("#timerStatus").textContent="ГОТОВИЙ";$("#timerLabel").textContent="ВІДПОЧИНОК";$("#startRest").disabled=false;$("#startRest").textContent=`Почати відпочинок · ${restSeconds} с`}
function format(s){return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}
function stopTimer(){if(ticker)clearInterval(ticker);ticker=null;timerEnd=0;if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}}
async function startTimer(){
 stopTimer();timerTotal=restSeconds;timerEnd=Date.now()+restSeconds*1000;$("#timerStatus").textContent="ВІДПОЧИВАЄШ";$("#timerLabel").textContent="ЧАС ДО НАСТУПНОГО ПІДХОДУ";$("#startRest").disabled=true;
 try{if("wakeLock"in navigator)wakeLock=await navigator.wakeLock.request("screen")}catch(e){}
 ticker=setInterval(tick,200);tick();
}
function tick(){
 const left=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));$("#clock").textContent=format(left);$("#progressBar").style.width=`${Math.min(100,100*(1-left/timerTotal))}%`;
 if(left<=0){stopTimer();$("#clock").textContent="00:00";$("#timerStatus").textContent="ЧАС!";$("#timerLabel").textContent="ВІДПОЧИНОК ЗАВЕРШЕНО";$("#startRest").disabled=false;$("#startRest").textContent="Почати ще раз";if($("#vibrationToggle").checked&&navigator.vibrate)navigator.vibrate([80,60,80]);toast("Відпочинок завершено — вперед до наступного підходу!")}
}
$("#startRest").addEventListener("click",startTimer);
$("#skipRest").addEventListener("click",()=>{stopTimer();resetClock();toast("Відпочинок пропущено")});
$("#completeSet").addEventListener("click",()=>{
 const e=plan.exercises[currentExercise];if(!e||doneCount(currentExercise)>=e.sets)return;
 completed[currentExercise]=doneCount(currentExercise)+1;
 if(completed[currentExercise]>=e.sets&&currentExercise<plan.exercises.length-1)currentExercise++;
 save();renderWorkout();startTimer();
});
$("#shareBtn").addEventListener("click",async()=>{
 const payload=btoa(unescape(encodeURIComponent(JSON.stringify({name:plan.name,exercises:plan.exercises}))));
 const url=new URL(location.href);url.searchParams.set("plan",payload);
 try{if(navigator.share)await navigator.share({title:"Мій план тренування",text:"Ось план тренування в Gym Timer:",url:url.toString()});else{await navigator.clipboard.writeText(url.toString());toast("Посилання на план скопійовано")}}catch(e){if(e.name!=="AbortError")toast("Не вдалося поділитися посиланням")}
});
$("#vibrationToggle").checked=load("gymVibration",false);
$("#vibrationToggle").addEventListener("change",e=>localStorage.setItem("gymVibration",JSON.stringify(e.target.checked)));
function importSharedPlan(){const p=new URLSearchParams(location.search).get("plan");if(!p)return;try{const x=JSON.parse(decodeURIComponent(escape(atob(p))));if(Array.isArray(x.exercises)&&x.exercises.length){plan={name:String(x.name||"Спільне тренування"),exercises:x.exercises.map(e=>({name:String(e.name||"Вправа"),sets:Math.max(1,Math.min(20,Number(e.sets)||3))}))};completed={};save();history.replaceState({}, "", location.pathname);toast("План тренування імпортовано")}}catch(e){toast("Не вдалося відкрити спільний план")}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&timerEnd)tick()});
window.addEventListener("pageshow",()=>{if(timerEnd)tick()});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));
importSharedPlan();renderWorkout();resetClock();
