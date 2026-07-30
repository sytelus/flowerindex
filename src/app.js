import { interpret } from './interpreter.js';
import { normalizeArtModel } from './art-model.js';
import { renderFlower } from './renderer.js';
import {
  createBranch,
  createDefaultWorld,
  createHybrid,
  deriveGenome,
  deriveTaxonomy,
  getWorldInsights,
  MONTH_NAMES,
  normalizeMonths,
  removeFlowerFromState,
} from './domain.js';
import { hydrateRepository, persistRepository } from './repository.js';
import {
  clearDraft,
  loadDraft,
  loadRecovery,
  loadState,
  MAX_BACKUP_SIZE,
  parseBackup,
  saveDraft,
  saveState,
  serializeBackup,
} from './storage.js';
import { clamp, deepClone, getPath, setPath, truncate } from './utils.js';

const loadResult = loadState(window.localStorage);
var state = loadResult.state;

function save(replaceUnreadable) {
  try {
    state = saveState(window.localStorage, state, { replaceUnreadable: replaceUnreadable === true });
    persistRepository(state).catch(function () {
      /* localStorage remains the primary copy. */
    });
    return true;
  } catch {
    toast('Could not save — browser storage is blocked or an unreadable saved index is being protected.');
    return false;
  }
}
function $(id) {
  return document.getElementById(id);
}
function el(tag, cls, txt) {
  var n = document.createElement(tag);
  if (cls) n.className = cls;
  if (txt !== null && txt !== undefined) n.textContent = txt;
  return n;
}
function toast(msg) {
  var t = $('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._h);
  toast._h = setTimeout(function () {
    t.classList.remove('show');
    t.textContent = '';
  }, 3200);
}

/* ================= NAVIGATION ================= */
var screens = ['cover', 'book', 'library', 'world', 'form', 'studio', 'detail'];
var currentScreen = 'cover';
function show(name, focusId) {
  currentScreen = name;
  screens.forEach(function (s) {
    var screen = $('screen-' + s),
      active = s === name;
    screen.classList.toggle('active', active);
    screen.setAttribute('aria-hidden', active ? 'false' : 'true');
    if ('inert' in screen) screen.inert = !active;
  });
  window.scrollTo(0, 0);
  requestAnimationFrame(function () {
    if (document.querySelector('.overlay:not(.hidden)')) return;
    var target = focusId ? $(focusId) : $('screen-' + name).querySelector('h1,h2,[role="button"],button');
    if (target) {
      var had = target.hasAttribute('tabindex');
      if (!had && !/^(BUTTON|INPUT|SELECT|TEXTAREA)$/.test(target.tagName)) target.tabIndex = -1;
      target.focus({ preventScroll: true });
    }
  });
}
function normalizeArt(f) {
  if (!f.art || f.art.v !== 2) {
    var fallback = interpret(f, f.art && f.art.seed);
    f.art = normalizeArtModel(f.art, fallback);
  }
  return f.art;
}
function plateCaption(f) {
  var bits = [];
  if (f.sci) bits.push(f.sci);
  if (f.habitat) bits.push(f.habitat);
  return bits.join(' · ');
}
function activeWorld() {
  return (
    state.worlds.find(function (world) {
      return world.id === state.activeWorldId;
    }) || state.worlds[0]
  );
}
function worldForFlower(flower) {
  return (
    state.worlds.find(function (world) {
      return world.id === flower.worldId;
    }) || activeWorld()
  );
}
function nextRecordId(prefix, records) {
  var used = new Set(
    records.map(function (record) {
      return record.id;
    }),
  );
  var id;
  do {
    id = prefix + '-' + Date.now().toString(36) + '-' + Math.floor(Math.random() * 0x1000000).toString(36);
  } while (used.has(id));
  return id;
}
function nextPlateNumber() {
  return (
    state.flowers.reduce(function (highest, flower) {
      return Math.max(highest, flower.plate || 0);
    }, 0) + 1
  );
}

/* ================= DIALOGS ================= */
var modalReturnFocus = null;
function focusable(modal) {
  return Array.prototype.filter.call(
    modal.querySelectorAll(
      'button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[href],[tabindex]:not([tabindex="-1"])',
    ),
    function (node) {
      return !node.hidden && node.offsetParent !== null;
    },
  );
}
function openModal(id, trigger) {
  var modal = $(id);
  if (!modal) return;
  modalReturnFocus = trigger || document.activeElement;
  modal.classList.remove('hidden');
  document.body.classList.add('modal-open');
  var active = $('screen-' + currentScreen);
  if (active && 'inert' in active) active.inert = true;
  var nodes = focusable(modal);
  if (nodes.length) nodes[0].focus();
}
function closeModal(id) {
  var modal = $(id);
  if (!modal) return;
  modal.classList.add('hidden');
  if (!document.querySelector('.overlay:not(.hidden)')) {
    document.body.classList.remove('modal-open');
    var active = $('screen-' + currentScreen);
    if (active && 'inert' in active) active.inert = false;
  }
  var target = modalReturnFocus;
  modalReturnFocus = null;
  if (target && document.contains(target)) target.focus();
}
document.addEventListener('keydown', function (e) {
  var modal = document.querySelector('.overlay:not(.hidden)');
  if (!modal) return;
  if (e.key === 'Escape') {
    if (modal.id === 'confirmDialog') $('btnConfirmCancel').click();
    else if (modal.id === 'tutorial') $('btnTutClose').click();
    else closeModal(modal.id);
    return;
  }
  if (e.key !== 'Tab') return;
  var nodes = focusable(modal);
  if (!nodes.length) {
    e.preventDefault();
    return;
  }
  var first = nodes[0],
    last = nodes[nodes.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});
var confirmAccept = null;
function confirmAction(options) {
  $('confirmTitle').textContent = options.title || 'Are you sure?';
  $('confirmMessage').textContent = options.message || '';
  $('btnConfirmAccept').textContent = options.confirmLabel || 'Confirm';
  $('btnConfirmAccept').classList.toggle('danger-quiet', options.danger !== false);
  confirmAccept = options.onConfirm || null;
  openModal('confirmDialog', options.trigger);
}
$('btnConfirmCancel').addEventListener('click', function () {
  confirmAccept = null;
  closeModal('confirmDialog');
});
$('btnConfirmAccept').addEventListener('click', function () {
  var action = confirmAccept;
  confirmAccept = null;
  closeModal('confirmDialog');
  if (action) action();
});

/* ================= COVER ================= */
function refreshCover() {
  var n = state.flowers.length;
  $('coverCount').textContent =
    n === 0
      ? 'Its pages are waiting for your first flower'
      : n === 1
        ? 'One flower pressed inside'
        : n + ' flowers pressed inside';
  $('btnResumeDraft').hidden = !loadDraft(window.localStorage);
}
function openBook() {
  pageCursor = 0;
  renderSpread(false);
  show('book');
}
$('coverBook').addEventListener('click', openBook);
$('coverBook').addEventListener('keydown', function (e) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault();
    openBook();
  }
});
$('btnToCover').addEventListener('click', function () {
  refreshCover();
  show('cover');
});
$('btnHelpCover').addEventListener('click', function () {
  openModal('tutorial', this);
});
$('btnHelpBook').addEventListener('click', function () {
  openModal('tutorial', this);
});
$('btnTutClose').addEventListener('click', function () {
  closeModal('tutorial');
  if (!state.seenTutorial) {
    state.seenTutorial = true;
    save();
  }
});
function applyTheme() {
  var theme = state.settings.theme || 'system';
  if (theme === 'system') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = theme;
  $('btnThemeCover').textContent = 'Theme: ' + theme;
}
function cycleTheme() {
  var themes = ['system', 'light', 'dark'],
    current = themes.indexOf(state.settings.theme || 'system');
  state.settings.theme = themes[(current + 1) % themes.length];
  save();
  applyTheme();
}
$('btnThemeCover').addEventListener('click', cycleTheme);
$('btnResumeDraft').addEventListener('click', function () {
  openFormFromSavedDraft();
});

