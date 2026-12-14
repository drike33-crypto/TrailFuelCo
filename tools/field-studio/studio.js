'use strict';

const storageKey = 'trailfuelco.field-studio.v1';
const select = (selector) => document.querySelector(selector);
const form = select('#video-form');
const editor = select('#editor');
const queue = select('#queue');
const fields = form.elements;
const stages = { idea: 'Idea', draft: 'Draft', review: 'Review', approved: 'Approved' };
const transitions = { idea: ['idea', 'draft'], draft: ['idea', 'draft', 'review'], review: ['draft', 'review'], approved: ['approved'] };
const safety = [
  'Verified factual advice against current, relevant official guidance.',
  'Checked local rules and conditions mentioned, including closures, weather, water, fire, or fishing restrictions.',
  'Reviewed the demonstrated technique, protective gear, and limits for beginners.',
  'Checked the narration, captions, and visuals for risky shortcuts or unsupported claims.',
  'Confirmed permission to use the footage, music, and other assets in this cut.',
];
const productionFields = ['idea', 'topic', 'character', 'footage', 'script', 'animation', 'captions', 'sound', 'prompt', 'cut'];
const topics = ['Camping', 'Fishing', 'Kayaking', 'Gear advice'];

function readState() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) ?? { weeks: {}, rendering: {} };
  } catch {
    return { weeks: {}, rendering: {} };
  }
}

function writeState(nextState, errorTarget = select('#notice')) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(nextState));
    return true;
  } catch {
    errorTarget.textContent = 'This browser could not save your changes. Check storage access and try again.';
    return false;
  }
}

