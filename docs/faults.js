import { simulate } from './simulate.js';
const get = (id) => document.getElementById(id);
const dots = Array.from({ length: 625 }, () =>
  get('matrix').appendChild(document.createElement('span')),
);
const options = [...get('interval').querySelectorAll('button')];
const reasons = {
  control: 'Every retry uses the original billing key. All receipts match their reservations.',
  ignoreKey:
    'The provider bills every retry again. Each receipt looks correct. Comparing the bill with the ledger reveals the duplicate.',
  overcharge:
    'The first call costs 1¢ more than quoted. With protection on, the receipt freezes the job after the first four proposals.',
  conflict:
    'The first call gets two different receipts for one charge. With protection on, the job freezes even though the bill is correct.',
};
function replay(button) {
  for (const b of options) b.setAttribute('aria-pressed', b === button);
  const scenario = get('fault').value;
  const jobs = simulate(scenario, Number(button.value));
  const over = jobs.filter((j) => j.billed > 100).length;
  jobs.forEach(
    (j, i) => (dots[i].className = j.billed > 100 ? 'breach' : j.frozen ? 'paused' : ''),
  );
  get('breaches').textContent = over;
  get('breaches').style.color = over ? 'var(--hot)' : 'var(--lime)';
  get('frozen').textContent = jobs.filter((j) => j.frozen).length;
  get('verified').textContent = jobs.filter((j) => j.verified).length;
  get('extra').textContent =
    '$' + (jobs.reduce((s, j) => s + j.billed - j.expected, 0) / 100).toFixed(2);
  get('reason').textContent = reasons[scenario];
}
options.forEach((b) => (b.onclick = () => replay(b)));
get('fault').onchange = () =>
  replay(options.find((b) => b.getAttribute('aria-pressed') === 'true'));
replay(options[1]);