/* ================= BOOK ================= */
var pageCursor = 0;
function perView() {
  return window.matchMedia('(min-width:721px)').matches ? 2 : 1;
}
function filteredFlowers() {
  var query = $('bookSearch').value.trim().toLocaleLowerCase();
  var list = state.flowers
    .filter(function (f) {
      if (state.settings.favoritesOnly && !f.favorite) return false;
      if (!query) return true;
      return (
        [f.name, f.colors, f.habitat, f.description, f.sci, f.meaning, f.magic]
          .concat(f.tags || [])
          .join(' ')
          .toLocaleLowerCase()
          .indexOf(query) !== -1
      );
    })
    .slice();
  var sort = state.settings.sort || 'plate';
  list.sort(function (a, b) {
    if (sort === 'name') return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
    if (sort === 'newest') return String(b.createdAt).localeCompare(String(a.createdAt));
    if (sort === 'oldest') return String(a.createdAt).localeCompare(String(b.createdAt));
    return a.plate - b.plate;
  });
  return list;
}
function buildFlowerPage(f, idx, side) {
  var pg = el('article', 'page clickable ' + side);
  pg.setAttribute('role', 'button');
  pg.setAttribute('tabindex', '0');
  pg.setAttribute('aria-label', 'Open ' + f.name);
  var cv = document.createElement('canvas');
  cv.width = 460;
  cv.height = 588;
  pg.appendChild(cv);
  var title = el('h3', null, f.name);
  if (f.favorite) title.appendChild(el('span', 'favorite-mark', ' Favorite'));
  pg.appendChild(title);
  var facts = el('p', 'facts');
  facts.textContent =
    [truncate(f.habitat, 44), truncate(f.lifespan, 40)].filter(Boolean).join(' · ') ||
    truncate((f.tags || []).join(', '), 70) ||
    'A newly pressed specimen';
  pg.appendChild(facts);
  pg.appendChild(el('div', 'open-hint', 'Tap to open'));
  pg.appendChild(el('div', 'page-num', String(idx + 1)));
  renderFlower(cv, normalizeArt(f), { labels: false, plateNo: f.plate, quality: 'thumb' });
  function open() {
    openDetail(f.id);
  }
  pg.addEventListener('click', open);
  pg.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  });
  return pg;
}
function buildEmptyPage(idx, side) {
  var pg = el('article', 'page empty clickable ' + side);
  pg.setAttribute('role', 'button');
  pg.setAttribute('tabindex', '0');
  pg.setAttribute('aria-label', 'Plant a new flower');
  var fr = el('div', 'empty-frame');
  fr.appendChild(el('div', 'empty-plus', '+'));
  fr.appendChild(el('div', 'serif', 'This page is empty'));
  fr.appendChild(el('div', null, 'Tap to plant a new flower'));
  pg.appendChild(fr);
  pg.appendChild(el('div', 'page-num', String(idx + 1)));
  function open() {
    openForm(null);
  }
  pg.addEventListener('click', open);
  pg.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      open();
    }
  });
  return pg;
}
function renderSpread(animate) {
  var list = filteredFlowers(),
    pv = perView(),
    total = list.length + 1;
  var maxCursor = pv === 2 ? Math.max(0, Math.ceil(total / 2) * 2 - 2) : total - 1;
  pageCursor =
    pv === 2 ? Math.min(Math.floor(pageCursor / 2) * 2, maxCursor) : clamp(pageCursor, 0, maxCursor);
  var spread = $('spread');
  spread.innerHTML = '';
  for (var k = 0; k < pv; k++) {
    var idx = pageCursor + k,
      side = pv === 2 ? (k === 0 ? 'left' : 'right') : 'left',
      node;
    if (idx < list.length) node = buildFlowerPage(list[idx], idx, side);
    else if (idx === list.length) node = buildEmptyPage(idx, side);
    else {
      node = el('article', 'page blank-filler ' + side);
      node.appendChild(el('div', 'serif', 'The garden continues…'));
    }
    spread.appendChild(node);
  }
  if (animate) {
    spread.classList.remove('turning');
    void spread.offsetWidth;
    spread.classList.add('turning');
  }
  $('btnPrev').disabled = pageCursor <= 0;
  $('btnNext').disabled = pageCursor + pv > total - 1;
  var last = Math.min(pageCursor + pv, total);
  $('navLabel').textContent =
    pv === 2
      ? 'Pages ' + (pageCursor + 1) + '–' + last + ' of ' + total
      : 'Page ' + (pageCursor + 1) + ' of ' + total;
  $('bookResultCount').textContent =
    list.length === state.flowers.length
      ? list.length === 1
        ? '1 flower'
        : list.length + ' flowers'
      : list.length + ' of ' + state.flowers.length + ' flowers';
  $('btnFavoritesOnly').setAttribute('aria-pressed', state.settings.favoritesOnly ? 'true' : 'false');
  $('btnFavoritesOnly').classList.toggle('active', state.settings.favoritesOnly);
}
$('btnPrev').addEventListener('click', function () {
  pageCursor -= perView();
  renderSpread(true);
});
$('btnNext').addEventListener('click', function () {
  pageCursor += perView();
  renderSpread(true);
});
document.addEventListener('keydown', function (e) {
  if (!$('screen-book').classList.contains('active')) return;
  if (document.querySelector('.overlay:not(.hidden)')) return;
  if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if (e.key === 'ArrowRight' && !$('btnNext').disabled) {
    pageCursor += perView();
    renderSpread(true);
  }
  if (e.key === 'ArrowLeft' && !$('btnPrev').disabled) {
    pageCursor -= perView();
    renderSpread(true);
  }
});
(function () {
  var x0 = null,
    spread = $('spread');
  spread.addEventListener(
    'touchstart',
    function (e) {
      x0 = e.touches[0].clientX;
    },
    { passive: true },
  );
  spread.addEventListener(
    'touchend',
    function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) < 48) return;
      if (dx < 0 && !$('btnNext').disabled) {
        pageCursor += perView();
        renderSpread(true);
      }
      if (dx > 0 && !$('btnPrev').disabled) {
        pageCursor -= perView();
        renderSpread(true);
      }
    },
    { passive: true },
  );
})();
var resizeH;
window.addEventListener('resize', function () {
  clearTimeout(resizeH);
  resizeH = setTimeout(function () {
    if ($('screen-book').classList.contains('active')) renderSpread(false);
  }, 160);
});
$('bookSearch').addEventListener('input', function () {
  pageCursor = 0;
  renderSpread(false);
});
$('bookSort').addEventListener('change', function () {
  state.settings.sort = this.value;
  pageCursor = 0;
  save();
  renderSpread(false);
});
$('btnFavoritesOnly').addEventListener('click', function () {
  state.settings.favoritesOnly = !state.settings.favoritesOnly;
  pageCursor = 0;
  save();
  renderSpread(false);
});
$('btnLibrary').addEventListener('click', function () {
  renderLibrary();
  show('library');
});
$('btnLibraryBack').addEventListener('click', function () {
  renderSpread(false);
  show('book');
});
$('btnLibraryNew').addEventListener('click', function () {
  openForm(null);
});
function renderLibrary() {
  var host = $('libraryGrid');
  host.innerHTML = '';
  var list = filteredFlowers(),
    favorites = state.flowers.filter(function (f) {
      return f.favorite;
    }).length;
  var tags = new Set();
  state.flowers.forEach(function (f) {
    (f.tags || []).forEach(function (tag) {
      tags.add(tag.toLocaleLowerCase());
    });
  });
  var summary = $('librarySummary');
  summary.innerHTML = '';
  [
    [state.flowers.length, 'specimen', 'specimens'],
    [favorites, 'favorite', 'favorites'],
    [tags.size, 'tag', 'tags'],
  ].forEach(function (item) {
    summary.appendChild(el('span', 'summary-pill', item[0] + ' ' + (item[0] === 1 ? item[1] : item[2])));
  });
  if (!list.length) {
    var empty = el('div', 'library-empty');
    empty.appendChild(el('h3', 'serif', 'No flowers match this view'));
    empty.appendChild(el('p', null, 'Return to the book to change your search or filters.'));
    host.appendChild(empty);
    return;
  }
  list.forEach(function (f) {
    var card = el('button', 'library-card');
    card.type = 'button';
    card.setAttribute('aria-label', 'Open ' + f.name);
    var cv = document.createElement('canvas');
    cv.width = 320;
    cv.height = 250;
    card.appendChild(cv);
    var copy = el('span', 'library-card-copy');
    copy.appendChild(el('strong', null, f.name));
    copy.appendChild(el('small', null, 'Plate ' + f.plate + (f.favorite ? ' · Favorite' : '')));
    card.appendChild(copy);
    renderFlower(cv, normalizeArt(f), { labels: false, plateNo: f.plate, quality: 'thumb' });
    card.addEventListener('click', function () {
      openDetail(f.id);
    });
    host.appendChild(card);
  });
}

