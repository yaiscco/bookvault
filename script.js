// ============================================
//  BookVault — script.js
//  API: Open Library (https://openlibrary.org)
//  No API key required!
// ============================================

const BASE_URL = "https://openlibrary.org";
const COVER_URL = "https://covers.openlibrary.org/b/id";
const PAGE_SIZE = 20;

// -- State --
let allResults   = [];   // full fetched list (up to 100)
let filtered     = [];   // after filters applied
let currentPage  = 1;
let lastQuery    = "";

// -- DOM refs --
const searchInput  = document.getElementById("searchInput");
const searchBtn    = document.getElementById("searchBtn");
const sortSelect   = document.getElementById("sortSelect");
const yearFilter   = document.getElementById("yearFilter");
const coverFilter  = document.getElementById("coverFilter");
const statusMsg    = document.getElementById("statusMsg");
const resultsDiv   = document.getElementById("results");
const paginationDiv= document.getElementById("pagination");
const modal        = document.getElementById("modal");
const modalContent = document.getElementById("modalContent");
const modalClose   = document.getElementById("modalClose");
const modalBackdrop= document.getElementById("modalBackdrop");

// ---- EVENT LISTENERS ----

searchBtn.addEventListener("click", handleSearch);

searchInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSearch();
});

sortSelect.addEventListener("change", applyFiltersAndRender);
yearFilter.addEventListener("change", applyFiltersAndRender);
coverFilter.addEventListener("change", applyFiltersAndRender);

modalClose.addEventListener("click", closeModal);
modalBackdrop.addEventListener("click", closeModal);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

// ---- SEARCH ----

async function handleSearch() {
  const query = searchInput.value.trim();

  if (!query) {
    showStatus("Please enter a search term.", "error");
    return;
  }

  if (query === lastQuery) return; // avoid duplicate fetches
  lastQuery = query;

  currentPage = 1;
  allResults  = [];
  filtered    = [];
  resultsDiv.innerHTML = "";
  paginationDiv.innerHTML = "";
  showStatus("Searching the vault...", "loading");

  try {
    const url = `${BASE_URL}/search.json?q=${encodeURIComponent(query)}&limit=100&fields=key,title,author_name,first_publish_year,cover_i,subject,number_of_pages_median,edition_count`;
    const res = await fetch(url);

    if (!res.ok) throw new Error(`Server responded with status ${res.status}`);

    const data = await res.json();

    if (!data.docs || data.docs.length === 0) {
      showStatus(`No books found for "${query}". Try a different search!`, "info");
      return;
    }

    allResults = data.docs;
    hideStatus();
    applyFiltersAndRender();

  } catch (err) {
    console.error(err);
    showStatus(
      "Oops! Could not connect to the Open Library. Check your internet connection and try again.",
      "error"
    );
  }
}

// ---- FILTER + SORT ----

function applyFiltersAndRender() {
  if (allResults.length === 0) return;

  let books = [...allResults];

  // Filter: year
  const yearVal = yearFilter.value;
  if (yearVal === "before1990") {
    books = books.filter(b => b.first_publish_year && b.first_publish_year < 1990);
  } else if (yearVal !== "all") {
    const since = parseInt(yearVal);
    books = books.filter(b => b.first_publish_year && b.first_publish_year >= since);
  }

  // Filter: cover
  if (coverFilter.value === "yes") {
    books = books.filter(b => b.cover_i);
  }

  // Sort
  const sort = sortSelect.value;
  if (sort === "new") {
    books.sort((a, b) => (b.first_publish_year || 0) - (a.first_publish_year || 0));
  } else if (sort === "old") {
    books.sort((a, b) => (a.first_publish_year || 9999) - (b.first_publish_year || 9999));
  } else if (sort === "title") {
    books.sort((a, b) => (a.title || "").localeCompare(b.title || ""));
  }
  // "relevance" = API order, no change

  filtered = books;
  currentPage = 1;

  if (filtered.length === 0) {
    showStatus("No books match your current filters. Try adjusting them.", "info");
    resultsDiv.innerHTML = "";
    paginationDiv.innerHTML = "";
    return;
  }

  hideStatus();
  renderPage(currentPage);
  renderPagination();
}

// ---- RENDER ----

function renderPage(page) {
  const start = (page - 1) * PAGE_SIZE;
  const end   = start + PAGE_SIZE;
  const slice = filtered.slice(start, end);

  resultsDiv.innerHTML = "";

  slice.forEach((book, i) => {
    const card = document.createElement("div");
    card.className = "book-card";
    card.style.animationDelay = `${i * 0.04}s`;

    const hasCover = !!book.cover_i;
    const coverHTML = hasCover
      ? `<img class="book-cover" src="${COVER_URL}/${book.cover_i}-M.jpg" alt="Cover of ${escHtml(book.title)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">`
      + `<div class="book-cover-placeholder" style="display:none">📚</div>`
      : `<div class="book-cover-placeholder">📚</div>`;

    card.innerHTML = `
      ${coverHTML}
      <div class="book-info">
        <div class="book-title">${escHtml(book.title)}</div>
        <div class="book-author">${escHtml((book.author_name || []).slice(0, 2).join(", ") || "Unknown author")}</div>
        <div class="book-year">${book.first_publish_year ? "First published " + book.first_publish_year : ""}</div>
      </div>
    `;

    card.addEventListener("click", () => openModal(book));
    resultsDiv.appendChild(card);
  });
}

