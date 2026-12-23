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
let results = [];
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
  if (!columns.some((name) => ['id', 'summary', 'received_at', 'status', 'reply_status', 'replied_at'].includes(name))) {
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

function render(ranked, message, fictional = false) {
  results = ranked;
  const counts = { due: 0, upcoming: 0, review: 0 };
  const rows = document.createDocumentFragment();
  for (const lead of results) {
    counts[lead.bucket] += 1;
    const row = document.createElement('li');
    const cells = [
      ['span', 'sample-id mono', lead.id || 'Row ' + (lead.position + 2)],
      ['strong', '', lead.summary],
      ['span', 'desk-row-state mono', lead.state],
      ['span', 'desk-row-reason', lead.reason],
    ];
    for (const [tag, className, value] of cells) {
      const cell = document.createElement(tag);
      cell.className = className;
      cell.textContent = value;
      row.append(cell);
    }
    rows.append(row);
  }
  for (const [key, count] of Object.entries(counts)) {
    get('count-' + key).textContent = String(count).padStart(2, '0');
  }
  get('queue-items').replaceChildren(rows);
  get('queue-mode').hidden = !fictional;
  get('queue-message').textContent = message;
  exportButton.disabled = !ranked.length;
}

function build() {
  if (!form.reportValidity()) {
    render([], 'Set a response window between 1 and 10080 minutes.');
    return;
  }

  const alert = get('queue-error');
  alert.hidden = true;
  try {
    const { ranked, excluded } = prioritize(parseCsv(input.value), Date.now(), windowInput.valueAsNumber);
    const noun = ranked.length === 1 ? 'row' : 'rows';
    const omitted = excluded ? ' ' + excluded + ' excluded (finished, suppressed or already replied).' : '';
    render(ranked, ranked.length + ' ' + noun + ' in the queue.' + omitted, input.value === sampleText);
  } catch (error) {
    render([], 'Check the CSV and build the queue again.');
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
  form.reset();
  sampleText = '';
  get('queue-error').hidden = true;
  render([], 'Load the fictional sample or add your own rows to get started.');
}

reset();

const offline = location.protocol === 'file:';
if (offline) downloadButton.remove();
else {
  // Capture only the pristine tool, its styles and its inline script.
  const copy = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>Lead follow-up queue | Offline copy</title>' + get('desk-styles').outerHTML +
    '</head><body>' + document.querySelector('.desk').outerHTML +
    get('desk-script').outerHTML + '</body></html>';
  downloadButton.disabled = false;
  downloadButton.addEventListener('click', () => download(copy, 'follow-up-desk.html', 'text/html;charset=utf-8'));
}

sampleButton.disabled = false;
uploadButton.disabled = false;
buildButton.disabled = false;

sampleButton.addEventListener('click', () => {
  uploadVersion += 1;
  const now = Date.now();
  const rows = [
    ['P-104', 160, 'open', 'unreplied', 'Water heater estimate'],
    ['P-112', 95, 'open', 'unreplied', 'Drain cleaning inquiry'],
    ['P-120', 35, 'open', 'unreplied', 'Fixture installation'],
    ['P-126', 72, 'open', '', 'Repipe estimate'],
    ['P-130', 180, 'completed', 'replied', 'Leak check'],
    ['P-140', 210, 'suppressed', '', 'Valve replacement'],
  ];
  sampleText = 'id,received_at,status,reply_status,summary\n' + rows.map(
    ([id, age, status, reply, summary]) => [id, new Date(now - age * minute).toISOString(), status, reply, summary].join(',')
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
  input.value = '';
  get('queue-error').hidden = true;
  render([], 'Reading the CSV file…');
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
    render([], 'Upload or paste a CSV to continue.');
  }
});

input.addEventListener('input', () => {
  uploadVersion += 1;
  get('queue-error').hidden = true;
  render([], 'Build the queue to see the updated rows.');
});
windowInput.addEventListener('input', () => {
  if (input.value.trim()) build();
});
form.addEventListener('submit', (event) => {
  event.preventDefault();
  build();
});
exportButton.addEventListener('click', () => {
  const rows = [['id', 'summary', 'state', 'reason'], ...results.map(
    (lead) => [lead.id, lead.summary, lead.state, lead.reason]
  )];
  download(rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n', 'callback-queue.csv', 'text/csv;charset=utf-8');
});
window.addEventListener('pageshow', (event) => {
  if (event.persisted) reset();
});