/* ================= LIVING INDEX ================= */
function worldFlowers() {
  return state.flowers.filter(function (flower) {
    return flower.worldId === state.activeWorldId;
  });
}
function addMetric(host, value, label) {
  var metric = el('div', 'world-metric');
  metric.appendChild(el('strong', null, String(value)));
  metric.appendChild(el('span', null, label));
  host.appendChild(metric);
}
function emptyWorldPanel(title, copy) {
  var box = el('div', 'world-empty');
  box.appendChild(el('h3', 'serif', title));
  box.appendChild(el('p', null, copy));
  var button = el('button', 'btn primary', 'Plant the first flower');
  button.type = 'button';
  button.addEventListener('click', function () {
    openForm(null, { fresh: true });
  });
  box.appendChild(button);
  return box;
}
function renderGardenView(panel, insights) {
  if (!insights.flowers.length) {
    panel.appendChild(
      emptyWorldPanel(
        'This world is waiting to bloom',
        'Create its first specimen and the garden, atlas, calendar, and lineage will grow around it.',
      ),
    );
    return;
  }
  var metrics = el('div', 'world-metrics');
  addMetric(metrics, insights.flowers.length, 'specimens');
  addMetric(
    metrics,
    Object.keys(insights.regions).filter(function (key) {
      return key !== 'Uncharted';
    }).length,
    'charted regions',
  );
  addMetric(metrics, Object.keys(insights.families).length, 'families');
  addMetric(metrics, insights.pollinatorCount, 'pollinator groups');
  panel.appendChild(metrics);
  var heading = el('div', 'section-heading');
  heading.appendChild(el('div', null));
  heading.firstChild.appendChild(el('span', 'crumb', 'Living collection'));
  heading.firstChild.appendChild(el('h3', 'serif', 'The garden at a glance'));
  var plant = el('button', 'btn primary', 'Plant a flower');
  plant.type = 'button';
  plant.addEventListener('click', function () {
    openForm(null, { fresh: true });
  });
  heading.appendChild(plant);
  panel.appendChild(heading);
  var garden = el('div', 'living-garden');
  insights.flowers.forEach(function (flower, index) {
    var card = el('button', 'garden-specimen');
    card.type = 'button';
    card.setAttribute('aria-label', 'Open ' + flower.name);
    var canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 330;
    card.appendChild(canvas);
    card.appendChild(el('strong', null, flower.name));
    card.appendChild(
      el('small', null, [flower.region, flower.biome].filter(Boolean).join(' · ') || 'Uncharted specimen'),
    );
    if (flower.bloomMonths && flower.bloomMonths.length)
      card.appendChild(
        el(
          'span',
          'season-note',
          'Blooms ' +
            flower.bloomMonths
              .map(function (month) {
                return MONTH_NAMES[month - 1].slice(0, 3);
              })
              .join(', '),
        ),
      );
    renderFlower(canvas, normalizeArt(flower), { labels: false, plateNo: flower.plate, quality: 'thumb' });
    card.style.setProperty('--garden-step', String(index % 3));
    card.addEventListener('click', function () {
      openDetail(flower.id);
    });
    garden.appendChild(card);
  });
  panel.appendChild(garden);
}
function renderAtlasView(panel, insights) {
  var intro = el('div', 'section-heading');
  var copy = el('div');
  copy.appendChild(el('span', 'crumb', 'Specimen geography'));
  copy.appendChild(el('h3', 'serif', 'Atlas of known regions'));
  intro.appendChild(copy);
  panel.appendChild(intro);
  if (!insights.flowers.length) {
    panel.appendChild(
      emptyWorldPanel(
        'No places charted yet',
        'Plant a flower and give it a region and biome to begin the atlas.',
      ),
    );
    return;
  }
  var atlas = el('div', 'atlas-list');
  var groups = Object.create(null);
  insights.flowers.forEach(function (flower) {
    var region = flower.region || 'Uncharted reaches';
    if (!groups[region]) groups[region] = [];
    groups[region].push(flower);
  });
  Object.keys(groups)
    .sort()
    .forEach(function (region) {
      var section = el('section', 'atlas-region');
      var head = el('div', 'atlas-region-head');
      head.appendChild(el('span', 'crumb', 'Region'));
      head.appendChild(el('h3', 'serif', region));
      head.appendChild(
        el('p', null, groups[region].length + (groups[region].length === 1 ? ' specimen' : ' specimens')),
      );
      section.appendChild(head);
      var biomes = Object.create(null);
      groups[region].forEach(function (flower) {
        var biome = flower.biome || 'Biome not recorded';
        if (!biomes[biome]) biomes[biome] = [];
        biomes[biome].push(flower);
      });
      var body = el('div', 'atlas-biomes');
      Object.keys(biomes)
        .sort()
        .forEach(function (biome) {
          var card = el('div', 'atlas-biome');
          card.appendChild(el('h4', null, biome));
          var list = el('div', 'atlas-specimens');
          biomes[biome].forEach(function (flower) {
            var button = el('button', 'text-link', flower.name);
            button.type = 'button';
            button.addEventListener('click', function () {
              openDetail(flower.id);
            });
            list.appendChild(button);
          });
          card.appendChild(list);
          body.appendChild(card);
        });
      section.appendChild(body);
      atlas.appendChild(section);
    });
  panel.appendChild(atlas);
  if (insights.uncharted)
    panel.appendChild(
      el(
        'p',
        'world-note',
        insights.uncharted +
          ' specimen' +
          (insights.uncharted === 1 ? ' still needs' : 's still need') +
          ' a region or biome. Edit its field notes to complete the atlas.',
      ),
    );
}
function renderCalendarView(panel, insights) {
  var copy = el('div', 'section-heading');
  var title = el('div');
  title.appendChild(el('span', 'crumb', 'Phenology'));
  title.appendChild(el('h3', 'serif', 'Bloom calendar'));
  copy.appendChild(title);
  panel.appendChild(copy);
  var calendar = el('div', 'bloom-calendar');
  insights.bloomCounts.forEach(function (entry, index) {
    var month = el('section', 'bloom-month' + (entry.count ? ' active' : ''));
    month.appendChild(el('span', 'month-index', String(index + 1).padStart(2, '0')));
    month.appendChild(el('h4', null, MONTH_NAMES[index]));
    if (!entry.count) month.appendChild(el('p', null, 'No recorded bloom'));
    else {
      var list = el('div', 'month-flowers');
      entry.flowers.forEach(function (flower) {
        var button = el('button', 'text-link', flower.name);
        button.type = 'button';
        button.addEventListener('click', function () {
          openDetail(flower.id);
        });
        list.appendChild(button);
      });
      month.appendChild(list);
    }
    calendar.appendChild(month);
  });
  panel.appendChild(calendar);
  if (
    insights.flowers.some(function (flower) {
      return !(flower.bloomMonths || []).length;
    })
  )
    panel.appendChild(
      el(
        'p',
        'world-note',
        'Some specimens have poetic seasons but no month names. Add month names in their field notes to place them on this calendar.',
      ),
    );
}
function renderLineageView(panel, insights) {
  var heading = el('div', 'section-heading');
  var copy = el('div');
  copy.appendChild(el('span', 'crumb', 'Taxonomy and inheritance'));
  copy.appendChild(el('h3', 'serif', 'Lineage cabinet'));
  heading.appendChild(copy);
  var cross = el('button', 'btn gold', 'Cultivate a hybrid');
  cross.type = 'button';
  cross.disabled = insights.flowers.length < 2;
  cross.addEventListener('click', function () {
    openCrossDialog();
  });
  heading.appendChild(cross);
  panel.appendChild(heading);
  if (!insights.flowers.length) {
    panel.appendChild(
      emptyWorldPanel(
        'No lineage to trace yet',
        'Every new flower receives an editable family, genus, botanical genome, and provenance record.',
      ),
    );
    return;
  }
  var cabinet = el('div', 'lineage-cabinet'),
    groups = Object.create(null);
  insights.flowers.forEach(function (flower) {
    var family = flower.family || 'Unclassified';
    if (!groups[family]) groups[family] = [];
    groups[family].push(flower);
  });
  Object.keys(groups)
    .sort()
    .forEach(function (family) {
      var drawer = el('section', 'lineage-drawer');
      drawer.appendChild(el('span', 'crumb', 'Family'));
      drawer.appendChild(el('h3', 'serif', family));
      groups[family].forEach(function (flower) {
        var row = el('button', 'lineage-row');
        row.type = 'button';
        var lineage = (flower.parentIds || []).map(getFlower).filter(Boolean);
        var left = el('span');
        left.appendChild(el('strong', null, flower.name));
        left.appendChild(
          el(
            'small',
            null,
            (flower.genus || 'Genus unrecorded') + ' · generation ' + (flower.generation || 0),
          ),
        );
        row.appendChild(left);
        var missingParents = Math.max(0, (flower.parentIds || []).length - lineage.length);
        var parentText = lineage.length
          ? 'From ' +
            lineage
              .map(function (parent) {
                return parent.name;
              })
              .join(' × ')
          : 'Original specimen';
        if (missingParents)
          parentText +=
            (lineage.length ? ' + ' : 'From ') +
            missingParents +
            ' unavailable parent' +
            (missingParents === 1 ? '' : 's');
        row.appendChild(el('span', 'lineage-parent', parentText));
        row.addEventListener('click', function () {
          openDetail(flower.id);
        });
        drawer.appendChild(row);
      });
      cabinet.appendChild(drawer);
    });
  panel.appendChild(cabinet);
}
function selectWithFlowers(id, flowers, placeholder) {
  var select = el('select');
  select.id = id;
  var first = el('option', null, placeholder);
  first.value = '';
  select.appendChild(first);
  flowers.forEach(function (flower) {
    var option = el('option', null, flower.name);
    option.value = flower.id;
    select.appendChild(option);
  });
  return select;
}
function renderEcologyView(panel, insights) {
  var heading = el('div', 'section-heading');
  var copy = el('div');
  copy.appendChild(el('span', 'crumb', 'Living relationships'));
  copy.appendChild(el('h3', 'serif', 'Ecology ledger'));
  heading.appendChild(copy);
  panel.appendChild(heading);
  if (!insights.flowers.length) {
    panel.appendChild(
      emptyWorldPanel(
        'No ecosystem recorded yet',
        'Begin with a specimen, its pollinators, and the role it plays in this world.',
      ),
    );
    return;
  }
  var roles = el('div', 'ecology-roles');
  Object.keys(insights.roles)
    .sort()
    .forEach(function (role) {
      var card = el('div', 'ecology-role');
      card.appendChild(el('strong', null, role));
      card.appendChild(
        el('span', null, insights.roles[role] + ' specimen' + (insights.roles[role] === 1 ? '' : 's')),
      );
      roles.appendChild(card);
    });
  panel.appendChild(roles);
  var form = el('form', 'relationship-form');
  form.appendChild(el('h4', 'serif', 'Record a relationship'));
  var grid = el('div', 'grid2');
  var aWrap = el('div', 'field');
  var aLabel = el('label', null, 'From specimen');
  aLabel.setAttribute('for', 'relFrom');
  aWrap.appendChild(aLabel);
  aWrap.appendChild(selectWithFlowers('relFrom', insights.flowers, 'Choose a flower'));
  var bWrap = el('div', 'field');
  var bLabel = el('label', null, 'To specimen');
  bLabel.setAttribute('for', 'relTo');
  bWrap.appendChild(bLabel);
  bWrap.appendChild(selectWithFlowers('relTo', insights.flowers, 'Choose another flower'));
  var tWrap = el('div', 'field');
  var tLabel = el('label', null, 'Relationship');
  tLabel.setAttribute('for', 'relType');
  var type = el('select');
  type.id = 'relType';
  ['supports', 'shelters', 'competes with', 'feeds', 'signals to', 'depends on'].forEach(function (value) {
    var option = el('option', null, value);
    option.value = value;
    type.appendChild(option);
  });
  tWrap.appendChild(tLabel);
  tWrap.appendChild(type);
  var nWrap = el('div', 'field');
  var nLabel = el('label', null, 'Notes');
  nLabel.setAttribute('for', 'relNotes');
  var notes = el('input');
  notes.type = 'text';
  notes.id = 'relNotes';
  notes.placeholder = 'What have keepers observed?';
  nWrap.appendChild(nLabel);
  nWrap.appendChild(notes);
  grid.appendChild(aWrap);
  grid.appendChild(bWrap);
  grid.appendChild(tWrap);
  grid.appendChild(nWrap);
  form.appendChild(grid);
  var submit = el('button', 'btn primary', 'Add to the ledger');
  submit.type = 'submit';
  form.appendChild(submit);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var from = $('relFrom').value,
      to = $('relTo').value;
    if (!from || !to || from === to) {
      toast('Choose two different specimens.');
      return;
    }
    state.relationships.push({
      id: nextRecordId('rel', state.relationships),
      worldId: state.activeWorldId,
      fromFlowerId: from,
      toFlowerId: to,
      type: $('relType').value,
      notes: $('relNotes').value.trim(),
      createdAt: new Date().toISOString(),
    });
    save();
    renderWorld();
    toast('Relationship added to the ecology ledger.');
  });
  panel.appendChild(form);
  var ledger = el('div', 'relationship-ledger'),
    relations = state.relationships.filter(function (rel) {
      return rel.worldId === state.activeWorldId;
    });
  if (!relations.length)
    ledger.appendChild(
      el('p', 'world-note', 'No specimen-to-specimen relationships have been recorded yet.'),
    );
  relations.forEach(function (rel) {
    var from = getFlower(rel.fromFlowerId),
      to = getFlower(rel.toFlowerId);
    if (!from || !to) return;
    var row = el('div', 'relationship-row');
    row.appendChild(el('strong', null, from.name));
    row.appendChild(el('span', null, rel.type));
    row.appendChild(el('strong', null, to.name));
    if (rel.notes) row.appendChild(el('small', null, rel.notes));
    ledger.appendChild(row);
  });
  panel.appendChild(ledger);
}
function renderExpeditionsView(panel, insights) {
  var heading = el('div', 'section-heading');
  var copy = el('div');
  copy.appendChild(el('span', 'crumb', 'Field work'));
  copy.appendChild(el('h3', 'serif', 'Expedition journal'));
  heading.appendChild(copy);
  panel.appendChild(heading);
  var form = el('form', 'expedition-form');
  var grid = el('div', 'grid2');
  [
    ['expName', 'Expedition name', 'e.g. Survey of the Glasswater Fen'],
    ['expRegion', 'Region', 'e.g. Glasswater Fen'],
    ['expNotes', 'Field notes', 'Purpose, route, or discoveries'],
  ].forEach(function (item) {
    var wrap = el('div', 'field' + (item[0] === 'expNotes' ? ' full' : ''));
    var label = el('label', null, item[1]);
    label.setAttribute('for', item[0]);
    var input = el('input');
    input.type = 'text';
    input.id = item[0];
    input.placeholder = item[2];
    if (item[0] === 'expName') input.required = true;
    wrap.appendChild(label);
    wrap.appendChild(input);
    grid.appendChild(wrap);
  });
  var specimenWrap = el('div', 'field full');
  var specimenLabel = el('label', null, 'First documented specimen');
  specimenLabel.setAttribute('for', 'expFlower');
  specimenWrap.appendChild(specimenLabel);
  specimenWrap.appendChild(selectWithFlowers('expFlower', insights.flowers, 'No specimen yet'));
  grid.appendChild(specimenWrap);
  form.appendChild(grid);
  var button = el('button', 'btn primary', 'Begin expedition');
  button.type = 'submit';
  form.appendChild(button);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var name = $('expName').value.trim();
    if (!name) return;
    var flowerId = $('expFlower').value,
      now = new Date().toISOString();
    var expedition = {
      id: nextRecordId('exp', state.expeditions),
      worldId: state.activeWorldId,
      name: name,
      region: $('expRegion').value.trim(),
      notes: $('expNotes').value.trim(),
      status: 'active',
      flowerIds: flowerId ? [flowerId] : [],
      createdAt: now,
      updatedAt: now,
    };
    state.expeditions.push(expedition);
    if (flowerId) {
      var flower = getFlower(flowerId);
      flower.expeditionIds = [...(flower.expeditionIds || []), expedition.id];
    }
    save();
    renderWorld();
    toast('Expedition added to the field journal.');
  });
  panel.appendChild(form);
  var journal = el('div', 'expedition-journal'),
    expeditions = state.expeditions.filter(function (item) {
      return item.worldId === state.activeWorldId;
    });
  if (!expeditions.length)
    journal.appendChild(
      el('p', 'world-note', 'No expeditions yet. Begin one to connect field notes and discoveries.'),
    );
  expeditions
    .slice()
    .reverse()
    .forEach(function (expedition) {
      var card = el('section', 'expedition-card');
      var top = el('div');
      top.appendChild(el('span', 'crumb', expedition.status));
      top.appendChild(el('h3', 'serif', expedition.name));
      card.appendChild(top);
      card.appendChild(
        el(
          'p',
          null,
          [expedition.region, expedition.notes].filter(Boolean).join(' — ') || 'Open field journal',
        ),
      );
      var specimens = expedition.flowerIds.map(getFlower).filter(Boolean);
      if (specimens.length)
        card.appendChild(
          el(
            'small',
            null,
            'Specimens: ' +
              specimens
                .map(function (f) {
                  return f.name;
                })
                .join(', '),
          ),
        );
      var done = el(
        'button',
        'btn quiet',
        expedition.status === 'complete' ? 'Reopen expedition' : 'Mark complete',
      );
      done.type = 'button';
      done.addEventListener('click', function () {
        expedition.status = expedition.status === 'complete' ? 'active' : 'complete';
        expedition.updatedAt = new Date().toISOString();
        save();
        renderWorld();
      });
      card.appendChild(done);
      journal.appendChild(card);
    });
  panel.appendChild(journal);
}
function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, function (char) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}
function downloadText(filename, text, type) {
  var blob = new Blob([text], { type: type || 'text/plain' }),
    url = URL.createObjectURL(blob),
    a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
}
function publicationHtml(world, flowers) {
  var plates = flowers
    .map(function (flower) {
      var canvas = document.createElement('canvas');
      canvas.width = 720;
      canvas.height = 920;
      renderFlower(canvas, normalizeArt(flower), {
        labels: true,
        plateNo: flower.plate,
        name: flower.name,
        caption: plateCaption(flower),
        quality: 'full',
      });
      return (
        '<article><img alt="Botanical plate of ' +
        escapeHtml(flower.name) +
        '" src="' +
        canvas.toDataURL('image/png') +
        '"><div><p class="plate">Plate ' +
        flower.plate +
        '</p><h2>' +
        escapeHtml(flower.name) +
        '</h2><p class="latin">' +
        escapeHtml([flower.genus, flower.family].filter(Boolean).join(' · ')) +
        '</p><p>' +
        escapeHtml(flower.description) +
        '</p><dl><dt>Region</dt><dd>' +
        escapeHtml(flower.region || 'Uncharted') +
        '</dd><dt>Biome</dt><dd>' +
        escapeHtml(flower.biome || 'Unrecorded') +
        '</dd><dt>Bloom</dt><dd>' +
        escapeHtml(flower.bloom || 'Unrecorded') +
        '</dd><dt>Ecology</dt><dd>' +
        escapeHtml(flower.ecologyRole || 'Unrecorded') +
        '</dd></dl></div></article>'
      );
    })
    .join('');
  return (
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>' +
    escapeHtml(state.publication.title) +
    '</title><style>body{margin:0;color:#2b3529;background:#e7e9dc;font:17px/1.55 Georgia,serif}header,article{max-width:980px;margin:28px auto;background:#f4f2e6;padding:42px;box-sizing:border-box}header{text-align:center;border:8px double #a98b3f}h1{font-size:3rem;margin:.2em}.subtitle,.latin,.plate{color:#5c6657}article{display:grid;grid-template-columns:1fr 1fr;gap:38px;break-after:page}img{width:100%;height:auto}h2{font-size:2rem;font-style:italic}dl{display:grid;grid-template-columns:auto 1fr;gap:6px 14px}dt{text-transform:uppercase;font:700 11px Arial;letter-spacing:.14em}dd{margin:0}@media(max-width:700px){article{grid-template-columns:1fr;padding:20px}header{margin:0}}@media print{body{background:white}header,article{margin:0 auto;box-shadow:none}}</style></head><body><header><p>A field guide to</p><h1>' +
    escapeHtml(state.publication.title) +
    '</h1><p class="subtitle">' +
    escapeHtml(state.publication.subtitle) +
    '</p><p>' +
    escapeHtml(world.name) +
    ' · ' +
    flowers.length +
    ' specimens</p><p>' +
    escapeHtml(state.publication.curator ? 'Kept by ' + state.publication.curator : '') +
    '</p></header>' +
    plates +
    '</body></html>'
  );
}
function renderPublishView(panel, insights) {
  var heading = el('div', 'section-heading');
  var copy = el('div');
  copy.appendChild(el('span', 'crumb', 'Publication desk'));
  copy.appendChild(el('h3', 'serif', 'Make a field guide'));
  heading.appendChild(copy);
  panel.appendChild(heading);
  var form = el('form', 'publication-form');
  var grid = el('div', 'grid2');
  [
    ['pubTitle', 'Volume title', state.publication.title],
    ['pubSubtitle', 'Subtitle', state.publication.subtitle],
    ['pubCurator', 'Keeper or curator', state.publication.curator],
  ].forEach(function (item) {
    var wrap = el('div', 'field' + (item[0] === 'pubCurator' ? ' full' : ''));
    var label = el('label', null, item[1]);
    label.setAttribute('for', item[0]);
    var input = el('input');
    input.type = 'text';
    input.id = item[0];
    input.value = item[2] || '';
    wrap.appendChild(label);
    wrap.appendChild(input);
    grid.appendChild(wrap);
  });
  form.appendChild(grid);
  var actions = el('div', 'publication-actions');
  var saveMeta = el('button', 'btn quiet', 'Save publication notes');
  saveMeta.type = 'submit';
  var guide = el('button', 'btn gold', 'Download printable field guide');
  guide.type = 'button';
  guide.disabled = !insights.flowers.length;
  var bundle = el('button', 'btn quiet', 'Download this world');
  bundle.type = 'button';
  actions.appendChild(saveMeta);
  actions.appendChild(guide);
  actions.appendChild(bundle);
  form.appendChild(actions);
  form.addEventListener('submit', function (event) {
    event.preventDefault();
    state.publication = {
      title: $('pubTitle').value.trim() || 'The Flower Index',
      subtitle: $('pubSubtitle').value.trim() || 'A living field guide',
      curator: $('pubCurator').value.trim(),
      notes: state.publication.notes || '',
    };
    save();
    toast('Publication notes saved.');
  });
  guide.addEventListener('click', function () {
    form.requestSubmit();
    var world = activeWorld(),
      slug =
        world.name
          .toLocaleLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '') || 'world';
    downloadText('flower-index-' + slug + '.html', publicationHtml(world, insights.flowers), 'text/html');
    toast('Printable field guide downloaded.');
  });
  bundle.addEventListener('click', function () {
    var world = activeWorld(),
      ids = new Set(
        insights.flowers.map(function (f) {
          return f.id;
        }),
      );
    var subset = deepClone(state);
    subset.worlds = [world];
    subset.activeWorldId = world.id;
    subset.flowers = insights.flowers;
    subset.relationships = state.relationships.filter(function (rel) {
      return rel.worldId === world.id && ids.has(rel.fromFlowerId) && ids.has(rel.toFlowerId);
    });
    subset.expeditions = state.expeditions.filter(function (exp) {
      return exp.worldId === world.id;
    });
    downloadText(
      'flower-index-world-' + new Date().toISOString().slice(0, 10) + '.json',
      serializeBackup(subset),
      'application/json',
    );
    toast('World bundle downloaded.');
  });
  panel.appendChild(form);
  var preview = el('div', 'publication-preview');
  preview.appendChild(el('span', 'crumb', 'Preview'));
  preview.appendChild(el('h3', 'serif', state.publication.title));
  preview.appendChild(el('p', null, state.publication.subtitle));
  preview.appendChild(
    el(
      'p',
      null,
      activeWorld().name +
        ' · ' +
        insights.flowers.length +
        ' illustrated plate' +
        (insights.flowers.length === 1 ? '' : 's'),
    ),
  );
  panel.appendChild(preview);
}
function renderWorld() {
  var world = activeWorld();
  if (!world) return;
  var select = $('worldSelect');
  select.innerHTML = '';
  state.worlds.forEach(function (item) {
    var option = el('option', null, item.name);
    option.value = item.id;
    option.selected = item.id === world.id;
    select.appendChild(option);
  });
  $('worldTitle').textContent = world.name;
  $('worldLede').textContent =
    [world.description, world.climate].filter(Boolean).join(' · ') ||
    'Explore how every specimen belongs to a place, season, lineage, and living system.';
  var view = state.settings.worldView || 'garden',
    activeViewButton = null;
  document.querySelectorAll('[data-world-view]').forEach(function (button) {
    var active = button.dataset.worldView === view;
    button.classList.toggle('active', active);
    button.setAttribute('aria-current', active ? 'page' : 'false');
    if (active) activeViewButton = button;
  });
  if (activeViewButton)
    requestAnimationFrame(function () {
      activeViewButton.scrollIntoView({ block: 'nearest', inline: 'center' });
    });
  var panel = $('worldPanel');
  panel.innerHTML = '';
  var insights = getWorldInsights(state, world.id);
  if (view === 'garden') renderGardenView(panel, insights);
  if (view === 'atlas') renderAtlasView(panel, insights);
  if (view === 'calendar') renderCalendarView(panel, insights);
  if (view === 'lineage') renderLineageView(panel, insights);
  if (view === 'ecology') renderEcologyView(panel, insights);
  if (view === 'expeditions') renderExpeditionsView(panel, insights);
  if (view === 'publish') renderPublishView(panel, insights);
}
$('btnWorld').addEventListener('click', function () {
  renderWorld();
  show('world', 'worldTitle');
});
$('btnWorldBack').addEventListener('click', function () {
  renderSpread(false);
  show('book');
});
$('worldSelect').addEventListener('change', function () {
  state.activeWorldId = this.value;
  save();
  renderWorld();
});
document.querySelectorAll('[data-world-view]').forEach(function (button) {
  button.addEventListener('click', function () {
    state.settings.worldView = this.dataset.worldView;
    save();
    renderWorld();
  });
});
var editingWorldId = null;
function openWorldDialog(world) {
  editingWorldId = world ? world.id : null;
  $('worldDialogTitle').textContent = world ? 'Edit ' + world.name : 'Create a world';
  $('wName').value = world ? world.name : '';
  $('wDescription').value = world ? world.description : '';
  $('wClimate').value = world ? world.climate : '';
  openModal('worldDialog', world ? $('btnWorldEdit') : $('btnWorldNew'));
}
$('btnWorldNew').addEventListener('click', function () {
  openWorldDialog(null);
});
$('btnWorldEdit').addEventListener('click', function () {
  openWorldDialog(activeWorld());
});
$('btnWorldDialogClose').addEventListener('click', function () {
  closeModal('worldDialog');
});
$('btnWorldDialogCancel').addEventListener('click', function () {
  closeModal('worldDialog');
});
$('worldForm').addEventListener('submit', function (event) {
  event.preventDefault();
  var name = $('wName').value.trim();
  if (!name) {
    $('wName').focus();
    return;
  }
  var now = new Date().toISOString(),
    world = editingWorldId
      ? state.worlds.find(function (item) {
          return item.id === editingWorldId;
        })
      : createDefaultWorld(now);
  world.name = name;
  world.description = $('wDescription').value.trim();
  world.climate = $('wClimate').value.trim();
  world.updatedAt = now;
  if (!editingWorldId) {
    world.id = nextRecordId('world', state.worlds);
    world.createdAt = now;
    state.worlds.push(world);
    state.activeWorldId = world.id;
  }
  save();
  closeModal('worldDialog');
  renderWorld();
  toast(editingWorldId ? 'World notes updated.' : 'A new world is ready to explore.');
});
function openCrossDialog(preselected) {
  var flowers = worldFlowers();
  if (flowers.length < 2) {
    toast('This world needs at least two flowers to cross-pollinate.');
    return;
  }
  var a = $('crossParentA'),
    b = $('crossParentB');
  a.innerHTML = '';
  b.innerHTML = '';
  flowers.forEach(function (flower, index) {
    [a, b].forEach(function (select) {
      var option = el('option', null, flower.name);
      option.value = flower.id;
      select.appendChild(option);
    });
    if (flower.id === preselected) a.value = flower.id;
    if (index === 1 && !preselected) b.value = flower.id;
  });
  if (preselected) {
    var other = flowers.find(function (flower) {
      return flower.id !== preselected;
    });
    if (other) b.value = other.id;
  }
  $('crossName').value = '';
  openModal('crossDialog', preselected ? $('btnDetailCross') : document.activeElement);
}
$('btnCrossClose').addEventListener('click', function () {
  closeModal('crossDialog');
});
$('btnCrossCancel').addEventListener('click', function () {
  closeModal('crossDialog');
});
$('crossForm').addEventListener('submit', function (event) {
  event.preventDefault();
  var first = getFlower($('crossParentA').value),
    second = getFlower($('crossParentB').value);
  try {
    var hybrid = createHybrid(first, second, {
      name: $('crossName').value.trim(),
      worldId: state.activeWorldId,
    });
    hybrid.id = nextRecordId('fl', state.flowers);
    hybrid.plate = nextPlateNumber();
    state.flowers.push(hybrid);
    save();
    closeModal('crossDialog');
    refreshCover();
    openDetail(hybrid.id);
    toast('A new hybrid branch has been cultivated.');
  } catch (error) {
    toast(error.message);
  }
});

