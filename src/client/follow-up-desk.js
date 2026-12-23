const minute = 60_000;
const limit = 1_000_000;
const activeStates = new Set(['open', 'pending', 'new', 'in_progress']);
const closedStates = new Set(['completed', 'complete', 'closed', 'resolved', 'won', 'lost', 'cancelled', 'canceled']);
const suppressedStates = new Set(['suppressed', 'do_not_contact', 'opted_out', 'unsubscribed']);
const noReply = new Set(['unreplied', 'not_replied', 'no', 'false']);
const hasReply = new Set(['replied', 'responded', 'yes', 'true']);

const get = (id) => document.getElementById(id);
const form = get('queue-form');
const input = get('csv-input');
const file = get('csv-file');
const windowInput = get('response-window');
const sampleButton = get('load-sample');
const uploadButton = get('upload-csv');
const buildButton = get('build-queue');
const exportButton = get('export-csv');
const downloadButton = get('download-tool');
const jobForm = get('add-job');
const jobInput = get('job-description');
const dispatch = get('dispatch-jobs');
const filters = [...document.querySelectorAll('[data-filter]')];
const toggleSample = get('toggle-sample');
const sampleJobs = [
  ['P-104', 'Active leak under kitchen sink', '8:12 AM · Missed call · Ballard', 'callback', 'Call back'],
  ['P-112', 'No hot water', '8:40 AM · Web request · West Seattle', 'callback', 'New request'],
  ['P-126', 'Tankless water heater quote', 'Yesterday · Estimate sent · Beacon Hill', 'estimate', 'Estimate follow-up'],
  ['P-120', 'Slow shower drain', '9:25 AM · Text message · Fremont', 'callback', 'Upcoming'],
];
let jobs = [];
let imported = [];
let shownFilter = 'all';
let showSamples = true;
let nextId = 1;
let importedText = '';
let sampleText = '';
let uploadVersion = 0;

function parseCsv(text) {
  if (text.length > limit) throw new Error('Use a CSV under 1 MB.');
  text = text.replace(/^\uFEFF/, '');
  const records = [];
  let row = [];
  let field = '';
  let state = 'plain';

  function endRow() {
    row.push(field);
    if (row.some((value) => value.trim())) records.push(row);
    if (records.length > 3001) throw new Error('Use at most 3,000 lead rows at a time.');
    row = [];
    field = '';
    state = 'plain';
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (state === 'quoted') {
      if (char !== '"') field += char;
      else if (text[i + 1] === '"') {
        field += '"';
        i += 1;
      } else state = 'after_quote';
    } else if (char === ',') {
      row.push(field);
      field = '';
      state = 'plain';
    } else if (char === '\r' || char === '\n') {
      endRow();
      if (char === '\r' && text[i + 1] === '\n') i += 1;
    } else if (state === 'after_quote') {
      throw new Error('Check the CSV for text after a closing quote.');
    } else if (char === '"') {
      if (field) throw new Error('Put quotes around an entire CSV field and double each quote inside it.');
      state = 'quoted';
    } else field += char;
  }
  if (state === 'quoted') throw new Error('Close the quoted CSV field before building the queue.');
  endRow();

  const [header, ...rows] = records;
  if (!header || !rows.length) throw new Error('Add a CSV header and at least one lead row.');
  const columns = header.map((name) => normalize(name));
  const named = columns.filter(Boolean);
  if (new Set(named).size !== named.length) throw new Error('Give each CSV column a unique name.');
  if (!columns.some((name) => ['id', 'summary', 'received_at', 'status', 'reply_status', 'replied_at', 'next_step'].includes(name))) {
    throw new Error('Use the column names in CSV format, starting with id and received_at.');
  }

  return rows.map((values, position) => {
    if (values.length > columns.length) throw new Error('A CSV row has more fields than the header. Put quotes around fields containing commas.');
    const fields = new Map(columns.map((name, index) => [name, values[index]?.trim() ?? '']));
    return {
      id: fields.get('id') ?? '',
      summary: fields.get('summary') || 'Lead inquiry',
      received: fields.get('received_at') ?? '',
      status: normalize(fields.get('status')),
      reply: normalize(fields.get('reply_status')),
      nextStep: normalize(fields.get('next_step')),
      replied: fields.get('replied_at') ?? '',
      position,
    };
  });
}

