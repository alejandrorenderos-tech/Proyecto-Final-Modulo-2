
(() => {
  'use strict';
  const API_URL = 'https://dummyjson.com/products/search';
  const PAGE_SIZE = 10;  
  const MAX_TERMS = 5;  
  const terms = [];      
  const cache = Object.create(null);

  let currentTerm = '';
  let currentSkip = 0;
  let requestToken = 0;      
  const $ = (id) => document.getElementById(id);
  const form = $('search-form');
  const input = $('search-input');
  const searchBtn = $('search-btn');
  const alertBox = $('alert');
  const termsList = $('terms');
  const statusBox = $('status');
  const summary = $('summary');
  const grid = $('grid');
  const pager = $('pager');
  const prevBtn = $('prev-btn');
  const nextBtn = $('next-btn');
  const pageInfo = $('page-info');
  const normalize = (text) => String(text).trim().toLowerCase();

  function mapProduct(raw) {
    const firstImage = Array.isArray(raw.images) ? raw.images[0] : null;
    return {
      id: raw.id,
      title: raw.title,
      category: raw.category,
      price: raw.price,
      stock: raw.stock,
      image: isHttpUrl(firstImage)
    };
  }

  function isHttpUrl(value) {
    if (typeof value !== 'string' || !value) return false;
    try {
      const { protocol } = new URL(value);
      return protocol === 'https:' || protocol === 'http:';
    } catch {
      return false;
    }
  }

  const formatPrice = (n) =>
    typeof n === 'number'
      ? new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n)
      : '—';

  function prettyCategory(cat) {
    if (typeof cat !== 'string' || !cat) return '—';
    const text = cat.replace(/[-_]+/g, ' ');
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
  function showAlert(message) {
    alertBox.textContent = message;
    alertBox.hidden = false;
    input.classList.add('is-invalid');
    input.setAttribute('aria-invalid', 'true');
  }

  function clearAlert() {
    alertBox.hidden = true;
    alertBox.textContent = '';
    input.classList.remove('is-invalid');
    input.removeAttribute('aria-invalid');
  }
  function showStatus(message, type = '') {
    statusBox.textContent = message;
    statusBox.className = 'status' + (type ? ` status--${type}` : '');
    statusBox.hidden = false;
  }

  function hideStatus() {
    statusBox.hidden = true;
    statusBox.textContent = '';
  }

  function setLoading(isLoading) {
    searchBtn.disabled = isLoading;
    form.setAttribute('aria-busy', String(isLoading));
  }

  function addTerm(term) {
    if (terms.includes(term)) return;

    terms.unshift(term);

    while (terms.length > MAX_TERMS) {
      const removed = terms.pop();
      delete cache[removed];
    }
  }

  function renderTerms() {
    termsList.replaceChildren();

    if (terms.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'chips__empty';
      empty.textContent = 'Aún no hay búsquedas.';
      termsList.append(empty);
      return;
    }

    terms.forEach((term) => {
      const li = document.createElement('li');
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'chip' + (term === currentTerm ? ' is-active' : '');
      chip.textContent = term;               // textContent → sin XSS
      chip.dataset.term = term;
      chip.title = `Buscar "${term}"`;
      li.append(chip);
      termsList.append(li);
    });
  }

  function getCachedPage(term, skip) {
    const entry = cache[term];
    return entry && entry.pages[skip] ? entry : null;
  }

  function storeInCache(term, skip, results, total) {
    if (!cache[term]) cache[term] = { term, total, pages: {} };
    cache[term].total = total;
    cache[term].pages[skip] = results;
  }

  /* ============================================================
     Petición a la API
     ============================================================ */

  async function fetchProducts(term, skip) {
    const params = new URLSearchParams({
      q: term,
      limit: String(PAGE_SIZE),
      skip: String(skip)
    });

    const response = await fetch(`${API_URL}?${params}`);

    if (!response.ok) {
      throw new Error(`El servidor respondió con el código ${response.status}.`);
    }

    const data = await response.json();

    if (!data || !Array.isArray(data.products)) {
      throw new Error('La respuesta de la API no tiene el formato esperado.');
    }

    return {
      results: data.products.map(mapProduct),
      total: Number.isFinite(data.total) ? data.total : data.products.length
    };
  }

  /* ============================================================
     Render de resultados
     ============================================================ */

  function createCard(product, index) {
    const card = document.createElement('article');
    card.className = 'card';
    card.style.animationDelay = `${Math.min(index, 10) * 25}ms`;

    const id = document.createElement('div');
    id.className = 'card__id';
    id.textContent = `ID: ${product.id}`;

    const media = document.createElement('div');
    media.className = 'card__media';
    const img = document.createElement('img');
    img.className = 'card__img';
    img.alt = product.title ? String(product.title) : 'Producto';
    img.loading = 'lazy';
    img.src = product.image;
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_IMG) img.src = FALLBACK_IMG;
    }, { once: true });
    media.append(img);

    const title = document.createElement('h3');
    title.className = 'card__title';
    title.textContent = product.title ?? 'Sin título';

    const price = document.createElement('p');
    price.className = 'card__price';
    price.textContent = formatPrice(product.price);

    const category = document.createElement('p');
    category.className = 'card__meta';
    category.textContent = `Categoría: ${prettyCategory(product.category)}`;

    const stock = document.createElement('p');
    stock.className = 'card__meta' + (product.stock <= 5 ? ' card__meta--low' : '');
    stock.textContent = Number.isFinite(product.stock)
      ? `Stock: ${product.stock} ${product.stock === 1 ? 'unidad' : 'unidades'}`
      : 'Stock: —';

    card.append(id, media, title, price, category, stock);
    return card;
  }

  function renderResults(term, skip, results, total, fromCache) {
    grid.replaceChildren();

    if (total === 0 || results.length === 0) {
      summary.hidden = true;
      pager.hidden = true;
      showStatus(`No se encontraron productos para “${term}”. Prueba con otro término.`, 'empty');
      return;
    }

    hideStatus();

    // Resumen (todo con textContent / nodos, nunca innerHTML)
    const from = skip + 1;
    const to = skip + results.length;
    summary.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = `${total} resultado${total === 1 ? '' : 's'}`;
    summary.append(
      strong,
      document.createTextNode(` para “${term}” · mostrando ${from}–${to}`)
    );
    if (fromCache) {
      const tag = document.createElement('span');
      tag.className = 'cache-tag';
      tag.textContent = 'desde memoria';
      summary.append(tag);
    }
    summary.hidden = false;

    results.forEach((product, i) => grid.append(createCard(product, i)));

    // Paginación
    const totalPages = Math.ceil(total / PAGE_SIZE);
    const page = Math.floor(skip / PAGE_SIZE) + 1;
    pageInfo.textContent = `Página ${page} de ${totalPages}`;
    prevBtn.disabled = skip <= 0;
    nextBtn.disabled = skip + PAGE_SIZE >= total;
    pager.hidden = totalPages <= 1;
  }

  async function loadPage(term, skip) {
    const token = ++requestToken;
    currentTerm = term;
    currentSkip = skip;

    // 1) ¿Está en memoria? → render sin fetch
    const cached = getCachedPage(term, skip);
    if (cached) {
      setLoading(false); // por si había una petición anterior en curso
      renderResults(term, skip, cached.pages[skip], cached.total, true);
      renderTerms();
      return;
    }

    // 2) Petición a la API
    grid.replaceChildren();
    summary.hidden = true;
    pager.hidden = true;
    showStatus('Buscando productos…', 'loading');
    setLoading(true);

    try {
      const { results, total } = await fetchProducts(term, skip);

      if (token !== requestToken) return; // llegó otra búsqueda más reciente

      addTerm(term);
      storeInCache(term, skip, results, total);
      renderResults(term, skip, results, total, false);
      renderTerms();
    } catch (error) {
      if (token !== requestToken) return;

      grid.replaceChildren();
      summary.hidden = true;
      pager.hidden = true;

      const isNetwork = error instanceof TypeError; // fetch lanza TypeError sin conexión
      showStatus(
        isNetwork
          ? 'No se pudo conectar con el servidor. Revisa tu conexión a Internet e inténtalo de nuevo.'
          : `Ocurrió un error al buscar: ${error.message}`,
        'error'
      );
      console.error('[buscador] Error en la petición:', error);
    } finally {
      if (token === requestToken) {
        setLoading(false);
      }
    }
  }
  function search(rawValue) {
    const term = normalize(rawValue);

    // Validación: no vacío ni solo espacios
    if (term === '') {
      showAlert('Escribe el nombre de un producto antes de buscar.');
      input.focus();
      return;
    }

    clearAlert();
    input.value = term;
    loadPage(term, 0);
  }

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    search(input.value);
  });
  input.addEventListener('input', () => {
    if (!alertBox.hidden) clearAlert();
  });
  termsList.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    clearAlert();
    input.value = chip.dataset.term;
    search(chip.dataset.term);
  });

  prevBtn.addEventListener('click', () => {
    if (currentSkip > 0) loadPage(currentTerm, currentSkip - PAGE_SIZE);
  });

  nextBtn.addEventListener('click', () => {
    loadPage(currentTerm, currentSkip + PAGE_SIZE);
  });

  /* ---------- Inicio ---------- */
  renderTerms();
  input.focus();
})();
