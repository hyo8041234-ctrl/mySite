const storageKey = 'ilhaeyaji.study.v1';
const goalForm = document.querySelector('#goal-form');
const recordForm = document.querySelector('#record-form');
const goalFields = goalForm.elements;
const fields = recordForm.elements;
const status = document.querySelector('#status');
const cancel = document.querySelector('#cancel-edit');
const submit = document.querySelector('#record-submit');

let state = { goal: null, records: [] };
let editing = null;

try {
  const saved = localStorage.getItem(storageKey);
  if (saved) state = JSON.parse(saved);
} catch {
  status.textContent = '저장된 학습 데이터를 읽을 수 없습니다.';
}

function localDate(date = new Date()) {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()]
    .map(part => String(part).padStart(2, '0')).join('-');
}

function deadline(start) {
  const date = new Date(start + 'T12:00:00');
  date.setDate(date.getDate() + 27);
  return localDate(date);
}

function save(next, message) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(next));
  } catch {
    status.textContent = '저장하지 못했습니다. 브라우저의 저장소 설정을 확인해 주세요.';
    return false;
  }

  state = next;
  render();
  status.textContent = message;
  return true;
}

function recordLabel(record) {
  return record.exam + ' · ' + record.round + '회차';
}

function button(label, action) {
  const control = document.createElement('button');
  control.type = 'button';
  control.className = 'secondary';
  control.textContent = label;
  control.addEventListener('click', action);
  return control;
}

function render() {
  const today = localDate();
  const goal = state.goal;
  const end = goal ? deadline(goal.start) : null;
  const completed = new Set(state.records
    .filter(record => !goal || (record.studied >= goal.start && record.studied <= end))
    .map(record => JSON.stringify([record.exam.replace(/\s+/g, ' ').toLowerCase(), record.round])));
  document.querySelector('#progress').textContent = completed.size + ' / 3회';
  document.querySelector('#progress-bar').value = Math.min(completed.size, 3);
  document.querySelector('#goal-summary').textContent = goal
    ? goal.name + ' · ' + goal.start + ' ~ ' + end
    : '목표를 등록하면 4주간의 진도를 확인할 수 있습니다.';

  const reviews = document.querySelector('#reviews');
  const records = document.querySelector('#records');
  reviews.replaceChildren();
  records.replaceChildren();

  for (const record of [...state.records].sort((a, b) => b.studied.localeCompare(a.studied))) {
    const item = document.createElement('li');
    const details = document.createElement('div');
    const mistakes = record.mistakes.map(number => number + '번' +
      (record.reviewed.includes(number) ? ' (복습 완료)' : '')).join(', ');
    details.textContent = recordLabel(record) + ' · 학습 ' + record.studied +
      (mistakes ? ' · 오답 ' + mistakes + ' · 복습 예정 ' + record.review : ' · 오답 없음');
    item.append(details, button('수정', () => edit(record)));
    for (const number of record.reviewed) {
      item.append(button(number + '번 복습 완료 취소', () => setReviewed(record.id, number, false)));
    }
    records.append(item);
  }

  const dueRecords = state.records.filter(record => record.review && record.review <= today)
    .sort((a, b) => a.review.localeCompare(b.review));
  for (const record of dueRecords) {
    for (const number of record.mistakes.filter(number => !record.reviewed.includes(number))) {
      const item = document.createElement('li');
      const details = document.createElement('div');
      details.textContent = recordLabel(record) + ' · ' + number + '번 · 예정 ' + record.review;
      item.append(details, button(number + '번 복습 완료', () => setReviewed(record.id, number, true)));
      reviews.append(item);
    }
  }

  document.querySelector('#review-empty').hidden = reviews.childElementCount > 0;
  document.querySelector('#records-empty').hidden = records.childElementCount > 0;
}

function setReviewed(id, number, completed) {
  const records = state.records.map(record => {
    if (record.id !== id) return record;
    const reviewed = completed
      ? [...new Set([...record.reviewed, number])]
      : record.reviewed.filter(value => value !== number);
    return { ...record, reviewed };
  });
  const saved = save({ ...state, records }, completed ? '복습을 완료했습니다.' : '복습 완료를 취소했습니다.');
  if (saved) status.focus();
}

function edit(record) {
  editing = record.id;
  fields.studied.value = record.studied;
  fields.exam.value = record.exam;
  fields.round.value = record.round;
  fields.mistakes.value = record.mistakes.join(', ');
  fields.review.value = record.review;
  clearRecordErrors();
  submit.textContent = '기록 수정 저장';
  cancel.hidden = false;
  fields.studied.focus();
}

function clearRecordErrors() {
  for (const name of ['exam', 'mistakes', 'review']) fields[name].setCustomValidity('');
}

function resetRecord() {
  editing = null;
  recordForm.reset();
  clearRecordErrors();
  fields.studied.value = localDate();
  submit.textContent = '기록 추가';
  cancel.hidden = true;
}

goalFields.name.addEventListener('input', () => goalFields.name.setCustomValidity(''));
goalForm.addEventListener('submit', event => {
  event.preventDefault();
  const name = goalFields.name.value.trim();
  if (!name) {
    goalFields.name.setCustomValidity('자격증 또는 목표 이름을 입력해 주세요.');
    goalFields.name.reportValidity();
    return;
  }
  save({ ...state, goal: { name, start: goalFields.start.value } }, '학습 목표를 저장했습니다.');
});

recordForm.addEventListener('input', clearRecordErrors);
recordForm.addEventListener('submit', event => {
  event.preventDefault();
  const exam = fields.exam.value.trim();
  const parts = fields.mistakes.value.split(/[,\s]+/).filter(Boolean);
  if (!exam) {
    fields.exam.setCustomValidity('기출 이름을 입력해 주세요.');
  }
  if (parts.some(part => !/^\d{1,6}$/.test(part) || Number(part) === 0)) {
    fields.mistakes.setCustomValidity('문제 번호를 양의 정수로 입력해 주세요.');
  }
  if (parts.length && !fields.review.value) {
    fields.review.setCustomValidity('틀린 문제의 복습 예정일을 입력해 주세요.');
  }
  if (!recordForm.reportValidity()) return;

  const previous = state.records.find(record => record.id === editing);
  const mistakes = [...new Set(parts.map(Number))].sort((a, b) => a - b);
  const round = Number(fields.round.value);
  const sameExam = previous && previous.exam === exam && previous.round === round;
  const record = {
    id: previous?.id ?? crypto.randomUUID(),
    studied: fields.studied.value,
    exam,
    round,
    mistakes,
    review: mistakes.length ? fields.review.value : '',
    reviewed: sameExam ? previous.reviewed.filter(number => mistakes.includes(number)) : []
  };
  const records = previous
    ? state.records.map(entry => entry.id === record.id ? record : entry)
    : [...state.records, record];
  if (save({ ...state, records }, '학습 기록을 저장했습니다.')) resetRecord();
});

cancel.addEventListener('click', () => {
  resetRecord();
  fields.studied.focus();
});

status.tabIndex = -1;
goalFields.name.value = state.goal?.name ?? '';
goalFields.start.value = state.goal?.start ?? localDate();
resetRecord();
render();
window.addEventListener('focus', render);