function normalize(value = '') {
  return value.trim().toLowerCase().replace(/[\s-]+/g, '_');
}

function timestamp(value) {
  const match = /^(\d{4}-\d{2}-\d{2})[T ]([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d)(?:\.\d{1,3})?)?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/i.exec(value);
  if (!match) return NaN;
  const day = new Date(match[1] + 'T00:00:00Z');
  if (Number.isNaN(+day) || day.toISOString().slice(0, 10) !== match[1]) return NaN;
  return Date.parse(value.replace(' ', 'T'));
}

function classify(lead, duplicate, now, responseWindow) {
  const review = (reason) => ({ ...lead, bucket: 'review', state: 'Needs review', reason, dueAt: Infinity });
  if (!lead.id) return review('Add an anonymized lead ID.');
  if (duplicate) return review('Check the duplicate lead ID before replying.');
  if (!activeStates.has(lead.status)) return review('Confirm whether this lead is open, finished or suppressed.');

  const received = timestamp(lead.received);
  if (!Number.isFinite(received)) return review('Check when the lead arrived and include the time zone.');
  if (received > now) return review('Check the received timestamp. It is in the future.');

  if (lead.replied) {
    const replied = timestamp(lead.replied);
    if (!Number.isFinite(replied) || replied < received || replied > now) {
      return review('Verify the reply timestamp and its time zone.');
    }
    if (lead.reply && !hasReply.has(lead.reply)) return review('Resolve the conflicting reply status and timestamp.');
    return null;
  }
  if (!noReply.has(lead.reply)) {
    return review(hasReply.has(lead.reply) ? 'Add the timestamp for the recorded reply.' : 'Check whether a reply was sent.');
  }

  const dueAt = received + responseWindow * minute;
  const remaining = Math.ceil((dueAt - now) / minute);
  if (dueAt <= now) {
    const late = Math.floor((now - dueAt) / minute);
    const reason = late ? 'Reply or call back. ' + late + ' min past the window.' : 'Reply or call back now.';
    return { ...lead, bucket: 'due', state: late ? 'Overdue' : 'Reply due', reason, dueAt };
  }
  return { ...lead, bucket: 'upcoming', state: 'Upcoming', reason: 'Reply within ' + remaining + ' min.', dueAt };
}

function prioritize(leads, now, responseWindow) {
  const counts = new Map();
  const terminal = new Set();
  for (const lead of leads) {
    const key = lead.id.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (key && (closedStates.has(lead.status) || suppressedStates.has(lead.status))) terminal.add(key);
  }

  const ranked = [];
  let excluded = 0;
  for (const lead of leads) {
    const key = lead.id.toLowerCase();
    if (terminal.has(key) || closedStates.has(lead.status) || suppressedStates.has(lead.status)) {
      excluded += 1;
      continue;
    }
    const result = classify(lead, counts.get(key) > 1, now, responseWindow);
    if (result) ranked.push(result);
    else excluded += 1;
  }
  ranked.sort((a, b) => a.dueAt - b.dueAt || a.position - b.position);
  return { ranked, excluded };
}

function boardJobs() {
  const all = [...jobs, ...imported];
  const working = all.filter((job) => !job.sample);
  return showSamples ? [...working, ...all.filter((job) => job.sample)] : working;
}

function visibleJobs() {
  return boardJobs().filter((job) => shownFilter === 'all' || (!job.contacted && job.type === shownFilter));
}

function jobElement(job) {
  const row = document.createElement('li');
  row.className = 'desk-job';
  const description = document.createElement('div');
  const name = document.createElement('strong');
  name.tabIndex = -1;
  name.textContent = job.name;
  const meta = document.createElement('p');
  meta.textContent = job.metadata + (job.sample ? ' · Sample' : '');
  description.append(name, meta);
  if (job.reason && !job.contacted) {
    const reason = document.createElement('p');
    reason.textContent = job.reason;
    description.append(reason);
  }

  const state = document.createElement('span');
  const urgent = !job.contacted && (job.state === 'Call back' || job.state === 'Overdue');
  state.className = 'desk-badge ' + (job.contacted ? 'neutral' : urgent ? 'urgent' : job.type ? 'routine' : 'sample');
  state.textContent = job.contacted ? 'Contacted' : job.state;
  row.append(description, state);

  if (!job.contacted && job.type) {
    const mark = document.createElement('button');
    mark.type = 'button';
    mark.className = 'desk-button outline';
    mark.textContent = 'Mark contacted';
    mark.setAttribute('aria-label', 'Mark contacted: ' + job.name);
    mark.addEventListener('click', () => {
      const index = visibleJobs().indexOf(job);
      job.contacted = true;
      renderBoard();
      get('dispatch-message').textContent = job.name + ' marked contacted.';
      const next = dispatch.children[index]?.querySelector(shownFilter === 'all' ? 'strong' : 'button, strong');
      (next ?? filters.find((button) => button.dataset.filter === shownFilter)).focus();
    });
    row.append(mark);
  }
  return row;
}