function weekStart(now = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = (type) => Number(parts.find((entry) => entry.type === type).value);
  const date = new Date(Date.UTC(part('year'), part('month') - 1, part('day')));
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

function shiftDay(date, days) {
  const shifted = new Date(date + 'T00:00:00Z');
  shifted.setUTCDate(shifted.getUTCDate() + days);
  return shifted.toISOString().slice(0, 10);
}

function weekLabel(date) {
  const format = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  const last = shiftDay(date, 6);
  return format.format(new Date(date)) + ' - ' + format.format(new Date(last)) + ', ' + last.slice(0, 4);
}

function selectedWeek(state = readState()) {
  return state.weeks[week] ?? { goal: 2, videos: [] };
}

function updateWeek(change, errorTarget) {
  const state = readState();
  state.weeks[week] = { ...selectedWeek(state), ...change };
  return writeState(state, errorTarget);
}

function node(tag, content, className) {
  const element = document.createElement(tag);
  if (content) element.textContent = content;
  if (className) element.className = className;
  return element;
}

function button(label, action, className) {
  const element = node('button', label, className);
  element.type = 'button';
  element.addEventListener('click', action);
  return element;
}

function draw() {
  const { goal, videos } = selectedWeek();
  const approved = videos.filter((video) => video.status === 'approved').length;
  select('#summary').textContent = videos.length + ' planned � ' + approved + ' of ' + goal + ' approved';
  select('#week').textContent = weekLabel(week);
  select('#goal').value = String(goal);
  queue.replaceChildren();

  if (!videos.length) {
    const empty = node('div', '', 'empty');
    empty.append(node('h3', 'Plan your first video'), node('p', 'Add a video brief or start with two sample ideas. The weekly target can be set to two or three.'));
    empty.append(button('Load sample ideas', loadSamples, 'sample'));
    queue.append(empty);
    return;
  }

  for (const video of videos) {
    const row = node('article', '', 'card');
    const overview = node('div');
    overview.append(node('p', video.topic, 'eyebrow'), node('h3', video.idea));
    overview.append(node('p', video.character || 'Character to be chosen'));
    const actions = node('div', '', 'card-action');
    const open = button('Open brief', () => openEditor(video.id));
    open.setAttribute('aria-label', 'Open brief for ' + video.idea);
    actions.append(node('span', stages[video.status], 'tag ' + video.status), open);
    row.append(overview, actions);
    queue.append(row);
  }
}

function makeVideo(idea = '', topic = topics[0], character = '') {
  return { id: crypto.randomUUID(), idea, topic, character, status: 'idea', checks: [], approvedAt: null };
}

function loadSamples() {
  const current = selectedWeek();
  if (current.videos.length) return;
  const ideas = [
    ['What I would've missed walking into camp', 'Camping'],
    ['Three shots that tell a morning fishing story', 'Fishing'],
    ['What's in my kayak dry bag?', 'Kayaking'],
  ];
  const videos = ideas.slice(0, current.goal).map(([idea, topic]) => makeVideo(idea, topic, 'TrailFuel Sasquatch'));
  if (updateWeek({ videos })) draw();
}

function changeWeek(days) {
  week = shiftDay(week, days);
  draw();
}

function openEditor(id) {
  original = selectedWeek().videos.find((video) => video.id === id) ?? makeVideo();
  form.reset();
  for (const name of [...productionFields, 'status', 'revisions']) {
    fields[name].value = original[name] ?? '';
  }
  const allowed = transitions[original.status];
  for (const option of fields.status.options) option.disabled = !allowed.includes(option.value);
  fields.status.value = original.status;
  for (const checkbox of checkboxes) checkbox.checked = original.checks.includes(checkbox.value);
  fields.confirmed.checked = Boolean(original.approvedAt);
  const locked = original.status === 'approved';
  select('#brief').disabled = locked;
  select('#review').disabled = locked;
  select('#save').hidden = locked;
  select('#reopen').hidden = !locked;
  select('#editor-week').textContent = weekLabel(week);
  select('#editor-title').textContent = id ? 'Video brief' : 'New video';
  select('#error').textContent = '';
  select('#approval').textContent = locked
    ? 'Approved ' + new Date(original.approvedAt).toLocaleString('en-US', { timeZone: 'America/Los_Angeles', dateStyle: 'medium', timeStyle: 'short' }) + ' Pacific'
    : '';
  updateEditor();
  editor.showModal();
}

function updateEditor() {
  const words = fields.script.value.trim().split(/\s+/).filter(Boolean).length;
  select('#words').textContent = words + ' words � Read aloud and time the 45-60 second cut.';
  const reviewing = original.status === 'review' && fields.status.value === 'review';
  select('#approve').hidden = original.status === 'approved';
  select('#approve').disabled = !reviewing;
  select('#approve').title = reviewing ? '' : 'Save the video in Review to enable final approval';
}

function saveVideo(video, action) {
  const videos = selectedWeek().videos;
  const existing = videos.some((item) => item.id === video.id);
  const next = existing ? videos.map((item) => item.id === video.id ? video : item) : [...videos, video];
  if (!updateWeek({ videos: next }, select('#error'))) return;
  editor.close();
  draw();
  select('#notice').textContent = action;
}

function collectVideo() {
  const data = new FormData(form);
  const video = { ...original };
  for (const name of [...productionFields, 'status', 'revisions']) video[name] = String(data.get(name) ?? '').trim();
  video.checks = data.getAll('safety');
  return video;
}

function submitVideo(event) {
  event.preventDefault();
  if (original.status === 'approved') return;
  const video = collectVideo();
  const error = select('#error');
  const inStorage = selectedWeek().videos.find((item) => item.id === original.id);
  const concurrentEdit = inStorage && JSON.stringify(inStorage) !== JSON.stringify(original);
  if (concurrentEdit) {
    error.textContent = 'This brief changed in another tab. Close and reopen it before saving.';
    return;
  }
  if (!video.idea || !transitions[original.status].includes(video.status)) {
    error.textContent = 'Enter a video idea and choose the next workflow stage.';
    return;
  }
  const approving = event.submitter?.id === 'approve';
  if (!approving) {
    saveVideo(video, 'Video brief saved.');
    return;
  }
  if (original.status !== 'review' || video.status !== 'review' || !video.cut || !video.script) {
    error.textContent = 'Save the brief in Review and include the script and final cut location.';
    return;
  }
  if (video.checks.length !== safety.length || !fields.confirmed.checked) {
    error.textContent = 'Complete every checklist item and confirm your final sign-off.';
    return;
  }
  video.status = 'approved';
  video.approvedAt = new Date().toISOString();
  saveVideo(video, 'Final cut approved for manual publishing.');
}

function reopen() {
  const current = selectedWeek().videos.find((item) => item.id === original.id);
  if (!current || JSON.stringify(current) !== JSON.stringify(original)) {
    select('#error').textContent = 'This brief changed in another tab. Close and reopen it before saving.';
    return;
  }
  saveVideo({ ...current, status: 'review', checks: [], approvedAt: null }, 'Approval cleared and video reopened for review.');
}

function saveRendering() {
  const state = readState();
  state.rendering = { status: select('#render').value, notes: select('#render-note').value };
  const feedback = select('#render-feedback');
  if (writeState(state, feedback)) feedback.textContent = 'Saved';
}

let week = weekStart();
let original;
const checkboxes = safety.map((text, index) => {
  const label = node('label', '', 'check');
  const checkbox = node('input');
  checkbox.type = 'checkbox';
  checkbox.name = 'safety';
  checkbox.value = String(index);
  label.append(checkbox, document.createTextNode(text));
  select('#checks').append(label);
  return checkbox;
});

select('#render').value = readState().rendering.status ?? 'Unconfirmed';
select('#render-note').value = readState().rendering.notes ?? '';
select('#render').addEventListener('change', saveRendering);
select('#render-note').addEventListener('input', saveRendering);
select('#previous').addEventListener('click', () => changeWeek(-7));
select('#next').addEventListener('click', () => changeWeek(7));
select('#goal').addEventListener('change', (event) => {
  updateWeek({ goal: Number(event.target.value) });
  draw();
});
select('#add').addEventListener('click', () => openEditor());
select('#close').addEventListener('click', () => editor.close());
select('#reopen').addEventListener('click', reopen);
form.addEventListener('submit', submitVideo);
form.addEventListener('input', (event) => {
  if (productionFields.includes(event.target.name)) {
    fields.confirmed.checked = false;
    for (const checkbox of checkboxes) checkbox.checked = false;
  }
  updateEditor();
});
window.addEventListener('storage', (event) => {
  if (event.key === storageKey) {
    draw();
    select('#render').value = readState().rendering.status ?? 'Unconfirmed';
    select('#render-note').value = readState().rendering.notes ?? '';
  }
});
draw();

const briefFields = ['character', 'footage', 'script', 'animation', 'captions', 'sound', 'prompt'];

function importBriefs(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new Error('Add at least one brief to the JSON file.');
  }
  const ids = new Set();
  const drafts = raw.map((brief) => {
    const id = brief?.id;
    const idea = brief?.idea;
    if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id) ||
        ids.has(id) || typeof idea !== 'string' || !idea.trim() ||
        idea.trim().length > 150 || !topics.includes(brief.topic) ||
        !briefFields.every((name) => brief[name] === undefined || typeof brief[name] === 'string')) {
      throw new Error('Each brief needs a unique ID, a valid topic, a video idea of up to 150 characters, and text fields.');
    }
    ids.add(id);
    const draft = { id, idea: idea.trim(), topic: brief.topic, status: 'draft', checks: [], approvedAt: null };
    for (const name of briefFields) draft[name] = brief[name] ?? '';
    return draft;
  });
  const videos = new Map(selectedWeek().videos.map((video) => [video.id, video]));
  let skipped = 0;
  for (const draft of drafts) {
    const existing = videos.get(draft.id);
    if (existing?.status === 'review' || existing?.status === 'approved') {
      skipped += 1;
      continue;
    }
    const updated = { ...existing, ...draft };
    if (existing && productionFields.some((name) => name !== 'cut' && (existing[name] ?? '') !== (updated[name] ?? ''))) {
      updated.cut = '';
    }
    videos.set(draft.id, updated);
  }
  const feedback = select('#import-feedback');
  if (!updateWeek({ videos: [...videos.values()] }, feedback)) return;
  draw();
  const count = drafts.length - skipped;
  feedback.textContent = count + (count === 1 ? ' draft loaded.' : ' drafts loaded.') +
    (skipped ? ' Skipped ' + skipped + ' in Review or Approved.' : '');
}

async function loadRepoBriefs() {
  const feedback = select('#import-feedback');
  const selected = week;
  const control = select('#load-briefs');
  control.disabled = true;
  try {
    const response = await fetch('./briefs.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load briefs.json. Try Import brief file.');
    const briefs = await response.json();
    if (week !== selected) throw new Error('The week changed. Load briefs again for the selected week.');
    importBriefs(briefs);
  } catch (error) {
    feedback.textContent = error instanceof TypeError
      ? 'Serve Field Studio from the checkout to load repo briefs, or use Import brief file.'
      : error.message;
  } finally {
    control.disabled = false;
  }
}

select('#load-briefs').addEventListener('click', loadRepoBriefs);
select('#import-briefs').addEventListener('change', async (event) => {
  const input = event.currentTarget;
  const file = input.files[0];
  const selected = week;
  if (!file) return;
  try {
    const briefs = JSON.parse(await file.text());
    if (week !== selected) throw new Error('The week changed. Import the file again for the selected week.');
    importBriefs(briefs);
  } catch (error) {
    select('#import-feedback').textContent = error instanceof SyntaxError ? 'Use a valid Field Studio JSON file.' : error.message;
  } finally {
    input.value = '';
  }
});