function renderPagination() {
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  paginationDiv.innerHTML = "";

  if (totalPages <= 1) return;

  // Prev
  if (currentPage > 1) {
    const btn = makePagBtn("← Prev", () => changePage(currentPage - 1));
    paginationDiv.appendChild(btn);
  }

  // Page numbers (show max 7)
  const range = getPageRange(currentPage, totalPages);
  range.forEach(p => {
    if (p === "...") {
      const span = document.createElement("span");
      span.textContent = "…";
      span.style.cssText = "color:var(--text-dim);padding:0 4px;line-height:36px";
      paginationDiv.appendChild(span);
    } else {
      const btn = makePagBtn(p, () => changePage(p));
      if (p === currentPage) btn.classList.add("active");
      paginationDiv.appendChild(btn);
    }
  });

  // Next
  if (currentPage < totalPages) {
    const btn = makePagBtn("Next →", () => changePage(currentPage + 1));
    paginationDiv.appendChild(btn);
  }
}

function makePagBtn(label, onClick) {
  const btn = document.createElement("button");
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function changePage(page) {
  currentPage = page;
  renderPage(page);
  renderPagination();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function getPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 4) return [1, 2, 3, 4, 5, "...", total];
  if (current >= total - 3) return [1, "...", total-4, total-3, total-2, total-1, total];
  return [1, "...", current-1, current, current+1, "...", total];
}

// ---- MODAL ----

async function openModal(book) {
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  const coverSrc = book.cover_i
    ? `${COVER_URL}/${book.cover_i}-L.jpg`
    : null;

  const coverHTML = coverSrc
    ? `<div class="modal-cover"><img src="${coverSrc}" alt="Cover" onerror="this.parentElement.outerHTML='<div class=modal-cover-placeholder>📚</div>'"></div>`
    : `<div class="modal-cover-placeholder">📚</div>`;

  const authors = (book.author_name || []).join(", ") || "Unknown author";
  const subjects = (book.subject || []).slice(0, 5).map(s =>
    `<span class="meta-tag">${escHtml(s)}</span>`).join("");

  // Build details HTML
  modalContent.innerHTML = `
    <div class="modal-inner">
      ${coverHTML}
      <div class="modal-details">
        <div class="modal-title">${escHtml(book.title)}</div>
        <div class="modal-author">by ${escHtml(authors)}</div>
        <div class="modal-meta">
          ${book.first_publish_year ? `<span class="meta-tag">📅 ${book.first_publish_year}</span>` : ""}
          ${book.edition_count ? `<span class="meta-tag">📦 ${book.edition_count} editions</span>` : ""}
          ${book.number_of_pages_median ? `<span class="meta-tag">📄 ~${book.number_of_pages_median} pages</span>` : ""}
        </div>
        ${subjects ? `<div class="modal-meta">${subjects}</div>` : ""}
        <a class="modal-link" href="https://openlibrary.org${book.key}" target="_blank" rel="noopener">
          View on Open Library →
        </a>
      </div>
    </div>
    <div class="modal-desc" id="modalDesc">Loading description...</div>
  `;

  // Fetch description asynchronously
  fetchDescription(book.key);
}

async function fetchDescription(workKey) {
  const descEl = document.getElementById("modalDesc");
  if (!descEl) return;

  try {
    const res = await fetch(`${BASE_URL}${workKey}.json`);
    if (!res.ok) throw new Error("no desc");
    const data = await res.json();

    let desc = data.description;
    if (desc && typeof desc === "object") desc = desc.value;
    if (desc && typeof desc === "string" && desc.trim()) {
      // Trim to ~400 chars
      const trimmed = desc.length > 400 ? desc.slice(0, 400).trimEnd() + "…" : desc;
      descEl.textContent = trimmed;
    } else {
      descEl.textContent = "No description available for this book.";
    }
  } catch {
    descEl.textContent = "No description available for this book.";
  }
}

function closeModal() {
  modal.classList.add("hidden");
  document.body.style.overflow = "";
}

// ---- STATUS HELPERS ----

function showStatus(msg, type) {
  statusMsg.textContent = msg;
  statusMsg.className = `status-msg ${type}`;
}

function hideStatus() {
  statusMsg.className = "status-msg";
  statusMsg.textContent = "";
}

// ---- UTILS ----

function escHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