function renderBoard() {
  const visible = visibleJobs();
  dispatch.replaceChildren(...visible.map(jobElement));
  const empty = get('dispatch-empty');
  empty.hidden = visible.length > 0;
  empty.textContent = shownFilter === 'all' ? 'No jobs yet. Add a job to start the board.' :
    shownFilter === 'estimate' ? 'No open estimates.' : 'No pending callbacks.';
  get('sample-label').hidden = !showSamples;
  toggleSample.textContent = showSamples ? 'Hide sample jobs' : 'Show sample jobs';
  for (const button of filters) {
    button.setAttribute('aria-pressed', String(button.dataset.filter === shownFilter));
  }
  exportButton.disabled = !boardJobs().length;
}

function build() {
  if (!form.reportValidity()) return;

  const alert = get('queue-error');
  alert.hidden = true;
  try {
    const text = input.value;
    const { ranked, excluded } = prioritize(parseCsv(text), Date.now(), windowInput.valueAsNumber);
    const alreadyContacted = new Set(text === importedText ?
      imported.filter((job) => job.contacted).map((job) => job.id) : []);
    imported = ranked.map((lead) => {
      const estimate = ['estimate', 'estimate_follow_up', 'open_estimate'].includes(lead.nextStep);
      return {
        id: lead.id,
        name: lead.summary === 'Lead inquiry' && lead.id ? lead.id : lead.summary,
        metadata: (lead.id || 'Row ' + (lead.position + 2)) + ' · CSV import',
        type: lead.bucket === 'review' ? '' : estimate ? 'estimate' : 'callback',
        state: estimate && lead.bucket !== 'review' ? 'Estimate follow-up' : lead.state,
        reason: lead.reason,
        sample: text === sampleText,
        contacted: alreadyContacted.has(lead.id),
      };
    });
    if (text === sampleText) showSamples = true;
    if (text !== importedText) shownFilter = 'all';
    importedText = text;
    const omitted = excluded ? ' ' + excluded + ' excluded (finished, suppressed or already replied).' : '';
    get('queue-message').textContent = ranked.length + ' rows added to the board.' + omitted;
    renderBoard();
  } catch (error) {
    get('queue-message').textContent = '';
    alert.textContent = error.message;
    alert.hidden = false;
  }
}

function csvCell(value) {
  const text = String(value);
  // Some spreadsheet importers ignore leading whitespace when detecting formulas.
  const escaped = /^[\s\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u206f]*[=+@\-＝＋＠－]|^[\t\r\n]/u.test(text) ? "'" + text : text;
  return '"' + escaped.replaceAll('"', '""') + '"';
}