/* ================= FORM ================= */
var draft = null;
var draftBaseline = '',
  draftSavedSnapshot = '',
  draftTimer = null,
  formReturnScreen = 'book';
var REQUIRED = [
  ['name', 'Give your flower a name.'],
  ['colors', 'What colors are its petals?'],
  ['desc', 'Every indexed flower needs a description.'],
];
var FIELD_IDS = { name: 'fName', colors: 'fColors', desc: 'fDesc' };
function fieldsFromForm() {
  return {
    name: $('fName').value.trim(),
    colors: $('fColors').value.trim(),
    worldId: $('fWorld').value || state.activeWorldId,
    region: $('fRegion').value.trim(),
    biome: $('fBiome').value.trim(),
    habitat: $('fHabitat').value.trim(),
    lifespan: $('fLifespan').value.trim(),
    bloom: $('fBloom').value.trim(),
    height: $('fHeight').value.trim(),
    bloomMonths: normalizeMonths([], $('fBloomMonths').value.trim()),
    sun: $('fSun').value.trim(),
    water: $('fWater').value.trim(),
    pollinators: $('fPollinators').value.trim(),
    description: $('fDesc').value.trim(),
    sci: $('fSci').value.trim(),
    rarity: $('fRarity').value,
    fragrance: $('fFragrance').value.trim(),
    meaning: $('fMeaning').value.trim(),
    magic: $('fMagic').value.trim(),
    origin: $('fOrigin').value.trim(),
    care: $('fCare').value.trim(),
    family: $('fFamily').value.trim(),
    genus: $('fGenus').value.trim(),
    ecologyRole: $('fEcologyRole').value.trim(),
    taxonomyNotes: $('fTaxonomyNotes').value.trim(),
    tags: $('fTags')
      .value.split(',')
      .map(function (tag) {
        return tag.trim();
      })
      .filter(Boolean),
    favorite: $('fFavorite').checked,
  };
}
function populateWorldField(selectedId) {
  var select = $('fWorld');
  select.innerHTML = '';
  state.worlds.forEach(function (world) {
    var option = el('option', null, world.name);
    option.value = world.id;
    option.selected = world.id === (selectedId || state.activeWorldId);
    select.appendChild(option);
  });
}
function formFill(f) {
  f = f || {};
  populateWorldField(f.worldId || state.activeWorldId);
  $('fName').value = f.name || '';
  $('fColors').value = f.colors || '';
  $('fRegion').value = f.region || '';
  $('fBiome').value = f.biome || '';
  $('fHabitat').value = f.habitat || '';
  $('fLifespan').value = f.lifespan || '';
  $('fBloom').value = f.bloom || '';
  $('fHeight').value = f.height || '';
  $('fBloomMonths').value = (f.bloomMonths || [])
    .map(function (month) {
      return MONTH_NAMES[month - 1];
    })
    .join(', ');
  $('fSun').value = f.sun || '';
  $('fWater').value = f.water || '';
  $('fPollinators').value = f.pollinators || '';
  $('fDesc').value = f.description || '';
  $('fSci').value = f.sci || '';
  $('fRarity').value = f.rarity || '';
  $('fFragrance').value = f.fragrance || '';
  $('fMeaning').value = f.meaning || '';
  $('fMagic').value = f.magic || '';
  $('fOrigin').value = f.origin || '';
  $('fCare').value = f.care || '';
  $('fFamily').value = f.family || '';
  $('fGenus').value = f.genus || '';
  $('fEcologyRole').value = f.ecologyRole || '';
  $('fTaxonomyNotes').value = f.taxonomyNotes || '';
  $('fTags').value = f && f.tags ? f.tags.join(', ') : '';
  $('fFavorite').checked = !!(f && f.favorite);
  updateWordCount();
  clearInvalid();
}
function clearInvalid() {
  Array.prototype.forEach.call(document.querySelectorAll('.field.invalid'), function (n) {
    n.classList.remove('invalid');
    var input = n.querySelector('input,textarea,select');
    if (input) input.removeAttribute('aria-invalid');
    var he = n.querySelector('.hint-error');
    if (he) he.textContent = '';
  });
}
function setFieldError(key, message) {
  var wrap = document.querySelector('.field[data-field="' + key + '"]'),
    input = $(FIELD_IDS[key]);
  if (!wrap || !input) return;
  wrap.classList.toggle('invalid', !!message);
  if (message) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  var hint = wrap.querySelector('.hint-error');
  if (hint) hint.textContent = message || '';
}
function updateWordCount() {
  var w = $('fDesc').value.trim().split(/\s+/).filter(Boolean).length;
  $('wordCount').textContent = w + (w === 1 ? ' word' : ' words') + ' — no limit';
}
$('fDesc').addEventListener('input', updateWordCount);
function setDraftStatus(message) {
  $('draftStatus').textContent = message;
}
function draftSnapshot() {
  return draft ? JSON.stringify({ fields: fieldsFromForm(), art: draft.art || null }) : '';
}
function draftIsDirty() {
  return !!draft && draftSnapshot() !== draftBaseline;
}
function draftHasUnsavedChanges() {
  return !!draft && draftSnapshot() !== draftSavedSnapshot;
}
function draftHasMeaningfulContent() {
  var fields = fieldsFromForm();
  return Object.keys(fields).some(function (key) {
    if (key === 'worldId') return false;
    var value = fields[key];
    return Array.isArray(value) ? value.length > 0 : typeof value === 'boolean' ? value : !!value;
  });
}
function draftNeedsDiscardConfirmation() {
  return draftIsDirty() || (!!draft && !draft.id && draftHasMeaningfulContent());
}
function persistDraft() {
  if (!draft) return false;
  try {
    saveDraft(window.localStorage, draft);
    draftSavedSnapshot = draftSnapshot();
    return true;
  } catch {
    return false;
  }
}
function queueDraftSave() {
  if (!draft) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(function () {
    if (!draft) return;
    draft.fields = fieldsFromForm();
    if (persistDraft())
      setDraftStatus(
        'Draft saved in this browser at ' +
          new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }),
      );
    else setDraftStatus('Draft could not be saved in this browser.');
  }, 280);
}
function prepareDraft(saved) {
  draft = saved;
  formFill(saved.fields || null);
  draftBaseline = draftSnapshot();
  draftSavedSnapshot = draftBaseline;
  $('formCrumb').textContent = saved.id ? 'Editing plate no. ' + saved.plate : 'New entry';
  $('formTitle').textContent =
    saved.id && saved.fields ? 'Field notes — ' + saved.fields.name : 'Field notes for a new flower';
  $('btnFormSubmit').textContent = saved.id ? 'Continue to the illustration →' : 'Grow the illustration →';
  setDraftStatus(
    saved.savedAt
      ? 'Recovered a draft saved ' + new Date(saved.savedAt).toLocaleString() + '.'
      : 'Drafts are saved in this browser as you type.',
  );
  show('form', 'fName');
}
function openFormFromSavedDraft() {
  var saved = loadDraft(window.localStorage);
  if (!saved) {
    toast('There is no unfinished flower to continue.');
    return;
  }
  if (saved.id && !getFlower(saved.id)) saved.id = null;
  prepareDraft(saved);
}
function openForm(id, options) {
  if (['book', 'library', 'world', 'detail'].includes(currentScreen)) formReturnScreen = currentScreen;
  else formReturnScreen = 'book';
  if (id) {
    var f = getFlower(id);
    if (!f) return;
    prepareDraft({ id: f.id, plate: f.plate, fields: deepClone(f), art: deepClone(normalizeArt(f)) });
  } else {
    var saved = loadDraft(window.localStorage);
    if (saved && !(options && options.fresh)) {
      openFormFromSavedDraft();
      toast('Your unfinished flower is ready to continue.');
      return;
    }
    prepareDraft({ id: null, plate: null, fields: {}, art: null });
  }
}
$('btnFormCancel').addEventListener('click', function () {
  function leave() {
    clearDraft(window.localStorage);
    draft = null;
    refreshCover();
    if (formReturnScreen === 'detail' && detailId) {
      openDetail(detailId);
      return;
    }
    if (formReturnScreen === 'world') {
      renderWorld();
      show('world', 'worldTitle');
      return;
    }
    if (formReturnScreen === 'library') {
      renderLibrary();
      show('library');
      return;
    }
    renderSpread(false);
    show('book');
  }
  if (draftNeedsDiscardConfirmation())
    confirmAction({
      title: 'Discard this draft?',
      message: 'Your field notes and unsaved illustration changes will be removed from this browser.',
      confirmLabel: 'Discard draft',
      trigger: this,
      onConfirm: leave,
    });
  else leave();
});
$('flowerForm').addEventListener('input', function (e) {
  if (e.target.id === 'fDesc') updateWordCount();
  var required = Object.keys(FIELD_IDS).find(function (key) {
    return FIELD_IDS[key] === e.target.id;
  });
  if (required)
    setFieldError(
      required,
      e.target.value.trim()
        ? ''
        : REQUIRED.find(function (r) {
            return r[0] === required;
          })[1],
    );
  queueDraftSave();
});
$('flowerForm').addEventListener('change', queueDraftSave);
$('btnInspireForm').addEventListener('click', function () {
  var ideas = [
    {
      name: 'Moonlace Bellrose',
      colors: 'silver blue fading to violet tips',
      desc: 'Three translucent rings of bell-shaped petals curl around a warm gold center. Fine luminous veins run to the tips, above a slender indigo stem with heart-shaped leaves.',
      habitat: 'misty mountain cliffs',
      bloom: 'during full moons',
      tags: ['moonlit', 'alpine'],
    },
    {
      name: 'Emberglass Poppy',
      colors: 'smoky coral with a black cherry center',
      desc: 'Wide tissue-thin petals overlap like panes of colored glass. Their ruffled edges catch pinpricks of copper light above blue-green serrated leaves.',
      habitat: 'warm volcanic gardens',
      bloom: 'at the first summer thunderstorm',
      tags: ['warm', 'stormborn'],
    },
    {
      name: 'Tidewhisper Starwort',
      colors: 'seafoam green striped with pearl',
      desc: 'Eight narrow star petals twist around a soft pink pompom center. The flower bends gently as if moved by a tide, with two lance-shaped leaves on a pale curved stem.',
      habitat: 'hidden salt marshes',
      bloom: 'on the lowest tides',
      tags: ['coastal', 'quiet'],
    },
  ];
  var idea = ideas[Math.floor(Math.random() * ideas.length)];
  formFill(Object.assign({}, fieldsFromForm(), idea));
  queueDraftSave();
  toast('A starting idea has been added. Make it yours.');
});
$('flowerForm').addEventListener('submit', function (e) {
  e.preventDefault();
  clearInvalid();
  var vals = fieldsFromForm(),
    firstBad = null;
  REQUIRED.forEach(function (r) {
    var key = r[0] === 'desc' ? 'description' : r[0];
    if (!vals[key]) {
      var input = $(FIELD_IDS[r[0]]);
      setFieldError(r[0], r[1]);
      if (!firstBad) firstBad = input;
    }
  });
  if (firstBad) {
    firstBad.scrollIntoView({ block: 'center' });
    firstBad.focus();
    toast('A few required fields are still empty.');
    return;
  }
  ['parentIds', 'generation', 'provenance', 'genome', 'expeditionIds'].forEach(function (key) {
    if (draft.fields && draft.fields[key] !== null && draft.fields[key] !== undefined)
      vals[key] = deepClone(draft.fields[key]);
  });
  draft.fields = vals;
  if (!draft.art) draft.art = interpret(vals);
  if (!persistDraft()) setDraftStatus('Draft could not be saved, but you can continue and try again.');
  openStudio();
});

