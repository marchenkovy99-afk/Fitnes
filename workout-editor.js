import {NEW_LIBRARY_EXERCISES} from './data.js?v=7';

export function workoutDraft(state,id=''){
  const p=id?state.plans[id]:null;
  return {id,name:p?.name||'',focus:p?.focus||'',items:structuredClone(p?.items||[])};
}
export function readWorkoutForm(form,draft){
  if(!form)return;
  draft.name=form.elements.name.value;draft.focus=form.elements.focus.value;
  for(const input of form.querySelectorAll('[data-item-field]')){
    const item=draft.items.find(i=>i.exerciseId===input.dataset.id);
    if(item)item[input.dataset.itemField]=input.type==='checkbox'?input.checked:input.value;
  }
}
export function findExercises(state, query){
  const term=query.trim().toLocaleLowerCase('ru').replaceAll('ё','е');
  return Object.values(state.exercises).filter(exercise=>
    `${exercise.name} ${exercise.body.join(' ')}`.toLocaleLowerCase('ru').replaceAll('ё','е').includes(term)
  );
}
export function workoutItemFromLibrary(state, exerciseId){
  const previous=Object.values(state.plans).flatMap(plan=>plan.items).find(item=>item.exerciseId===exerciseId);
  const suggested=NEW_LIBRARY_EXERCISES.find(exercise=>exercise.id===exerciseId);
  return {
    exerciseId,
    sets:previous?.sets||suggested?.sets||'3',
    reps:previous?.reps||suggested?.reps||'10–12',
    optional:Boolean(previous?.optional)
  };
}
export function exercisePickerRow(exercise, {esc,icon,cover}, {action, selected, plan} = {}){
  const toggle=typeof selected==='boolean';
  return `<button type="button" class="pick-exercise${selected?' picked':''}" data-action="${esc(action)}" data-id="${esc(exercise.id)}"${toggle?` aria-pressed="${selected}"`:''}${plan?` data-plan="${esc(plan)}" aria-label="Добавить: ${esc(exercise.name)}"`:''}>${cover(exercise)}<span><strong>${esc(exercise.name)}</strong><small>${esc(exercise.body.join(' · '))}</small></span><span class="pick-check">${icon(selected?'check':'plus')}</span></button>`;
}
export function workoutEditorView(state,draft,query,{esc,icon,cover,dose}){
  const selected=new Set(draft.items.map(i=>i.exerciseId));
  const found=findExercises(state,query);
  return `<main class="screen workout-editor"><header class="topbar"><a class="back" href="#/training" aria-label="Назад к тренировке">${icon('back')}</a><h2>${draft.id?'Состав тренировки':'Новая тренировка'}</h2><span class="spacer"></span></header><h1 tabindex="-1">${draft.id?'Ваша программа':'Соберите тренировку'}</h1><p class="page-intro">Название, упражнения и нагрузка. Всё в одной программе.</p><form id="workout-form"><div class="field"><label class="field-label" for="workout-name">Название</label><input id="workout-name" name="name" type="text" maxlength="80" required value="${esc(draft.name)}" placeholder="Например, Суббота · всё тело"></div><div class="field"><label class="field-label" for="workout-focus">Акцент <span class="optional-copy">необязательно</span></label><input id="workout-focus" name="focus" type="text" maxlength="120" value="${esc(draft.focus)}" placeholder="Например, спина и плечи"></div><section class="workout-selection"><div class="section-heading"><h2>В программе</h2><span>${draft.items.length} упражнений</span></div>${draft.items.map((item,n)=>{const e=state.exercises[item.exerciseId];return `<article class="selected-exercise"><div class="selected-top">${cover(e)}<div><span class="eyebrow">${String(n+1).padStart(2,'0')}</span><h3>${esc(e.name)}</h3></div><button type="button" class="icon-button plain" data-action="workout-toggle" data-id="${esc(e.id)}" aria-label="Убрать ${esc(e.name)} из программы">${icon('x')}</button></div><div class="prescription-fields"><label><span>Подходы</span><input type="number" min="1" max="99" inputmode="numeric" data-item-field="sets" data-id="${esc(e.id)}" value="${esc(item.sets)}" placeholder="3"></label><label><span>Повторения</span><input type="text" maxlength="40" data-item-field="reps" data-id="${esc(e.id)}" value="${esc(item.reps)}" placeholder="10–12"></label><div class="order-controls"><button type="button" class="icon-button plain" data-action="workout-move" data-id="${esc(e.id)}" data-step="-1" ${n===0?'disabled':''} aria-label="Поднять ${esc(e.name)}">${icon('up')}</button><button type="button" class="icon-button plain" data-action="workout-move" data-id="${esc(e.id)}" data-step="1" ${n===draft.items.length-1?'disabled':''} aria-label="Опустить ${esc(e.name)}">${icon('down')}</button></div></div><label class="checkbox-label"><input type="checkbox" data-item-field="optional" data-id="${esc(e.id)}" ${item.optional?'checked':''}>По самочувствию</label></article>`;}).join('')||'<p class="selection-empty">Выберите упражнения из библиотеки ниже. Можно также сохранить пустую программу и добавить новые упражнения позже.</p>'}</section><section class="workout-library"><div class="section-heading"><h2>Библиотека</h2><span>${Object.keys(state.exercises).length} упражнений</span></div><label class="search-wrap"><span class="sr-only">Найти упражнение</span>${icon('search')}<input id="workout-search" type="search" placeholder="Название или мышцы" value="${esc(query)}"></label>${found.map(e=>exercisePickerRow(e,{esc,icon,cover},{action:'workout-toggle',selected:selected.has(e.id)})).join('')||'<p class="selection-empty">Ничего не найдено. Попробуйте другое название.</p>'}</section><p id="workout-error" class="error" role="alert"></p></form></main><div class="bottom-actions"><button type="submit" form="workout-form" class="button primary wide">${draft.id?'Сохранить изменения':'Создать тренировку'}</button></div>`;
}