function download(contents, name, type) {
  const url = URL.createObjectURL(new Blob([contents], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function reset() {
  uploadVersion += 1;
  sampleText = '';
  importedText = '';
  imported = [];
  showSamples = true;
  shownFilter = 'all';
  nextId = 1;
  jobs = sampleJobs.map(([id, name, metadata, type, state]) => ({ id, name, metadata, type, state, sample: true }));
  form.reset();
  jobForm.reset();
  jobInput.setCustomValidity('');
  get('queue-error').hidden = true;
  get('queue-message').textContent = '';
  get('dispatch-message').textContent = '';
  renderBoard();
}

const offline = location.protocol === 'file:';
if (offline) downloadButton.remove();
else {
  // Capture the unfilled board and forms with the same styles and script.
  const copy = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Plumbing Callback Desk | Offline copy</title>' + get('desk-styles').outerHTML +
    '</head><body>' + document.querySelector('.desk').outerHTML +
    get('desk-script').outerHTML + '</body></html>';
  downloadButton.disabled = false;
  downloadButton.addEventListener('click', () => download(copy, 'follow-up-desk.html', 'text/html;charset=utf-8'));
}

reset();
for (const button of [...filters, toggleSample, get('add-job-button'), sampleButton, uploadButton, buildButton]) {
  button.disabled = false;
}

for (const button of filters) {
  button.addEventListener('click', () => {
    shownFilter = button.dataset.filter;
    renderBoard();
    get('dispatch-message').textContent = visibleJobs().length + ' jobs shown.';
  });
}
toggleSample.addEventListener('click', () => {
  showSamples = !showSamples;
  renderBoard();
  get('dispatch-message').textContent = showSamples ? 'Sample jobs shown.' : 'Sample jobs hidden.';
});

jobInput.addEventListener('input', () => jobInput.setCustomValidity(''));
jobForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const name = jobInput.value.trim();
  if (!name) {
    jobInput.setCustomValidity('Enter a job ID or a short description.');
    jobInput.reportValidity();
    return;
  }
  const type = get('job-next-step').value;
  const time = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format();
  jobs.unshift({
    id: 'JOB-' + nextId++,
    name,
    metadata: time + ' · ' + get('job-source').value,
    type,
    state: type === 'estimate' ? 'Estimate follow-up' : 'Call back',
  });
  shownFilter = 'all';
  renderBoard();
  get('dispatch-message').textContent = name + ' added to the callback list.';
  jobForm.reset();
  dispatch.querySelector('strong').focus();
});

get('open-csv').addEventListener('click', () => {
  get('csv-tools').open = true;
});

sampleButton.addEventListener('click', () => {
  uploadVersion += 1;
  const now = Date.now();
  const rows = [
    ['CSV-104', 160, 'open', 'unreplied', 'Water heater repair', 'callback'],
    ['CSV-112', 95, 'open', 'unreplied', 'Drain cleaning quote', 'estimate'],
    ['CSV-120', 35, 'open', 'unreplied', 'Fixture installation', 'callback'],
    ['CSV-126', 72, 'open', '', 'Repipe estimate', 'estimate'],
    ['CSV-130', 180, 'completed', 'replied', 'Leak check', 'callback'],
    ['CSV-140', 210, 'suppressed', '', 'Valve replacement', 'callback'],
  ];
  sampleText = 'id,received_at,status,reply_status,summary,next_step\n' + rows.map(
    ([id, age, status, reply, summary, nextStep]) => [id, new Date(now - age * minute).toISOString(), status, reply, summary, nextStep].join(',')
  ).join('\n');
  windowInput.value = '60';
  input.value = sampleText;
  build();
});

uploadButton.addEventListener('click', () => file.click());
file.addEventListener('change', async () => {
  const selected = file.files?.[0];
  if (!selected) return;
  const request = ++uploadVersion;
  file.value = '';
  get('queue-error').hidden = true;
  get('queue-message').textContent = 'Reading the CSV file…';
  try {
    if (selected.size > limit) throw new Error('Use a CSV under 1 MB.');
    const text = await selected.text();
    if (request !== uploadVersion) return;
    input.value = text;
    build();
  } catch {
    if (request !== uploadVersion) return;
    const alert = get('queue-error');
    alert.textContent = 'Could not read the file. Try a CSV under 1 MB or paste the rows.';
    alert.hidden = false;
    get('queue-message').textContent = '';
  }
});

input.addEventListener('input', () => {
  uploadVersion += 1;
  get('queue-error').hidden = true;
  get('queue-message').textContent = 'Choose Import rows to update the board.';
});
windowInput.addEventListener('change', () => {
  if (importedText && input.value === importedText && windowInput.validity.valid) build();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  build();
});
exportButton.addEventListener('click', () => {
  const rows = [['id', 'summary', 'state', 'reason', 'next_step', 'details', 'fictional'], ...boardJobs().map(
    (job) => [job.id, job.name, job.contacted ? 'Contacted' : job.state, job.contacted ? '' : job.reason ?? '',
      job.type, job.metadata, job.sample ? 'yes' : 'no']
  )];
  download(rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n', 'callback-queue.csv', 'text/csv;charset=utf-8');
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reset();
});