/* ================= STUDIO ================= */
var CONTROLS = [
  {
    g: 'View & scale',
    items: [
      {
        k: 'view.elev',
        l: 'Turn toward you',
        t: 'range',
        min: 20,
        max: 90,
        step: 1,
        fmt: function (v) {
          return v >= 85 ? 'face-on' : v <= 30 ? 'side-on' : v + '°';
        },
      },
      { k: 'view.spin', l: 'Spin', t: 'range', min: 0, max: 360, step: 2, unit: '°' },
      { k: 'view.scale', l: 'Bloom size', t: 'range', min: 0.6, max: 1.6, step: 0.02 },
      { k: 'blooms', l: 'Blooms on the stem', t: 'range', min: 1, max: 3, step: 1 },
    ],
  },
  {
    g: 'Petals',
    open: true,
    items: [
      { k: 'petals', l: 'Petals per ring', t: 'range', min: 3, max: 28, step: 1 },
      { k: 'rings', l: 'Rings of petals', t: 'range', min: 1, max: 4, step: 1 },
      {
        k: 'shape',
        l: 'Petal shape',
        t: 'select',
        opts: [
          ['rounded', 'Rounded'],
          ['oval', 'Oval'],
          ['pointed', 'Pointed'],
          ['star', 'Star'],
          ['needle', 'Thread / spider'],
          ['heart', 'Heart-tipped'],
          ['bell', 'Bell / trumpet'],
          ['cup', 'Cupped'],
          ['orchid', 'Orchid lip'],
        ],
      },
      {
        k: 'edge',
        l: 'Petal edge',
        t: 'select',
        opts: [
          ['smooth', 'Smooth'],
          ['frilled', 'Frilled'],
          ['serrated', 'Serrated'],
          ['fringed', 'Fringed'],
        ],
      },
      { k: 'edgeAmt', l: 'Edge strength', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'len', l: 'Petal length', t: 'range', min: 50, max: 170, step: 1 },
      { k: 'wide', l: 'Petal width', t: 'range', min: 40, max: 200, step: 1 },
      { k: 'open', l: 'How open', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'curl', l: 'Tip curl', t: 'range', min: -100, max: 100, step: 1 },
      { k: 'cup', l: 'Cupping', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'twist', l: 'Twist', t: 'range', min: -80, max: 80, step: 1 },
    ],
  },
  {
    g: 'Centre',
    items: [
      {
        k: 'center.type',
        l: 'Centre',
        t: 'select',
        opts: [
          ['disc', 'Seeded disc'],
          ['burst', 'Stamen burst'],
          ['rings', 'Ringed button'],
          ['pompom', 'Pompom'],
        ],
      },
      { k: 'center.size', l: 'Centre size', t: 'range', min: 10, max: 100, step: 1 },
    ],
  },
  {
    g: 'Stem & leaves',
    items: [
      { k: 'stem.height', l: 'Stem height', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'stem.thick', l: 'Stem thickness', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'stem.curve', l: 'Stem curve', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'stem.thorns', l: 'Thorns', t: 'check' },
      { k: 'leaves.count', l: 'Leaves', t: 'range', min: 0, max: 5, step: 1 },
      {
        k: 'leaves.shape',
        l: 'Leaf shape',
        t: 'select',
        opts: [
          ['broad', 'Broad'],
          ['narrow', 'Narrow'],
          ['heart', 'Heart'],
          ['lance', 'Lance'],
        ],
      },
      { k: 'leaves.size', l: 'Leaf size', t: 'range', min: 10, max: 100, step: 1 },
      { k: 'leaves.serrate', l: 'Toothed leaf edges', t: 'check' },
    ],
  },
  {
    g: 'Colour & finish',
    open: true,
    items: [
      { k: 'palette.base', l: 'Petal base', t: 'color' },
      { k: 'palette.tip', l: 'Petal tip', t: 'color' },
      { k: 'palette.center', l: 'Centre', t: 'color' },
      { k: 'palette.leaf', l: 'Leaf & stem', t: 'color' },
      {
        k: 'pattern',
        l: 'Markings',
        t: 'select',
        opts: [
          ['none', 'None'],
          ['veins', 'Veins'],
          ['spots', 'Spots'],
          ['stripes', 'Stripes'],
          ['edged', 'Edged / picotee'],
        ],
      },
      { k: 'patAmt', l: 'Marking strength', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'palette.vein', l: 'Marking colour', t: 'color' },
      { k: 'finish.gloss', l: 'Gloss', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'finish.trans', l: 'Translucency', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'finish.velvet', l: 'Velvet bloom', t: 'range', min: 0, max: 100, step: 1 },
      { k: 'glow', l: 'It glows', t: 'check' },
      { k: 'sparkle', l: 'Sparkles', t: 'check' },
    ],
  },
  {
    g: 'Plate & labels',
    items: [
      { k: 'habTint', l: 'Backdrop wash', t: 'color' },
      { k: 'showLabels', l: 'Show labels', t: 'check' },
      { k: 'labels.petals', l: 'Petal label', t: 'text' },
      { k: 'labels.center', l: 'Centre label', t: 'text' },
      { k: 'labels.leaf', l: 'Leaf label', t: 'text' },
      { k: 'labels.stem', l: 'Stem label', t: 'text' },
    ],
  },
];
var ctlNodes = [];
var artHistory = [],
  artFuture = [],
  initialArt = null,
  historyStamp = { key: '', time: 0 };
