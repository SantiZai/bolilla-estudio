import { drawTopic, example, parseTemario } from '../lib/temario.js';

const input = document.querySelector('#pdf-input');
const picker = document.querySelector('#pdf-picker');
const pickerLabel = document.querySelector('#picker-label');
const pickerHint = document.querySelector('#picker-hint');
const fileStatus = document.querySelector('#file-status');
const fileName = document.querySelector('#file-name');
const fileCount = document.querySelector('#file-count');
const fileError = document.querySelector('#file-error');
const exampleButton = document.querySelector('#load-example');
const drawButton = document.querySelector('#draw-button');
const drawPanel = document.querySelector('#draw-panel');
const drawLabel = document.querySelector('#draw-label');
const placeholder = document.querySelector('#draw-placeholder');
const drawTitle = document.querySelector('#draw-title');
const drawHint = document.querySelector('#draw-hint');
const drawSymbol = document.querySelector('#draw-symbol');
const resultContent = document.querySelector('#result-content');
const resultBolilla = document.querySelector('#result-bolilla');
const resultTopic = document.querySelector('#result-topic');
const resultStatus = document.querySelector('#result-status');
const completeButton = document.querySelector('#complete-button');
const progressEmpty = document.querySelector('#progress-empty');
const progressSummary = document.querySelector('#progress-summary');
const progressTopics = document.querySelector('#progress-topics');
const progressBolillas = document.querySelector('#progress-bolillas');
const progressMeter = document.querySelector('#progress-meter');
const progressList = document.querySelector('#progress-list');
const helpDialog = document.querySelector('#help-dialog');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const narrowScreen = window.matchMedia('(max-width: 690px)');

let bolillas = [];
let pendingBolillas = [];
let completedTopics = new Set();
let storageKey;
let currentDraw;
let loading = false;
let drawing = false;

function topicKey(id, topic) {
  return JSON.stringify([id, topic]);
}

function readCompletedTopics() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return new Set(Array.isArray(saved) ? saved : []);
  } catch {
    return new Set();
  }
}

function saveCompletedTopics() {
  try {
    localStorage.setItem(storageKey, JSON.stringify([...completedTopics]));
  } catch {
    // The in-memory progress is still usable when browser storage is unavailable.
  }
}

function setTopicCompleted(key, completed) {
  if (completed) completedTopics.add(key);
  else completedTopics.delete(key);

  saveCompletedTopics();
  renderProgress();
  updateButtons();
}

function renderProgress() {
  const groups = document.createDocumentFragment();
  let total = 0;
  let doneTopics = 0;
  let doneBolillas = 0;
  pendingBolillas = [];

  for (const { id, topics } of bolillas) {
    const done = [];
    const pending = [];
    for (const topic of topics) {
      (completedTopics.has(topicKey(id, topic)) ? done : pending).push(topic);
    }

    total += topics.length;
    doneTopics += done.length;
    if (pending.length) pendingBolillas.push({ id, topics: pending });
    else doneBolillas += 1;

    const group = document.createElement('li');
    group.className = 'progress-group';
    const heading = document.createElement('div');
    heading.className = 'progress-group__heading';
    const title = document.createElement('h3');
    title.id = `progress-bolilla-${id}`;
    title.tabIndex = -1;
    title.textContent = `Bolilla ${id}`;
    const count = document.createElement('span');
    count.className = 'progress-group__count';
    count.textContent = pending.length ? `${done.length} de ${topics.length}` : 'Completada';
    heading.append(title, count);
    group.append(heading);

    if (!pending.length) group.classList.add('is-complete');

    if (done.length) {
      const list = document.createElement('ul');
      list.className = 'progress-group__topics';
      list.setAttribute('aria-label', 'Temas completados');
      for (const topic of done) {
        const item = document.createElement('li');
        const label = document.createElement('span');
        label.textContent = topic;
        const undo = document.createElement('button');
        undo.className = 'progress-topic__undo';
        undo.type = 'button';
        undo.textContent = 'Desmarcar';
        undo.setAttribute('aria-label', `Desmarcar: ${topic}`);
        undo.addEventListener('click', () => {
          const restoreFocus = document.activeElement === undo;
          setTopicCompleted(topicKey(id, topic), false);
          if (restoreFocus) document.getElementById(title.id)?.focus({ preventScroll: true });
        });
        item.append(label, undo);
        list.append(item);
      }
      group.append(list);
    }

    groups.append(group);
  }

  progressEmpty.hidden = true;
  progressSummary.hidden = false;
  progressList.hidden = false;
  progressTopics.textContent = `${doneTopics} de ${total} temas completados`;
  progressBolillas.textContent = `${doneBolillas} de ${bolillas.length} bolillas completadas`;
  progressMeter.max = total;
  progressMeter.value = doneTopics;
  progressList.replaceChildren(groups);
}

function updateButtons() {
  const finished = bolillas.length > 0 && !pendingBolillas.length;
  const marked = currentDraw && completedTopics.has(topicKey(currentDraw.id, currentDraw.topic));
  picker.disabled = loading || drawing;
  exampleButton.disabled = loading || drawing;
  drawButton.disabled = loading || !pendingBolillas.length;
  drawButton.setAttribute('aria-disabled', String(drawing || drawButton.disabled));
  completeButton.disabled = loading || drawing;
  completeButton.hidden = !currentDraw;
  completeButton.textContent = marked ? 'Desmarcar tema' : 'Marcar como completado';
  resultStatus.hidden = !marked;

  drawLabel.textContent = 'Sortear bolilla';
  if (finished) drawLabel.textContent = 'Temario completado';
  else if (currentDraw) drawLabel.textContent = 'Volver a sortear';

  drawTitle.textContent = finished ? 'Completaste el temario' : '¿Qué bolilla te toca?';
  drawSymbol.textContent = finished ? '✓' : '?';
  drawHint.textContent = 'Cargá un PDF para empezar a sortear.';
  if (finished) drawHint.textContent = 'Repasaste todos los temas de este temario.';
  else if (bolillas.length) drawHint.textContent = 'Sorteá una bolilla para descubrir qué tema repasar.';
}

