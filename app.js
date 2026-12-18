const $=s=>document.querySelector(s);
const uid=()=>Math.random().toString(36).slice(2,10);
const starter=()=>({id:uid(),name:"День A — повне тіло",exercises:[
 {id:uid(),name:"Жим ногами",sets:4,reps:12,weight:80,rest:60},
 {id:uid(),name:"Тяга верхнього блока",sets:3,reps:12,weight:40,rest:60},
 {id:uid(),name:"Жим від грудей",sets:3,reps:10,weight:30,rest:45}
]});
function load(k,f){try{return JSON.parse(localStorage.getItem(k))??f}catch{return f}}
let workouts=load("gymWorkouts",null);if(!Array.isArray(workouts)||!workouts.length)workouts=[starter()];
let activeId=load("gymActiveId",workouts[0].id);if(!workouts.some(w=>w.id===activeId))activeId=workouts[0].id;
let progress=load("gymProgress",{}), history=load("gymHistory",{}), currentExercise=0;
let restSeconds=60,timerEnd=0,timerTotal=60,ticker=null,wakeLock=null,editingId=null,draft=null;
let workout=()=>workouts.find(w=>w.id===activeId)||workouts[0];
function save(){localStorage.setItem("gymWorkouts",JSON.stringify(workouts));localStorage.setItem("gymActiveId",JSON.stringify(activeId));localStorage.setItem("gymProgress",JSON.stringify(progress));localStorage.setItem("gymHistory",JSON.stringify(history))}
function state(){return progress[activeId]||(progress[activeId]={done:{},started:false})}
function done(i){return Number(state().done[i]||0)}
function total(){return workout().exercises.reduce((s,e)=>s+Number(e.sets||0),0)}
function completed(){return workout().exercises.reduce((s,e,i)=>s+Math.min(done(i),Number(e.sets)||0),0)}
function allDone(){return total()>0&&completed()>=total()}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(m){let t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function setTab(t){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===t));$("#timerView").classList.toggle("hidden",t!=="timer");$("#planView").classList.toggle("hidden",t!=="plan");if(t==="plan")renderCards()}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
function renderTimer(){
 let w=workout(),e=w.exercises[currentExercise];$("#activeWorkoutName").textContent=w.name;
 $("#setProgress").textContent=`${completed()} / ${total()}`;
 $("#setsList").innerHTML=w.exercises.length?w.exercises.map((x,i)=>{let n=Number(x.sets)||0,d=Math.min(done(i),n);return `<button class="exercise-progress ${i===currentExercise?"current":""} ${d===n?"complete":""}" data-go="${i}"><span class="exercise-info"><strong>${esc(x.name)}</strong><small>${x.weight?`${x.weight} кг · `:""}${x.reps?`${x.reps} повторень · `:""}${n} підходи</small></span><span class="exercise-meter">${Array.from({length:n},(_,j)=>`<i class="${j<d?"filled":""}"></i>`).join("")}</span><span class="exercise-fraction">${d}/${n}</span></button>`}).join(""):'<p class="empty">У цій програмі ще немає вправ. Додай їх у редакторі.</p>';
 $("#setsList").querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>{currentExercise=+b.dataset.go;resetClock(workout().exercises[currentExercise]?.rest||60);renderTimer()}));
 $("#activeExercisePanel").innerHTML=e?`<div class="active-exercise-top"><div><p class="eyebrow">ЗАРАЗ ВИКОНУЄШ</p><h3>${esc(e.name)}</h3></div><span class="active-badge">${done(currentExercise)}/${e.sets}</span></div><div class="exercise-stats"><span><small>РОБОЧА ВАГА</small><strong>${e.weight||"—"} <em>кг</em></strong></span><span><small>ПОВТОРЕННЯ</small><strong>${e.reps||"—"} <em>разів</em></strong></span><span><small>ВІДПОЧИНОК</small><strong>${e.rest||60} <em>сек</em></strong></span></div>${history[e.id]?.weight?`<div class="last-result">Минулого разу: ${history[e.id].weight} кг · ${history[e.id].reps||e.reps} повторень</div>`:""}`:'<p class="empty">Створи програму та додай вправи.</p>';
 $("#completeSet").disabled=!e||allDone()||done(currentExercise)>=Number(e.sets);
 $("#completeSet").textContent=allDone()?"✓ Тренування завершено":"✓ Підхід виконано";
}
function renderCards(){
 $("#workoutCards").innerHTML=workouts.map(w=>`<div class="program-card ${w.id===activeId?"selected":""}"><button class="program-main" data-select="${w.id}"><span class="program-icon">↗</span><span class="program-info"><strong>${esc(w.name)}</strong><small>${w.exercises.length} вправ · ${w.exercises.reduce((s,e)=>s+(+e.sets||0),0)} підходів</small></span><span class="program-arrow">›</span></button><button class="program-edit" data-edit="${w.id}">Налаштувати</button></div>`).join("");
 $("#workoutCards").querySelectorAll("[data-select]").forEach(b=>b.addEventListener("click",()=>{activeId=b.dataset.select;currentExercise=0;save();renderTimer();renderCards();setTab("timer");resetClock(workout().exercises[0]?.rest||60)}));
 $("#workoutCards").querySelectorAll("[data-edit]").forEach(b=>b.addEventListener("click",()=>openEditor(b.dataset.edit)));
}
function openEditor(id=null){
 editingId=id;let src=id?workouts.find(w=>w.id===id):{name:"Нова програма",exercises:[]};
 draft=JSON.parse(JSON.stringify(src));$("#editorTitle").textContent=id?"Редагувати програму":"Нова програма";
 $("#deleteWorkout").classList.toggle("hidden",!id);$("#editorPanel").classList.remove("hidden");renderEditor();$("#editorPanel").scrollIntoView({behavior:"smooth",block:"start"});
}
function renderEditor(){
 $("#workoutName").value=draft.name||"";
 $("#exerciseEditor").innerHTML=draft.exercises.map((e,i)=>`<div class="exercise-edit-card">
 <div class="exercise-edit-head"><span>ВПРАВА ${String(i+1).padStart(2,"0")}</span><button class="remove-exercise" data-remove="${i}">×</button></div>
 <input class="exercise-name" data-field="name" data-i="${i}" maxlength="50" value="${esc(e.name)}" placeholder="Назва вправи">
 <div class="field-grid">
 <label>Підходи<input type="number" min="1" max="20" data-field="sets" data-i="${i}" value="${e.sets}"></label>
 <label>Повторення<input type="number" min="1" max="100" data-field="reps" data-i="${i}" value="${e.reps||""}" placeholder="10"></label>
 <label>Вага, кг<input type="number" min="0" max="999" step="0.5" data-field="weight" data-i="${i}" value="${e.weight||""}" placeholder="0"></label>
 <label>Відпочинок, с<input type="number" min="0" max="600" step="5" data-field="rest" data-i="${i}" value="${e.rest||60}"></label>
 </div></div>`).join("");
 $("#exerciseEditor").querySelectorAll("[data-field]").forEach(el=>el.addEventListener("change",()=>{let e=draft.exercises[+el.dataset.i],f=el.dataset.field,v=el.value;e[f]=f==="name"?v:f==="weight"?(v===""?0:+v):+v;if(f==="sets")e[f]=Math.max(1,Math.min(20,e[f]||1));if(f==="rest")e[f]=Math.max(0,Math.min(600,e[f]||0))}));
 $("#exerciseEditor").querySelectorAll("[data-remove]").forEach(b=>b.addEventListener("click",()=>{draft.exercises.splice(+b.dataset.remove,1);renderEditor()}));
}
$("#newWorkout").addEventListener("click",()=>openEditor());
$("#closeEditor").addEventListener("click",()=>$("#editorPanel").classList.add("hidden"));
$("#addExercise").addEventListener("click",()=>{draft.exercises.push({id:uid(),name:"",sets:3,reps:10,weight:0,rest:60});renderEditor();$("#exerciseEditor").lastElementChild?.querySelector(".exercise-name")?.focus()});
$("#saveWorkout").addEventListener("click",()=>{
 draft.name=$("#workoutName").value.trim()||"Моє тренування";
 draft.exercises.forEach(e=>{e.name=e.name.trim()||"Нова вправа";e.sets=Math.max(1,+e.sets||1);e.reps=Math.max(1,+e.reps||1);e.rest=Math.max(0,+e.rest||0);e.weight=Math.max(0,+e.weight||0);e.id=e.id||uid()});
 if(editingId){let i=workouts.findIndex(w=>w.id===editingId);workouts[i]=draft}else{workouts.push({...draft,id:uid()});activeId=workouts.at(-1).id;currentExercise=0}
 save();$("#editorPanel").classList.add("hidden");renderCards();renderTimer();toast("Програму збережено");
});
$("#deleteWorkout").addEventListener("click",()=>{if(workouts.length===1){toast("Потрібна хоча б одна програма");return}if(!confirm("Видалити цю програму?"))return;workouts=workouts.filter(w=>w.id!==editingId);delete progress[editingId];if(activeId===editingId)activeId=workouts[0].id;save();$("#editorPanel").classList.add("hidden");renderCards();renderTimer()});
$("#changeWorkout").addEventListener("click",()=>{setTab("plan");renderCards()});
function resetClock(seconds=60){stopTimer();restSeconds=seconds;timerTotal=seconds;$("#clock").textContent=format(seconds);$("#progressBar").style.width="0%";$("#timerStatus").textContent="ГОТОВИЙ";$("#timerLabel").textContent="ВІДПОЧИНОК";$("#startRest").disabled=false;$("#startRest").textContent=`Почати відпочинок · ${seconds} с`;document.querySelectorAll(".preset").forEach(b=>b.classList.toggle("selected",+b.dataset.seconds===seconds))}
function format(s){return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}
function stopTimer(){if(ticker)clearInterval(ticker);ticker=null;timerEnd=0;if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}}
async function startTimer(){stopTimer();timerTotal=restSeconds;timerEnd=Date.now()+restSeconds*1000;$("#timerStatus").textContent="ВІДПОЧИВАЄШ";$("#timerLabel").textContent="ЧАС ДО НАСТУПНОГО ПІДХОДУ";$("#startRest").disabled=true;try{if("wakeLock"in navigator)wakeLock=await navigator.wakeLock.request("screen")}catch(e){}ticker=setInterval(tick,200);tick()}
function tick(){let left=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));$("#clock").textContent=format(left);$("#progressBar").style.width=`${Math.min(100,100*(1-left/timerTotal))}%`;if(left<=0){stopTimer();$("#clock").textContent="00:00";$("#timerStatus").textContent="ЧАС!";$("#timerLabel").textContent="ВІДПОЧИНОК ЗАВЕРШЕНО";$("#startRest").disabled=false;$("#startRest").textContent="Почати ще раз";if($("#vibrationToggle").checked&&navigator.vibrate)navigator.vibrate([80,60,80]);toast("Відпочинок завершено")}}
$("#startRest").addEventListener("click",startTimer);$("#skipRest").addEventListener("click",()=>{resetClock(restSeconds);toast("Відпочинок пропущено")});
document.querySelectorAll(".preset").forEach(b=>b.addEventListener("click",()=>resetClock(+b.dataset.seconds)));
$("#completeSet").addEventListener("click",()=>{let e=workout().exercises[currentExercise];if(!e||done(currentExercise)>=e.sets)return;state().done[currentExercise]=done(currentExercise)+1;state().started=true;history[e.id]={weight:e.weight,reps:e.reps,date:new Date().toISOString()};let nextRest=Number(e.rest)||0;if(done(currentExercise)>=e.sets&&currentExercise<workout().exercises.length-1)currentExercise++;save();renderTimer();resetClock(nextRest||60);if(nextRest>0)startTimer()});
$("#shareBtn").addEventListener("click",async()=>{let payload=btoa(unescape(encodeURIComponent(JSON.stringify(workout())))),u=new URL(location.href);u.searchParams.set("program",payload);try{if(navigator.share)await navigator.share({title:workout().name,text:"Програма тренування в Gym Timer",url:u.href});else{await navigator.clipboard.writeText(u.href);toast("Посилання скопійовано")}}catch(e){if(e.name!=="AbortError")toast("Не вдалося поділитися") }});
$("#vibrationToggle").checked=load("gymVibration",false);$("#vibrationToggle").addEventListener("change",e=>localStorage.setItem("gymVibration",JSON.stringify(e.target.checked)));
function importProgram(){let p=new URLSearchParams(location.search).get("program");if(!p)return;try{let w=JSON.parse(decodeURIComponent(escape(atob(p))));if(w&&Array.isArray(w.exercises)){w.id=uid();w.exercises=w.exercises.map(e=>({...e,id:uid()}));workouts.push(w);activeId=w.id;progress[activeId]={done:{}};save();history.replaceState({},"",location.pathname);toast("Програму додано до твоїх тренувань")}}catch(e){toast("Не вдалося імпортувати програму")}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&timerEnd)tick()});window.addEventListener("pageshow",()=>{if(timerEnd)tick()});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));
importProgram();renderTimer();renderCards();resetClock(workout().exercises[0]?.rest||60);
