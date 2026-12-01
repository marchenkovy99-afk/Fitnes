import {SEED,NEW_LIBRARY_EXERCISES} from './data.js?v=7';
export const STORAGE_KEY='fitness.v1';
function addLibraryExercises(exercises){
  const normalizeName=name=>name.toLocaleLowerCase('ru').replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ').trim();
  const names=new Set(Object.values(exercises).map(exercise=>normalizeName(exercise.name)));
  for(const {sets,reps,...exercise} of NEW_LIBRARY_EXERCISES){
    if(!Object.hasOwn(exercises,exercise.id)&&!names.has(normalizeName(exercise.name))){
      exercises[exercise.id]=structuredClone(exercise);
    }
  }
}
export function initialState(){
  const state={...structuredClone(SEED),weights:{},history:{},notes:{}};
  addLibraryExercises(state.exercises);
  return state;
}
export function localDate(date=new Date()){
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
}
export function getStatus(state,date,plan,id){return state.sessions[`${date}:${plan}`]?.[id] || 'pending';}
export function setStatus(state,date,plan,id,value){
  if(!['done','skipped'].includes(value)||!state.plans[plan]?.items.some(i=>i.exerciseId===id)) return;
  const key=`${date}:${plan}`; state.sessions[key] ||= {};
  state.sessions[key][id]=getStatus(state,date,plan,id)===value?'pending':value;
  const recorded=state.history?.[key]?.items.find(x=>x.exerciseId===id);
  if(recorded)recorded.status=state.sessions[key][id];
}
export function getWeight(state,date,plan,id){return state.weights?.[`${date}:${plan}`]?.[id]??'';}
export const NOTE_LIMIT=4000;
const validNote=value=>typeof value==='string'&&value.length<=NOTE_LIMIT;
export function getNote(state,date,plan,id=null){
  const key=`${date}:${plan}`,record=state.history?.[key];
  if(record){
    if(id===null)return record.note||'';
    const item=record.items.find(i=>i.exerciseId===id);if(item)return item.note||'';
  }
  return id===null?(state.notes?.[key]?.workout||''):(state.notes?.[key]?.exercises?.[id]||'');
}
export function setNote(state,date,plan,id,value){
  const key=`${date}:${plan}`,record=state.history?.[key];
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!validPlanId(plan)||(!Object.hasOwn(state.plans,plan)&&!record))throw new Error('Тренировка или дата не найдена.');
  if(!validNote(value))throw new Error(`Заметка: не более ${NOTE_LIMIT} символов.`);
  const item=id===null?null:record?.items.find(i=>i.exerciseId===id);
  if(id!==null&&(!validPlanId(id)||!(item||state.plans[plan]?.items.some(i=>i.exerciseId===id))))throw new Error('Упражнение не найдено в тренировке.');
  state.notes||={};state.notes[key]||={workout:'',exercises:{}};
  if(id===null){state.notes[key].workout=value;if(record)record.note=value;}
  else{if(value)state.notes[key].exercises[id]=value;else delete state.notes[key].exercises[id];if(item)item.note=value;}
}
export function setWeight(state,date,plan,id,value){
  if(!state.plans[plan]?.items.some(i=>i.exerciseId===id))throw new Error('Упражнение не найдено в тренировке.');
  const text=String(value).trim().replace(',','.');
  if(text!==''&&(!/^\d{1,4}(\.\d{0,2})?$/.test(text)||!Number.isFinite(Number(text))||Number(text)>9999.99))throw new Error('Вес: от 0 до 9999,99 кг, до двух знаков после запятой.');
  const key=`${date}:${plan}`;state.weights||={};state.weights[key]||={};
  if(text==='')delete state.weights[key][id];else state.weights[key][id]=Number(text);
  const recorded=state.history?.[key]?.items.find(x=>x.exerciseId===id);
  if(recorded)recorded.weight=text===''?null:Number(text);
}
export function completeWorkout(state,date,plan){
  if(!state.plans[plan]||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw new Error('Тренировка или дата не найдена.');
  if(!state.plans[plan].items.length)throw new Error('Сначала добавьте упражнения в тренировку.');
  const key=`${date}:${plan}`;state.history||={};
  if(state.history[key])return state.history[key];
  const p=state.plans[plan];
  state.history[key]={date,plan,name:p.name,focus:p.focus,note:getNote(state,date,plan),completedAt:new Date().toISOString(),items:p.items.map(item=>{
    const e=state.exercises[item.exerciseId],weight=getWeight(state,date,plan,e.id);
    return {...structuredClone(e),...structuredClone(item),status:getStatus(state,date,plan,e.id),weight:weight===''?null:weight,note:getNote(state,date,plan,e.id)};
  })};
  return state.history[key];
}
export function removeCompletion(state,date,plan){delete state.history?.[`${date}:${plan}`];}
export function validCover(value){
  if(!value)return true;
  if(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(value))return value.length<1500000;
  try{return ['http:','https:'].includes(new URL(value).protocol);}catch{return false;}
}
const validPlanId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/.test(id)&&!['constructor','prototype','__proto__'].includes(id);
const validItem=(item,exercises)=>item&&Object.hasOwn(exercises,item.exerciseId)&&typeof item.sets==='string'&&(!item.sets||(/^\d{1,2}$/.test(item.sets)&&Number(item.sets)>=1))&&typeof item.reps==='string'&&item.reps.length<=40;
export function saveWorkout(state,input){
  const name=String(input.name||'').trim(),focus=String(input.focus||'').trim();
  if(!name||name.length>80)throw new Error('Введите название тренировки до 80 символов.');
  if(focus.length>120)throw new Error('Сократите акцент тренировки до 120 символов.');
  if(!Array.isArray(input.items)||input.items.some(i=>!validItem(i,state.exercises))||new Set(input.items.map(i=>i.exerciseId)).size!==input.items.length)throw new Error('Проверьте упражнения, подходы и повторения.');
  if(input.id&&(!validPlanId(input.id)||!Object.hasOwn(state.plans,input.id)))throw new Error('Тренировка не найдена.');
  const id=input.id||`workout-${globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  state.plans[id]={name,focus,items:input.items.map(i=>({exerciseId:i.exerciseId,sets:i.sets,reps:i.reps,optional:Boolean(i.optional)}))};
  return id;
}
export function saveExercise(state,input,plan){
  const name=String(input.name||'').trim();
  if(!name||name.length>120)throw new Error('Введите название до 120 символов.');
  const cover=String(input.cover||'').trim();
  if(!validCover(cover))throw new Error('Укажите прямую http/https-ссылку на изображение или загрузите фото.');
  const body=[...new Set((input.body||[]).map(x=>String(x).trim()).filter(Boolean))];
  if(body.length>8||body.some(x=>x.length>40))throw new Error('До 8 областей тела, не более 40 символов в каждой.');
  const sets=String(input.sets||'').trim(), reps=String(input.reps||'').trim();
  if(sets && (!/^\d{1,2}$/.test(sets)||Number(sets)<1))throw new Error('Число подходов: от 1 до 99.');
  if(reps.length>40)throw new Error('Сократите повторения до 40 символов.');
  if(!state.plans[plan])throw new Error('Тренировка не найдена.');
  const id=input.id||`exercise-${globalThis.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const previous=state.exercises[id];
  state.exercises[id]={...previous,id,name,body,cover,description:String(input.description||'').slice(0,10000)};
  let item=state.plans[plan].items.find(x=>x.exerciseId===id);
  if(!item){item={exerciseId:id};state.plans[plan].items.push(item);}
  Object.assign(item,{sets,reps,optional:Boolean(input.optional)});
  return id;
}
export function restoreState(raw){
  try{
    const s=JSON.parse(raw);
    if(s?.version!==1||!s.exercises||Array.isArray(s.exercises)||!s.sessions||typeof s.sessions!=='object'||Array.isArray(s.sessions)||!s.plans||typeof s.plans!=='object'||Array.isArray(s.plans)||!Object.hasOwn(s.plans,'A')||!Object.hasOwn(s.plans,'B')||!Object.hasOwn(s.plans,s.selectedPlan))return null;
    for(const p of Object.keys(s.plans)){
      if(!validPlanId(p))return null;
      if(!Array.isArray(s.plans?.[p]?.items)||typeof s.plans[p].name!=='string'||typeof s.plans[p].focus!=='string')return null;
      for(const item of s.plans[p].items){
        if(!validItem(item,s.exercises))return null;
      }
      if(new Set(s.plans[p].items.map(i=>i.exerciseId)).size!==s.plans[p].items.length)return null;
    }
    for(const [key,e] of Object.entries(s.exercises)){
      if(!e||typeof e.id!=='string'||e.id!==key||typeof e.name!=='string'||typeof e.description!=='string'||!Array.isArray(e.body)||!e.body.every(x=>typeof x==='string')||typeof e.cover!=='string'||!validCover(e.cover))return null;
    }
    for(const session of Object.values(s.sessions)){
      if(!session||typeof session!=='object'||Array.isArray(session)||Object.values(session).some(value=>!['pending','done','skipped'].includes(value)))return null;
    }
    s.weights??={};s.history??={};s.notes??={};
    if(!s.notes||typeof s.notes!=='object'||Array.isArray(s.notes))return null;
    for(const [key,notes] of Object.entries(s.notes)){
      if(!/^\d{4}-\d{2}-\d{2}:/.test(key)||!validPlanId(key.slice(11))||!notes||!validNote(notes.workout)||!notes.exercises||typeof notes.exercises!=='object'||Array.isArray(notes.exercises))return null;
      if(Object.entries(notes.exercises).some(([id,note])=>!validPlanId(id)||!validNote(note)))return null;
    }
    if(!s.weights||typeof s.weights!=='object'||Array.isArray(s.weights)||!s.history||typeof s.history!=='object'||Array.isArray(s.history))return null;
    const goodWeight=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=9999.99;
    for(const [key,weights] of Object.entries(s.weights)){
      if(!/^\d{4}-\d{2}-\d{2}:/.test(key)||!validPlanId(key.slice(11))||!weights||typeof weights!=='object'||Array.isArray(weights)||Object.values(weights).some(v=>!goodWeight(v)))return null;
    }
    for(const [key,record] of Object.entries(s.history)){
      if(!record||key!==`${record.date}:${record.plan}`||!/^\d{4}-\d{2}-\d{2}:/.test(key)||!validPlanId(record.plan)||typeof record.name!=='string'||typeof record.focus!=='string'||typeof record.completedAt!=='string'||!Array.isArray(record.items))return null;
      if(record.note===undefined)record.note='';if(!validNote(record.note))return null;
      for(const item of record.items){
        if(item?.note===undefined&&item)item.note='';if(!validNote(item?.note))return null;
        if(!item||typeof item.exerciseId!=='string'||typeof item.name!=='string'||typeof item.description!=='string'||!Array.isArray(item.body)||!item.body.every(x=>typeof x==='string')||typeof item.sets!=='string'||typeof item.reps!=='string'||typeof item.cover!=='string'||!validCover(item.cover)||!['pending','done','skipped'].includes(item.status)||(item.weight!==null&&!goodWeight(item.weight)))return null;
      }
    }
    addLibraryExercises(s.exercises);
    return s;
  }catch{return null;}
}
export function persist(storage,state){try{storage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}catch{return false;}}