function showError(message) {
  fileError.textContent = message;
  fileError.hidden = !message;
}

function setTemario(name, nextBolillas, source) {
  bolillas = nextBolillas;
  storageKey = `bolillero:progress:${source}`;
  currentDraw = undefined;
  completedTopics = readCompletedTopics();
  const total = bolillas.reduce((count, bolilla) => count + bolilla.topics.length, 0);
  fileName.textContent = name;
  fileCount.textContent = `${bolillas.length} ${bolillas.length === 1 ? 'bolilla' : 'bolillas'} · ${total} ${total === 1 ? 'tema' : 'temas'}`;
  fileStatus.hidden = false;
  pickerLabel.textContent = 'Cambiar PDF';
  placeholder.hidden = false;
  resultContent.hidden = true;
  renderProgress();
  progressList.scrollTop = 0;
  updateButtons();

  if (narrowScreen.matches && !helpDialog.open) {
    drawButton.scrollIntoView({ block: 'nearest', behavior: reducedMotion.matches ? 'instant' : 'smooth' });
  }
}

async function loadPdf(file) {
  if (!file || loading || drawing) return;

  showError('');
  if (!/\.pdf$/iu.test(file.name) && file.type !== 'application/pdf') {
    showError('Elegí un archivo PDF.');
    return;
  }

  loading = true;
  pickerHint.textContent = 'Leyendo el archivo…';
  picker.setAttribute('aria-busy', 'true');
  updateButtons();

  try {
    const { readPdf } = await import('../lib/read-pdf.js');
    const text = await readPdf(file);
    const parsed = parseTemario(text);

    if (!text.trim()) {
      showError('Este PDF parece escaneado. Probá con uno que tenga texto seleccionable.');
    } else if (!parsed.length) {
      showError('No encontramos bolillas con temas. Usá encabezados como “Bolilla 1” o “Unidad 1” y poné un tema por línea.');
    } else {
      setTemario(file.name, parsed, JSON.stringify([file.name, file.size, file.lastModified]));
    }
  } catch (error) {
    showError(error?.name === 'PasswordException'
      ? 'El PDF tiene contraseña. Probá con una copia sin protección.'
      : 'No pudimos leer el PDF. Probá con otra copia del archivo.');
  } finally {
    loading = false;
    pickerHint.textContent = 'o arrastralo acá';
    picker.removeAttribute('aria-busy');
    updateButtons();
  }
}

picker.addEventListener('click', () => input.click());
input.addEventListener('change', () => {
  const [file] = input.files;
  input.value = '';
  void loadPdf(file);
});

picker.addEventListener('dragover', (event) => {
  if (!event.dataTransfer.types.includes('Files')) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = loading || drawing ? 'none' : 'copy';
  if (!loading && !drawing) picker.classList.add('is-dragging');
});

picker.addEventListener('dragleave', (event) => {
  if (!picker.contains(event.relatedTarget)) picker.classList.remove('is-dragging');
});

picker.addEventListener('drop', (event) => {
  event.preventDefault();
  picker.classList.remove('is-dragging');
  void loadPdf(event.dataTransfer.files[0]);
});

exampleButton.addEventListener('click', () => {
  if (loading || drawing) return;
  showError('');
  setTemario('Ejemplo de Historia', example, 'example');
});

drawButton.addEventListener('click', async () => {
  if (loading || drawing || !pendingBolillas.length) return;

  drawing = true;
  updateButtons();
  const { id, topic } = drawTopic(pendingBolillas);

  if (!reducedMotion.matches) {
    const firstDraw = resultContent.hidden;
    const animated = firstDraw ? drawPanel.querySelector('.cards') : resultContent;
    const keyframes = firstDraw
      ? [
          { transform: 'translateY(0) rotate(0deg)' },
          { transform: 'translateY(-10px) rotate(-9deg)' },
          { transform: 'translateY(-4px) rotate(8deg)' },
          { transform: 'translateY(0) rotate(0deg)' },
        ]
      : [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-8px)' },
        ];
    await animated.animate(keyframes, { duration: firstDraw ? 380 : 145, easing: 'ease-in-out' }).finished;
  }

  currentDraw = { id, topic };
  resultBolilla.textContent = `Bolilla ${id}`;
  resultTopic.textContent = topic;
  resultTopic.classList.toggle('result-topic--long', topic.length > 92);
  placeholder.hidden = true;
  resultContent.hidden = false;
  drawing = false;
  updateButtons();

  if (!reducedMotion.matches) {
    resultContent.animate(
      [
        { opacity: 0, transform: 'translateY(10px) scale(.97)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ],
      { duration: 340, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
  }
});

completeButton.addEventListener('click', () => {
  if (loading || drawing || !currentDraw) return;

  const key = topicKey(currentDraw.id, currentDraw.topic);
  setTopicCompleted(key, !completedTopics.has(key));
});

document.querySelector('#open-help').addEventListener('click', () => helpDialog.showModal());
helpDialog.addEventListener('click', (event) => {
  if (event.target === helpDialog) helpDialog.close();
});