function updateHistoryButtons() {
  $('btnUndo').disabled = !artHistory.length;
  $('btnRedo').disabled = !artFuture.length;
}
function recordArtChange(key) {
  var now = Date.now();
  if (historyStamp.key !== key || now - historyStamp.time > 350) {
    artHistory.push(deepClone(draft.art));
    if (artHistory.length > 80) artHistory.shift();
    artFuture = [];
  }
  historyStamp = { key: key, time: now };
  updateHistoryButtons();
}
function applyArtSnapshot(snapshot) {
  draft.art = deepClone(snapshot);
  syncControls();
  renderChips();
  schedulePaint(true);
  persistDraft();
}
function buildControls() {
  var host = $('studioControls');
  host.innerHTML = '';
  ctlNodes = [];
  var top = el('div');
  top.style.display = 'flex';
  top.style.flexDirection = 'column';
  top.style.gap = '10px';
  var bRe = el('button', 'btn quiet', 'Regrow a new version');
  bRe.type = 'button';
  var bRd = el('button', 'btn quiet', 'Re-read my description');
  bRd.type = 'button';
  bRe.addEventListener('click', function () {
    recordArtChange('regrow');
    draft.art = interpret(draft.fields);
    syncControls();
    paintStudio();
    renderChips();
    persistDraft();
    toast('Regrown from a new seed.');
  });
  bRd.addEventListener('click', function () {
    recordArtChange('reread');
    draft.art = interpret(draft.fields, draft.art.seed);
    syncControls();
    paintStudio();
    renderChips();
    persistDraft();
    toast('The artist re-read your description.');
  });
  top.appendChild(bRe);
  top.appendChild(bRd);
  host.appendChild(top);

  CONTROLS.forEach(function (group) {
    var d = el('details', 'grp');
    if (group.open) d.open = true;
    var s = el('summary', null, group.g);
    d.appendChild(s);
    var body = el('div', 'grp-body');
    group.items.forEach(function (it) {
      var wrap = el('div', 'ctl' + (it.t === 'color' ? ' color' : '') + (it.t === 'check' ? ' check' : ''));
      var input,
        valSpan = null;
      var id = 'ctl_' + it.k.replace(/\./g, '_');
      if (it.t === 'check') {
        input = el('input');
        input.type = 'checkbox';
        input.id = id;
        var lab = el('label', null, it.l);
        lab.setAttribute('for', id);
        wrap.appendChild(input);
        wrap.appendChild(lab);
      } else if (it.t === 'color') {
        var lab2 = el('label', null, it.l);
        lab2.setAttribute('for', id);
        input = el('input');
        input.type = 'color';
        input.id = id;
        wrap.appendChild(lab2);
        wrap.appendChild(input);
      } else if (it.t === 'select') {
        var lab3 = el('label', null, it.l);
        lab3.setAttribute('for', id);
        input = el('select');
        input.id = id;
        it.opts.forEach(function (o) {
          var op = el('option', null, o[1]);
          op.value = o[0];
          input.appendChild(op);
        });
        wrap.appendChild(lab3);
        wrap.appendChild(input);
      } else if (it.t === 'text') {
        var lab4 = el('label', null, it.l);
        lab4.setAttribute('for', id);
        input = el('input');
        input.type = 'text';
        input.id = id;
        wrap.appendChild(lab4);
        wrap.appendChild(input);
      } else {
        var lab5 = el('label');
        lab5.setAttribute('for', id);
        lab5.appendChild(document.createTextNode(it.l));
        valSpan = el('span', 'val');
        lab5.appendChild(valSpan);
        input = el('input');
        input.type = 'range';
        input.id = id;
        input.min = it.min;
        input.max = it.max;
        input.step = it.step;
        wrap.appendChild(lab5);
        wrap.appendChild(input);
      }
      input.addEventListener('input', function () {
        recordArtChange(it.k);
        var v;
        if (it.t === 'check') v = input.checked;
        else if (it.t === 'range') v = parseFloat(input.value);
        else v = input.value;
        setPath(draft.art, it.k, v);
        if (valSpan) valSpan.textContent = it.fmt ? it.fmt(v) : v + (it.unit || '');
        schedulePaint();
        persistDraft();
      });
      body.appendChild(wrap);
      ctlNodes.push({ it: it, input: input, val: valSpan });
    });
    d.appendChild(body);
    host.appendChild(d);
  });
}
function syncControls() {
  ctlNodes.forEach(function (c) {
    var v = getPath(draft.art, c.it.k);
    if (c.it.t === 'check') c.input.checked = !!v;
    else {
      if (v === null || v === undefined) v = c.it.t === 'range' ? c.it.min : '';
      c.input.value = v;
    }
    if (c.val) c.val.textContent = c.it.fmt ? c.it.fmt(parseFloat(v)) : v + (c.it.unit || '');
  });
}
function renderChips() {
  var host = $('readChips');
  host.innerHTML = '';
  var read = (draft.art && draft.art.read) || [];
  if (!read.length) {
    host.appendChild(el('span', 'chip', 'Nothing specific — the artist improvised'));
    return;
  }
  read.forEach(function (r) {
    var c = el('span', 'chip');
    c.appendChild(el('b', null, r.k + ': '));
    c.appendChild(document.createTextNode(r.v));
    host.appendChild(c);
  });
}
var paintPending = false,
  fullPaintTimer = null;
