function setupProjectMenu() {
  const menu = document.querySelector('.project-menu');
  document.addEventListener('click', event => {
    if (!menu.contains(event.target) || event.target.closest('a')) menu.open = false;
  });
  document.addEventListener('focusin', event => {
    if (!menu.contains(event.target)) menu.open = false;
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !menu.open) return;
    menu.open = false;
    menu.querySelector('summary').focus();
  });
}

function setupProjects(list) {
  const tabs = [...list.querySelectorAll('.project-tab')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  list.setAttribute('role', 'tablist');

  function selectFromURL() {
    const selected = tabs.find(tab => tab.hash === location.hash) || tabs[0];
    tabs.forEach((tab, i) => {
      const active = selected === tab;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[i].hidden = !active;
    });
  }

  tabs.forEach((tab, i) => {
    tab.setAttribute('role', 'tab');
    panels[i].setAttribute('role', 'tabpanel');
    tab.addEventListener('keydown', event => {
      const next = {
        ArrowLeft: (i + tabs.length - 1) % tabs.length,
        ArrowRight: (i + 1) % tabs.length,
        Home: 0,
        End: tabs.length - 1,
        ' ': i,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      tabs[next].focus({ preventScroll: true });
      tabs[next].click();
    });
  });
  window.addEventListener('hashchange', selectFromURL);
  selectFromURL();
}

// The reports keep all text, tables, image links and citations accessible without JavaScript.
function setupContents() {
  const nav = document.querySelector('.toc-links');
  const links = [...nav.querySelectorAll('a')];
  const sections = links.map(link => document.querySelector(link.hash));
  let current;

  function update() {
    const threshold = Math.min(160, window.innerHeight * .3);
    const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    let index = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= threshold) index = i;
    });
    const next = atEnd ? links[links.length - 1] : links[index];
    if (current === next) return;

    if (current) current.removeAttribute('aria-current');
    current = next;
    current.setAttribute('aria-current', 'location');
    if (nav.scrollWidth > nav.clientWidth) {
      const offset = current.getBoundingClientRect().left - nav.getBoundingClientRect().left;
      nav.scrollLeft += offset + (current.offsetWidth - nav.clientWidth) / 2;
    }
  }

  window.addEventListener('scroll', update, { passive: true });
  window.addEventListener('resize', update);
  update();
}

function setupBenchmarks() {
  const container = document.querySelector('.benchmarks');
  const panels = [...container.querySelectorAll('.benchmark')];
  const list = document.createElement('div');
  list.className = 'benchmark-tabs';
  list.setAttribute('role', 'tablist');
  list.setAttribute('aria-label', 'Benchmark results');

  function select(index) {
    panels.forEach((panel, i) => {
      const active = i === index;
      panel.hidden = !active;
      tabs[i].setAttribute('aria-selected', String(active));
      tabs[i].tabIndex = active ? 0 : -1;
    });
  }

  const tabs = panels.map((panel, i) => {
    const tab = document.createElement('button');
    tab.type = 'button';
    tab.textContent = panel.querySelector('h3').textContent.replace(/ Benchmark$/, '');
    tab.id = 'tab-' + panel.id;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panel.id);
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      const last = panels.length - 1;
      const index = {
        ArrowLeft: i ? i - 1 : last,
        ArrowRight: i === last ? 0 : i + 1,
        Home: 0,
        End: last,
      }[event.key];
      if (index === undefined) return;
      event.preventDefault();
      tabs[index].focus();
      select(index);
    });
    list.append(tab);
    return tab;
  });
  container.prepend(list);
  select(0);
}

function setupCitation() {
  const button = document.querySelector('.copy-citation');
  const code = document.getElementById('bibtex-code');
  const label = button.querySelector('span');
  let reset;
  button.hidden = false;
  button.addEventListener('click', async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(code.textContent);
      copied = true;
    } catch {
      // A denied clipboard permission still lets the reader copy the selected citation.
      const selection = window.getSelection();
      selection.selectAllChildren(code);
      try { copied = document.execCommand('copy'); } catch { /* Keep the selection. */ }
      if (copied) selection.removeAllRanges();
    }
    label.textContent = copied ? 'Copied' : 'Select and copy';
    clearTimeout(reset);
    reset = setTimeout(() => { label.textContent = 'Copy'; }, 2200);
  });
}

function setupFigures() {
  const viewer = document.querySelector('.viewer');
  if (!viewer.showModal) return;

  const stage = viewer.querySelector('.viewer-stage');
  const image = new Image();
  image.draggable = false;
  const caption = viewer.querySelector('p');
  const zoomIn = viewer.querySelector('[data-zoom="in"]');
  const zoomOut = viewer.querySelector('[data-zoom="out"]');
  let aspect;
  let zoom = 1;

  function setZoom(value) {
    zoom = Math.min(Math.max(value, 1), 8);
    const inset = parseFloat(getComputedStyle(image).paddingLeft) * 2;
    const fit = Math.min(stage.clientWidth - inset, (stage.clientHeight - inset) * aspect);
    const x = (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth;
    const y = (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight;
    image.style.width = (fit * zoom + inset) + 'px';
    image.classList.toggle('is-enlarged', zoom > 1);
    zoomIn.disabled = zoom >= 8;
    zoomOut.disabled = zoom <= 1;
    stage.scrollLeft = x * stage.scrollWidth - stage.clientWidth / 2;
    stage.scrollTop = y * stage.scrollHeight - stage.clientHeight / 2;
  }

  document.querySelectorAll('.figure-link, .architecture-link').forEach(link => {
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const original = link.querySelector('img');
      aspect = Number(original.getAttribute('width')) / Number(original.getAttribute('height'));
      image.src = link.href;
      image.alt = original.alt;
      stage.append(image);
      caption.textContent = link.closest('figure')?.querySelector('figcaption')?.textContent || original.alt;
      viewer.showModal();
      setZoom(1);
      // Start wide diagrams at a readable size on phones. Zooming out restores the full view.
      if (stage.clientWidth < 600 && aspect > 2) {
        setZoom(2);
        stage.scrollLeft = 0;
      }
    });
  });

  zoomIn.addEventListener('click', () => setZoom(zoom * 2));
  zoomOut.addEventListener('click', () => setZoom(zoom / 2));
  let drag;
  let moved = false;
  image.addEventListener('pointerdown', event => {
    moved = false;
    if (zoom === 1 || event.pointerType !== 'mouse' || event.button !== 0) return;
    image.setPointerCapture(event.pointerId);
    drag = { x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
  });
  image.addEventListener('pointermove', event => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 3) moved = true;
    stage.scrollLeft = drag.left - dx;
    stage.scrollTop = drag.top - dy;
  });
  image.addEventListener('lostpointercapture', () => { drag = null; });
  image.addEventListener('click', () => {
    if (!moved) setZoom(zoom === 1 ? 2 : 1);
  });
  viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target === viewer || event.target === stage) viewer.close();
  });
  viewer.addEventListener('keydown', event => {
    if (event.key === '+' || event.key === '=') setZoom(zoom * 2);
    if (event.key === '-') setZoom(zoom / 2);
  });
  window.addEventListener('resize', () => {
    if (viewer.open) setZoom(zoom);
  });
}

setupProjectMenu();
const projectTabs = document.querySelector('.project-tabs');
if (projectTabs) setupProjects(projectTabs);
if (document.querySelector('.report-content')) {
  setupBenchmarks();
  setupContents();
  setupCitation();
  setupFigures();
}
