const el = (id) => document.getElementById(id);
let keep = false;
const bars = Array.from({ length: 20 }, () =>
  document.querySelector('.meter').appendChild(document.createElement('span')),
);
function update() {
  const price = Number(el('price').value);
  const approve = !keep || price * 2 <= 10;
  const total = price * (approve ? 2 : 1);
  el('cost').textContent = price + '¢';
  el('price').setAttribute('aria-valuetext', price + ' cents');
  el('keep').setAttribute('aria-pressed', keep);
  el('release').setAttribute('aria-pressed', !keep);
  el('total').textContent = total + '¢';
  el('decision').textContent = approve ? 'Retry approved' : 'Retry blocked';
  el('balance').textContent =
    total > 10
      ? total - 10 + '¢ over budget'
      : total === 10
        ? 'At budget limit'
        : 10 - total + '¢ remaining';
  document
    .querySelector('.hero')
    .style.setProperty('--accent', total > 10 ? 'var(--hot)' : 'var(--lime)');
  el('object').src = approve ? 'assets/retry.png' : 'assets/hold.png';
  bars.forEach((b, i) => (b.className = i >= total ? '' : i < 10 ? 'spent' : 'excess'));
}
el('price').oninput = update;
el('keep').onclick = () => {
  keep = true;
  update();
};
el('release').onclick = () => {
  keep = false;
  update();
};
update();
studies.forEach(([title, group, metric, path, description, detail], i) => {
  const row = document.createElement('details');
  row.id = 'experiment-' + (i + 1);
  row.dataset.group = group;
  row.innerHTML = `<summary><span class="num">${String(i + 1).padStart(2, '0')}</span><span>${title}</span><span class="category">${group}</span><span class="metric">${metric}</span><span class="expand" aria-hidden="true">+</span></summary>
 <div class="detail"><p>${description}</p><p>${detail}</p><a href="report.html#${row.id}">Read report ↗</a><a href="${evidence + path}">View evidence ↗</a></div>`;
  el('rows').append(row);
});
const filters = document.querySelector('.filters');
for (const group of ['All', 'Proofs', 'Agents', 'Systems']) {
  const b = document.createElement('button');
  b.textContent = group;
  b.onclick = () => {
    for (const item of filters.children) item.setAttribute('aria-pressed', item === b);
    let count = 0;
    for (const row of el('rows').children) {
      row.hidden = group !== 'All' && row.dataset.group !== group;
      if (!row.hidden) count++;
    }
    document.querySelector('small').textContent = String(count).padStart(2, '0');
  };
  filters.append(b);
}
filters.firstChild.click();
function jump() {
  const row = el(location.hash.slice(1));
  if (row?.tagName === 'DETAILS') {
    filters.firstChild.click();
    row.open = true;
    row.scrollIntoView();
  }
}
addEventListener('hashchange', jump);
jump();