function schedulePaint(forceFull) {
  clearTimeout(fullPaintTimer);
  if (!paintPending) {
    paintPending = true;
    requestAnimationFrame(function () {
      paintPending = false;
      paintStudio(forceFull ? 'full' : 'thumb');
    });
  }
  if (!forceFull)
    fullPaintTimer = setTimeout(function () {
      paintStudio('full');
    }, 180);
}
function paintStudio(quality) {
  renderFlower($('studioCanvas'), draft.art, {
    labels: draft.art.showLabels !== false,
    plateNo: draft.plate || state.flowers.length + 1,
    name: draft.fields.name,
    caption: plateCaption(draft.fields),
    quality: quality || 'full',
  });
  $('studioCanvas').setAttribute('aria-label', 'Botanical illustration preview of ' + draft.fields.name);
  if ($('studioCanvasDesc'))
    $('studioCanvasDesc').textContent =
      'An editable botanical plate of ' + draft.fields.name + ', generated locally from your field notes.';
}
function openStudio() {
  $('studioTitle').textContent = draft.fields.name + ', illustrated';
  if (!ctlNodes.length) buildControls();
  artHistory = [];
  artFuture = [];
  historyStamp = { key: '', time: 0 };
  initialArt = deepClone(draft.art);
  updateHistoryButtons();
  syncControls();
  renderChips();
  paintStudio();
  show('studio', 'studioTitle');
}
$('btnStudioBack').addEventListener('click', function () {
  show('form', 'formTitle');
});
$('btnStudioSave').addEventListener('click', approveDraft);
$('btnUndo').addEventListener('click', function () {
  if (!artHistory.length) return;
  artFuture.push(deepClone(draft.art));
  applyArtSnapshot(artHistory.pop());
  updateHistoryButtons();
});
$('btnRedo').addEventListener('click', function () {
  if (!artFuture.length) return;
  artHistory.push(deepClone(draft.art));
  applyArtSnapshot(artFuture.pop());
  updateHistoryButtons();
});
$('btnResetArt').addEventListener('click', function () {
  if (!initialArt) return;
  recordArtChange('reset');
  applyArtSnapshot(initialArt);
  toast('Illustration reset to its first version.');
});
function approveDraft() {
  if (!draft || !draft.fields) return;
  var f;
  if (draft.id) {
    f = getFlower(draft.id);
    if (!f) return;
    Object.keys(draft.fields).forEach(function (k) {
      f[k] = draft.fields[k];
    });
    f.art = draft.art;
    f.updatedAt = new Date().toISOString();
    f.provenance = [...(f.provenance || []), { type: 'revision', at: f.updatedAt }].slice(-50);
  } else {
    f = draft.fields;
    f.id = nextRecordId('fl', state.flowers);
    f.plate = nextPlateNumber();
    f.art = draft.art;
    f.createdAt = new Date().toISOString();
    f.updatedAt = f.createdAt;
    f.provenance = [
      ...(f.provenance || []),
      {
        type: f.parentIds && f.parentIds.length ? 'branch' : 'original',
        at: f.createdAt,
        parentIds: f.parentIds || [],
      },
    ].slice(-50);
    state.flowers.push(f);
  }
  var taxonomy = deriveTaxonomy(f);
  f.family = f.family || taxonomy.family;
  f.genus = f.genus || taxonomy.genus;
  f.genome = deriveGenome(f);
  state.activeWorldId = f.worldId || state.activeWorldId;
  state.settings.favoritesOnly = false;
  $('bookSearch').value = '';
  if (!save()) {
    setDraftStatus('The flower could not be saved. Your draft is still open.');
    return;
  }
  f = getFlower(f.id);
  var idx = filteredFlowers().findIndex(function (flower) {
    return flower.id === f.id;
  });
  pageCursor = idx >= 0 ? Math.floor(idx / perView()) * perView() : 0;
  clearDraft(window.localStorage);
  draft = null;
  refreshCover();
  renderSpread(false);
  show('book');
  toast('“' + f.name + '” has been pressed into the index.');
}

/* ================= DETAIL ================= */
var detailId = null,
  detailReturnScreen = 'book';
