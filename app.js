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
let progress=load("gymProgress",{}), history=load("gymHistory",{}), sessions=load("gymSessions",[]), activeSessionId=load("gymActiveSessionId",null), currentExercise=0;
let restSeconds=60,timerEnd=0,timerTotal=60,ticker=null,wakeLock=null,editingId=null,draft=null;
let workout=()=>workouts.find(w=>w.id===activeId)||workouts[0];
function save(){localStorage.setItem("gymWorkouts",JSON.stringify(workouts));localStorage.setItem("gymActiveId",JSON.stringify(activeId));localStorage.setItem("gymProgress",JSON.stringify(progress));localStorage.setItem("gymHistory",JSON.stringify(history));localStorage.setItem("gymSessions",JSON.stringify(sessions));localStorage.setItem("gymActiveSessionId",JSON.stringify(activeSessionId))}
function state(){return progress[activeId]||(progress[activeId]={done:{},started:false})}
function done(i){return Number(state().done[i]||0)}
function total(){return workout().exercises.reduce((s,e)=>s+Number(e.sets||0),0)}
function completed(){return workout().exercises.reduce((s,e,i)=>s+Math.min(done(i),Number(e.sets)||0),0)}
function allDone(){return total()>0&&completed()>=total()}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toast(m){let t=$("#toast");t.textContent=m;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2300)}
function setTab(t){document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("active",b.dataset.tab===t));$("#timerView").classList.toggle("hidden",t!=="timer");$("#planView").classList.toggle("hidden",t!=="plan");$("#historyView").classList.toggle("hidden",t!=="history");if(t==="plan")renderCards();if(t==="history")renderHistory()}
document.querySelectorAll(".tab").forEach(b=>b.addEventListener("click",()=>setTab(b.dataset.tab)));
function renderTimer(){
 let w=workout(),e=w.exercises[currentExercise];$("#activeWorkoutName").textContent=w.name;
 $("#setProgress").textContent=`${completed()} / ${total()}`;
 $("#setsList").innerHTML=w.exercises.length?w.exercises.map((x,i)=>{let n=Number(x.sets)||0,d=Math.min(done(i),n);return `<button class="exercise-progress ${i===currentExercise?"current":""} ${d===n?"complete":""}" data-go="${i}"><span class="exercise-info"><strong>${esc(x.name)}</strong><small>${history[x.id]?.weight!==undefined?`${history[x.id].weight} кг · ${history[x.id].reps} повторень · `:(x.weight?`${x.weight} кг · `:"")}${n} підходи</small></span><span class="exercise-meter">${Array.from({length:n},(_,j)=>`<i class="${j<d?"filled":""}"></i>`).join("")}</span><span class="exercise-fraction">${d}/${n}</span></button>`}).join(""):'<p class="empty">У цій програмі ще немає вправ. Додай їх у редакторі.</p>';
 $("#setsList").querySelectorAll("[data-go]").forEach(b=>b.addEventListener("click",()=>{currentExercise=+b.dataset.go;resetClock(workout().exercises[currentExercise]?.rest||60);renderTimer()}));
 const entry=state().entries?.[currentExercise]||{weight:e?.weight??0,reps:e?.reps??10};
 $("#activeExercisePanel").innerHTML=e?`<div class="active-exercise-top"><div><p class="eyebrow">ЗАРАЗ ВИКОНУЄШ</p><h3>${esc(e.name)}</h3></div><span class="active-badge">${done(currentExercise)}/${e.sets}</span></div><div class="exercise-stats"><span><small>ПЛАНОВА ВАГА</small><strong>${e.weight||"—"} <em>кг</em></strong></span><span><small>ПЛАНОВІ ПОВТОРЕННЯ</small><strong>${e.reps||"—"} <em>разів</em></strong></span><span><small>ВІДПОЧИНОК</small><strong>${e.rest||60} <em>сек</em></strong></span></div><div class="actual-set-fields"><label>Фактична вага, кг<input id="actualWeight" type="number" inputmode="decimal" min="0" step="0.5" value="${Number(entry.weight)||0}"></label><label>Фактичні повторення<input id="actualReps" type="number" inputmode="numeric" min="0" step="1" value="${Number(entry.reps)||0}"></label></div><p class="actual-hint">Вкажи результат саме цього підходу. Значення збережуться для наступного підходу.</p>${history[e.id]?.weight!==undefined?`<div class="last-result">Минулого разу: ${history[e.id].weight} кг · ${history[e.id].reps||e.reps} повторень</div>`:""}`:'<p class="empty">Створи програму та додай вправи.</p>';
 $("#actualWeight")?.addEventListener("change",e=>{state().entries??={};state().entries[currentExercise]??={};state().entries[currentExercise].weight=Math.max(0,Number(e.target.value)||0);save()});
 $("#actualReps")?.addEventListener("change",e=>{state().entries??={};state().entries[currentExercise]??={};state().entries[currentExercise].reps=Math.max(0,Number(e.target.value)||0);save()});
 $("#completeSet").disabled=!e||allDone()||done(currentExercise)>=Number(e.sets);
 $("#completeSet").textContent=allDone()?"✓ Тренування завершено":"✓ Підхід виконано";$("#startNewWorkout").classList.toggle("hidden",!allDone());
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

function dateLabel(value,withTime=false){
 const d=new Date(value);
 if(Number.isNaN(d.getTime()))return "Дата невідома";
 return new Intl.DateTimeFormat("uk-UA",withTime?{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"}:{day:"numeric",month:"long",year:"numeric"}).format(d);
}
function sessionSummary(s){
 const groups={};
 (s.sets||[]).forEach(x=>{let k=x.exerciseName;groups[k]??=[];groups[k].push(x)});
 return Object.entries(groups).map(([name,sets])=>({name,count:sets.length,weights:[...new Set(sets.map(x=>Number(x.weight)||0))]}));
}
function renderHistory(){
 const completedSessions=[...sessions].sort((a,b)=>new Date(b.startedAt)-new Date(a.startedAt));
 const now=new Date(),weekAgo=new Date(now);weekAgo.setDate(now.getDate()-6);
 const monthAgo=new Date(now);monthAgo.setDate(now.getDate()-29);
 const weekCount=completedSessions.filter(s=>new Date(s.startedAt)>=weekAgo).length;
 const monthCount=completedSessions.filter(s=>new Date(s.startedAt)>=monthAgo).length;
 $("#historyStats").innerHTML=`<div class="history-stat"><strong>${weekCount}</strong><small>ТРЕНУВАНЬ ЗА 7 ДНІВ</small></div><div class="history-stat"><strong>${monthCount}</strong><small>ТРЕНУВАНЬ ЗА 30 ДНІВ</small></div>`;
 const names=[...new Set([...sessions.flatMap(s=>(s.sets||[]).map(x=>x.exerciseName)),...workouts.flatMap(w=>w.exercises.map(e=>e.name))])].filter(Boolean).sort((a,b)=>a.localeCompare(b,"uk"));
 const select=$("#historyExercise");
 const previous=select.value;
 select.innerHTML=names.length?names.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join(""):'<option value="">Поки немає вправ</option>';
 if(names.includes(previous))select.value=previous;
 const range=$("#historyRange").dataset.range||"week";
 $("#historyRange").querySelectorAll("button").forEach(b=>b.classList.toggle("selected",b.dataset.range===range));
 const since=new Date(now);since.setDate(now.getDate()-(range==="week"?6:29));since.setHours(0,0,0,0);
 const exercise=select.value;
 const daily={};
 sessions.forEach(s=>(s.sets||[]).forEach(x=>{
   const d=new Date(x.date);if(x.exerciseName!==exercise||d<since||d>now)return;
   const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
   daily[key]=Math.max(daily[key]||0,Number(x.weight)||0);
 }));
 const points=Object.entries(daily).sort((a,b)=>a[0].localeCompare(b[0]));
 const max=Math.max(1,...points.map(p=>p[1]));
 $("#weightChart").innerHTML=points.length?points.map(([day,weight])=>{const d=new Date(day+"T12:00:00");return `<div class="chart-column"><strong>${weight} кг</strong><div class="chart-bar-wrap"><i style="height:${Math.max(5,weight/max*100)}%"></i></div><small>${new Intl.DateTimeFormat("uk-UA",{day:"numeric",month:"short"}).format(d)}</small></div>`}).join(""):`<p class="empty chart-empty">Ще немає записів для цієї вправи за обраний період.</p>`;
 $("#historySessions").innerHTML=completedSessions.length?completedSessions.slice(0,30).map(s=>{
   const rows=sessionSummary(s).map(g=>`<div class="history-exercise-row"><span>${esc(g.name)}</span><strong>${g.count} підх. · ${g.weights.map(w=>`${w} кг`).join(", ")}</strong></div>`).join("");
   return `<article class="history-session"><div class="history-session-head"><div><strong>${esc(s.workoutName||"Тренування")}</strong><small>${dateLabel(s.startedAt,true)}${s.completedAt?" · завершено": " · не завершено"}</small></div><span>${(s.sets||[]).length} підх.</span></div>${rows}</article>`;
 }).join(""):'<p class="empty">Після першого виконаного підходу тут з’явиться історія тренувань.</p>';
}
$("#historyExercise").addEventListener("change",renderHistory);
$("#historyRange").addEventListener("click",e=>{const b=e.target.closest("button[data-range]");if(!b)return;$("#historyRange").dataset.range=b.dataset.range;renderHistory()});
$("#startNewWorkout").addEventListener("click",()=>{
 if(!confirm("Почати нове тренування? Поточний прогрес підходів буде скинуто, історія залишиться."))return;
 progress[activeId]={done:{},started:false};activeSessionId=null;currentExercise=0;save();resetClock(workout().exercises[0]?.rest||60);renderTimer();toast("Нове тренування готове");
});

function resetClock(seconds=60){stopTimer();restSeconds=seconds;timerTotal=seconds;$("#clock").textContent=format(seconds);$("#progressBar").style.width="0%";$("#timerStatus").textContent="ГОТОВИЙ";$("#timerLabel").textContent="ВІДПОЧИНОК";$("#startRest").disabled=false;$("#startRest").textContent=`Почати відпочинок · ${seconds} с`;document.querySelectorAll(".preset").forEach(b=>b.classList.toggle("selected",+b.dataset.seconds===seconds))}
function format(s){return `${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`}
function stopTimer(){if(ticker)clearInterval(ticker);ticker=null;timerEnd=0;if(wakeLock){wakeLock.release().catch(()=>{});wakeLock=null}}
async function startTimer(){stopTimer();timerTotal=restSeconds;timerEnd=Date.now()+restSeconds*1000;$("#timerStatus").textContent="ВІДПОЧИВАЄШ";$("#timerLabel").textContent="ЧАС ДО НАСТУПНОГО ПІДХОДУ";$("#startRest").disabled=true;try{if("wakeLock"in navigator)wakeLock=await navigator.wakeLock.request("screen")}catch(e){}ticker=setInterval(tick,200);tick()}
function tick(){let left=Math.max(0,Math.ceil((timerEnd-Date.now())/1000));$("#clock").textContent=format(left);$("#progressBar").style.width=`${Math.min(100,100*(1-left/timerTotal))}%`;if(left<=0){stopTimer();$("#clock").textContent="00:00";$("#timerStatus").textContent="ЧАС!";$("#timerLabel").textContent="ВІДПОЧИНОК ЗАВЕРШЕНО";$("#startRest").disabled=false;$("#startRest").textContent="Почати ще раз";if($("#vibrationToggle").checked&&navigator.vibrate)navigator.vibrate([80,60,80]);toast("Відпочинок завершено")}}
$("#startRest").addEventListener("click",startTimer);$("#skipRest").addEventListener("click",()=>{resetClock(restSeconds);toast("Відпочинок пропущено")});
document.querySelectorAll(".preset").forEach(b=>b.addEventListener("click",()=>resetClock(+b.dataset.seconds)));
$("#completeSet").addEventListener("click",()=>{
 let e=workout().exercises[currentExercise];if(!e||done(currentExercise)>=e.sets)return;
 const now=new Date().toISOString();
 const actualWeight=Math.max(0,Number($("#actualWeight")?.value??e.weight)||0);
 const actualReps=Math.max(0,Number($("#actualReps")?.value??e.reps)||0);
 state().entries??={};state().entries[currentExercise]={weight:actualWeight,reps:actualReps};
 let session=sessions.find(s=>s.id===activeSessionId);
 if(!session||session.workoutId!==activeId||session.completedAt){
   session={id:uid(),workoutId:activeId,workoutName:workout().name,startedAt:now,completedAt:null,sets:[]};
   sessions.push(session);activeSessionId=session.id;
 }
 state().done[currentExercise]=done(currentExercise)+1;state().started=true;
 const setNumber=done(currentExercise);
 session.sets.push({exerciseId:e.id,exerciseName:e.name,weight:actualWeight,reps:actualReps,setNumber,date:now});
 history[e.id]={weight:actualWeight,reps:actualReps,date:now};
 let nextRest=Number(e.rest)||0;
 if(done(currentExercise)>=e.sets&&currentExercise<workout().exercises.length-1)currentExercise++;
 if(allDone())session.completedAt=now;
 save();renderTimer();resetClock(nextRest||60);if(nextRest>0&&!allDone())startTimer();
});
$("#shareBtn").addEventListener("click",async()=>{let payload=btoa(unescape(encodeURIComponent(JSON.stringify(workout())))),u=new URL(location.href);u.searchParams.set("program",payload);try{if(navigator.share)await navigator.share({title:workout().name,text:"Програма тренування в Gym Timer",url:u.href});else{await navigator.clipboard.writeText(u.href);toast("Посилання скопійовано")}}catch(e){if(e.name!=="AbortError")toast("Не вдалося поділитися") }});
$("#vibrationToggle").checked=load("gymVibration",false);$("#vibrationToggle").addEventListener("change",e=>localStorage.setItem("gymVibration",JSON.stringify(e.target.checked)));
function importProgram(){let p=new URLSearchParams(location.search).get("program");if(!p)return;try{let w=JSON.parse(decodeURIComponent(escape(atob(p))));if(w&&Array.isArray(w.exercises)){w.id=uid();w.exercises=w.exercises.map(e=>({...e,id:uid()}));workouts.push(w);activeId=w.id;progress[activeId]={done:{}};save();history.replaceState({},"",location.pathname);toast("Програму додано до твоїх тренувань")}}catch(e){toast("Не вдалося імпортувати програму")}}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&timerEnd)tick()});window.addEventListener("pageshow",()=>{if(timerEnd)tick()});
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js").catch(()=>{}));
importProgram();renderTimer();renderCards();renderHistory();resetClock(workout().exercises[0]?.rest||60);