function getFlower(id) {
  for (var i = 0; i < state.flowers.length; i++) if (state.flowers[i].id === id) return state.flowers[i];
  return null;
}
var RECORD_ROWS = [
  ['Family', 'family'],
  ['Genus', 'genus'],
  ['Scientific name', 'sci'],
  ['Region', 'region'],
  ['Biome', 'biome'],
  ['Habitat', 'habitat'],
  ['Lifespan', 'lifespan'],
  ['Bloom season', 'bloom'],
  ['Petal colors', 'colors'],
  ['Height', 'height'],
  ['Sunlight', 'sun'],
  ['Water', 'water'],
  ['Pollinators', 'pollinators'],
  ['Rarity', 'rarity'],
  ['Fragrance', 'fragrance'],
  ['Ecological role', 'ecologyRole'],
  ['Meaning', 'meaning'],
  ['Magic', 'magic'],
  ['First found', 'origin'],
  ['Care', 'care'],
  ['Taxonomy notes', 'taxonomyNotes'],
  ['Tags', 'tags'],
];
function openDetail(id) {
  var f = getFlower(id);
  if (!f) return;
  if (['book', 'library', 'world'].includes(currentScreen)) detailReturnScreen = currentScreen;
  detailId = id;
  $('btnDetailBack').textContent =
    detailReturnScreen === 'world'
      ? '← Back to the Living Index'
      : detailReturnScreen === 'library'
        ? '← Back to the visual index'
        : '← Back to the book';
  $('detailPlateNo').textContent = 'Plate no. ' + f.plate;
  $('detailName').textContent = f.name;
  var world = worldForFlower(f);
  $('detailWorldTrail').textContent = [world && world.name, f.region, f.biome].filter(Boolean).join(' / ');
  var dl = $('detailRecord');
  dl.innerHTML = '';
  RECORD_ROWS.forEach(function (row) {
    var v = f[row[1]];
    if (Array.isArray(v)) v = v.join(', ');
    if (!v) return;
    dl.appendChild(el('dt', null, row[0]));
    dl.appendChild(el('dd', null, v));
  });
  var dw = $('detailDesc');
  dw.innerHTML = '';
  String(f.description || '')
    .split(/\n{2,}/)
    .forEach(function (par) {
      if (par.trim()) dw.appendChild(el('p', null, par.trim()));
    });
  var lineageHost = $('detailLineage');
  lineageHost.innerHTML = '';
  var parents = (f.parentIds || []).map(getFlower).filter(Boolean),
    missingParents = Math.max(0, (f.parentIds || []).length - parents.length),
    genome = deriveGenome(f);
  if (parents.length || missingParents) {
    var parentNames = parents.map(function (parent) {
      return parent.name;
    });
    if (missingParents)
      parentNames.push(missingParents + ' unavailable parent' + (missingParents === 1 ? '' : 's'));
    lineageHost.appendChild(
      el(
        'p',
        null,
        'Generation ' + (f.generation || 1) + ', cultivated from ' + parentNames.join(' and ') + '.',
      ),
    );
  } else lineageHost.appendChild(el('p', null, 'Original recorded specimen in this world.'));
  lineageHost.appendChild(
    el(
      'p',
      null,
      'Genome: ' +
        genome.petalShape +
        ' form, ' +
        genome.petals +
        ' petals, ' +
        genome.rings +
        ' ring' +
        (genome.rings === 1 ? '' : 's') +
        (genome.adaptations.length ? ', adaptations: ' + genome.adaptations.join(', ') : '.'),
    ),
  );
  if (f.provenance && f.provenance.length) {
    var last = f.provenance.at(-1);
    lineageHost.appendChild(
      el(
        'small',
        null,
        'Latest provenance event: ' + last.type + ' · ' + new Date(last.at).toLocaleDateString(),
      ),
    );
  }
  renderFlower($('detailCanvas'), normalizeArt(f), {
    labels: true,
    plateNo: f.plate,
    name: f.name,
    caption: plateCaption(f),
    quality: 'full',
  });
  $('detailCanvas').setAttribute('aria-label', 'Botanical plate of ' + f.name);
  if ($('detailCanvasDesc'))
    $('detailCanvasDesc').textContent = 'A botanical plate of ' + f.name + ' with labeled features.';
  $('btnDetailFavorite').textContent = f.favorite ? 'Remove favorite' : 'Add to favorites';
  $('btnDetailFavorite').setAttribute('aria-pressed', f.favorite ? 'true' : 'false');
  show('detail', 'detailName');
}
function leaveDetail() {
  if (detailReturnScreen === 'world') {
    renderWorld();
    show('world', 'worldTitle');
    return;
  }
  if (detailReturnScreen === 'library') {
    renderLibrary();
    show('library');
    return;
  }
  renderSpread(false);
  show('book');
}
$('btnDetailBack').addEventListener('click', leaveDetail);
$('btnDetailEdit').addEventListener('click', function () {
  if (detailId) openForm(detailId);
});
$('btnDetailDelete').addEventListener('click', function () {
  var f = getFlower(detailId);
  if (!f) return;
  confirmAction({
    title: 'Remove “' + f.name + '”?',
    message:
      'This removes the flower and its illustration from this browser. Download a backup first if you may want it later.',
    confirmLabel: 'Remove flower',
    trigger: this,
    onConfirm: function () {
      state = removeFlowerFromState(state, detailId);
      save();
      pageCursor = 0;
      refreshCover();
      leaveDetail();
      toast('“' + f.name + '” was removed from the index.');
    },
  });
});
$('btnDetailFavorite').addEventListener('click', function () {
  var f = getFlower(detailId);
  if (!f) return;
  f.favorite = !f.favorite;
  f.updatedAt = new Date().toISOString();
  save();
  this.textContent = f.favorite ? 'Remove favorite' : 'Add to favorites';
  this.setAttribute('aria-pressed', f.favorite ? 'true' : 'false');
  toast(f.favorite ? 'Added to favorites.' : 'Removed from favorites.');
});
$('btnDetailDuplicate').addEventListener('click', function () {
  var source = getFlower(detailId);
  if (!source) return;
  var copy = deepClone(source);
  copy.id = nextRecordId('fl', state.flowers);
  copy.plate = nextPlateNumber();
  copy.name = source.name + ' Copy';
  copy.favorite = false;
  copy.createdAt = new Date().toISOString();
  copy.updatedAt = copy.createdAt;
  state.flowers.push(copy);
  save();
  refreshCover();
  openDetail(copy.id);
  toast('A new copy was added as plate ' + copy.plate + '.');
});
$('btnDetailBranch').addEventListener('click', function () {
  var source = getFlower(detailId);
  if (!source) return;
  var branch = createBranch(source);
  formReturnScreen = 'detail';
  prepareDraft({ id: null, plate: null, fields: branch, art: deepClone(normalizeArt(source)) });
  toast('A branch is ready. Change its notes or illustration before pressing it into the book.');
});
$('btnDetailCross').addEventListener('click', function () {
  if (detailId) openCrossDialog(detailId);
});
$('btnDetailDownload').addEventListener('click', function () {
  var f = getFlower(detailId);
  if (!f) return;
  var cv = document.createElement('canvas');
  cv.width = 1200;
  cv.height = 1533;
  renderFlower(cv, normalizeArt(f), {
    labels: true,
    plateNo: f.plate,
    name: f.name,
    caption: plateCaption(f),
    quality: 'full',
  });
  var fname =
    (f.name || 'flower')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'flower';
  cv.toBlob(function (blob) {
    if (!blob) {
      toast('Could not create the image.');
      return;
    }
    if (window.claude && window.claude.downloads) {
      window.claude.downloads
        .save({ filename: fname + '.png', data: blob })
        .then(function () {
          toast('Image saved.');
        })
        .catch(function (err) {
          if (err && err.code === 'declined') return;
          if (err && err.code === 'rate_limited') {
            toast('One moment — try saving again.');
            return;
          }
          fallbackDownload(cv, fname);
        });
    } else fallbackDownload(cv, fname);
  }, 'image/png');
});
function fallbackDownload(cv, fname) {
  try {
    var a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = fname + '.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
  } catch {
    toast('Saving is blocked in this browser.');
  }
}

/* ================= BACKUP & RESTORE ================= */
function updateStorageSummary() {
  var bytes = 0;
  try {
    bytes = new Blob([serializeBackup(state)]).size;
  } catch {
    /* The summary remains useful even when Blob sizing is unavailable. */
  }
  var flowerLabel = state.flowers.length === 1 ? 'flower' : 'flowers';
  $('storageSummary').textContent =
    state.flowers.length +
    ' ' +
    flowerLabel +
    ' across ' +
    state.worlds.length +
    ' ' +
    (state.worlds.length === 1 ? 'world' : 'worlds') +
    ' · about ' +
    Math.max(1, Math.round(bytes / 1024)) +
    ' KB · stored locally in this browser, with a recovery snapshot when available';
  $('btnRestoreRecovery').hidden = !loadRecovery(window.localStorage);
}
function openDataDialog(trigger) {
  updateStorageSummary();
  openModal('dataDialog', trigger);
}
$('btnDataCover').addEventListener('click', function () {
  openDataDialog(this);
});
$('btnDataBook').addEventListener('click', function () {
  openDataDialog(this);
});
$('btnDataClose').addEventListener('click', function () {
  closeModal('dataDialog');
});
$('btnExportBackup').addEventListener('click', function () {
  try {
    var blob = new Blob([serializeBackup(state)], { type: 'application/json' }),
      url = URL.createObjectURL(blob),
      a = document.createElement('a');
    var stamp = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = 'flower-index-backup-' + stamp + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1000);
    toast('Editable backup downloaded.');
  } catch {
    toast('The backup could not be created. The collection may be too large for a supported backup.');
  }
});
$('btnImportBackup').addEventListener('click', function () {
  $('backupFile').click();
});
$('btnRestoreRecovery').addEventListener('click', function () {
  var recovery = loadRecovery(window.localStorage);
  if (!recovery) {
    toast('No previous snapshot is available.');
    return;
  }
  closeModal('dataDialog');
  confirmAction({
    title: 'Restore the previous snapshot?',
    message:
      'This snapshot was saved ' +
      new Date(recovery.savedAt).toLocaleString() +
      ' and contains ' +
      recovery.state.flowers.length +
      ' flowers. Your current index will become the next recovery snapshot.',
    confirmLabel: 'Restore snapshot',
    trigger: $('btnRestoreRecovery'),
    onConfirm: function () {
      var previousState = state;
      state = recovery.state;
      if (!save(true)) {
        state = previousState;
        return;
      }
      clearDraft(window.localStorage);
      draft = null;
      pageCursor = 0;
      applyTheme();
      refreshCover();
      renderSpread(false);
      show('book');
      toast('Previous snapshot restored.');
    },
  });
});
$('backupFile').addEventListener('change', function () {
  var input = this,
    file = input.files && input.files[0];
  if (!file) return;
  if (file.size > MAX_BACKUP_SIZE) {
    toast('That backup is too large to restore safely.');
    input.value = '';
    return;
  }
  file
    .text()
    .then(function (text) {
      var imported = parseBackup(text);
      closeModal('dataDialog');
      confirmAction({
        title: 'Replace this index?',
        message:
          'The backup contains ' +
          imported.flowers.length +
          ' flowers. Restoring it will replace the ' +
          state.flowers.length +
          ' flowers currently stored in this browser.',
        confirmLabel: 'Restore backup',
        trigger: $('btnImportBackup'),
        onConfirm: function () {
          var previousState = state;
          state = imported;
          if (!save(true)) {
            state = previousState;
            return;
          }
          clearDraft(window.localStorage);
          draft = null;
          pageCursor = 0;
          $('bookSearch').value = '';
          $('bookSort').value = state.settings.sort;
          applyTheme();
          refreshCover();
          renderSpread(false);
          show('book');
          toast('Your Flower Index was restored.');
        },
      });
    })
    .catch(function (error) {
      toast(error && error.message ? error.message : 'That backup could not be restored.');
    })
    .finally(function () {
      input.value = '';
    });
});

window.addEventListener('beforeunload', function (e) {
  if (!draft || !draftHasUnsavedChanges()) return;
  e.preventDefault();
  e.returnValue = '';
});

/* ================= BOOT ================= */
if (loadResult.migratedFrom) {
  try {
    state = saveState(window.localStorage, state);
    persistRepository(state);
  } catch {
    /* The readable legacy copy remains available. */
  }
}
$('bookSort').value = state.settings.sort || 'plate';
applyTheme();
refreshCover();
show('cover', 'coverBook');
if (loadResult.warning)
  setTimeout(function () {
    toast(loadResult.warning);
  }, 200);
else if (loadResult.migratedFrom)
  setTimeout(function () {
    toast('Your index was upgraded with worlds, lineage, and recovery snapshots.');
  }, 250);
hydrateRepository(state)
  .then(function (repositoryState) {
    if (!repositoryState || draft || loadResult.warning) return;
    try {
      window.localStorage.setItem('flowerindex.v3', JSON.stringify(repositoryState));
    } catch {
      return;
    }
    state = repositoryState;
    $('bookSort').value = state.settings.sort || 'plate';
    applyTheme();
    refreshCover();
    if (currentScreen === 'book') renderSpread(false);
    if (currentScreen === 'world') renderWorld();
    toast('The newest durable browser copy was restored.');
  })
  .catch(function () {
    /* localStorage state remains authoritative when IndexedDB is unavailable. */
  });
if (!state.seenTutorial) openModal('tutorial', $('coverBook'));
if (
  'serviceWorker' in navigator &&
  /^https?:$/.test(location.protocol) &&
  !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)
) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('./sw.js').catch(function () {});
  });
}
