import { initFirestoreSync, submitReviewToFirestore, saveGearChecklistToFirestore } from "./firebase.js";

const FOUNDER_NAME = window.FOUNDER_NAME || "Sanoj Rana";
const buildWaWebUrl = window.buildWaWebUrl;
const { DESTINATIONS, SEASONAL_BATCHES, GEAR_GROUPS, ALL_GEAR_ITEMS, FAQS, POLICIES } = window.HSH_DATA;

function getAutoSeasonKey(referenceDate = new Date()) {
    const m = referenceDate.getMonth();
    if (m === 10 || m === 11 || m === 0 || m === 1) return "Winter";
    if (m === 2 || m === 3) return "Spring";
    if (m === 4 || m === 5) return "Summer";
    if (m === 6 || m === 7) return "Monsoon";
    return "Autumn";
}

let currentRegion = "all";
let currentSeason = "All Seasons";
let currentSearch = "";
let isGridView = false;
let currentFaqCat = "all";
let activeBatchSeason = getAutoSeasonKey(new Date());
let activeCallbackTrekName = "Kedarkantha";
let firestoreReviews = [];
let firestoreChecklistIds = [];

function escapeHtml(str) {
    return String(str ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function getFilteredDestinations() {
    return DESTINATIONS.filter((d) => {
        const matchRegion = currentRegion === "all" || d.region === currentRegion;
        const matchSeason = currentSeason === "All Seasons" || d.season === currentSeason;
        const q = currentSearch.trim().toLowerCase();
        const matchSearch = !q || d.name.toLowerCase().includes(q) || d.baseCamp.toLowerCase().includes(q) || d.regionLabel.toLowerCase().includes(q);
        return matchRegion && matchSeason && matchSearch;
    });
}

function updateCarouselProgress() {
    const track = document.getElementById("destinations-carousel");
    const bar = document.getElementById("carousel-progress");
    const prevBtn = document.getElementById("carousel-prev");
    const nextBtn = document.getElementById("carousel-next");
    if (!track || !bar) return;
    if (isGridView) { bar.style.width = "100%"; if (prevBtn) prevBtn.disabled = true; if (nextBtn) nextBtn.disabled = true; return; }
    const maxScroll = track.scrollWidth - track.clientWidth;
    if (maxScroll <= 4) { bar.style.width = "100%"; if (prevBtn) prevBtn.disabled = true; if (nextBtn) nextBtn.disabled = true; return; }
    const ratio = Math.min(1, Math.max(0, track.scrollLeft / maxScroll));
    bar.style.width = `${Math.max(12, Math.round(ratio * 100))}%`;
    if (prevBtn) prevBtn.disabled = track.scrollLeft <= 4;
    if (nextBtn) nextBtn.disabled = track.scrollLeft >= maxScroll - 4;
}

function renderDestinationsCarousel() {
    const container = document.getElementById("destinations-carousel");
    const counter = document.getElementById("result-counter");
    const emptyBox = document.getElementById("no-results-box");
    const progressTrack = document.getElementById("carousel-progress-track");
    if (!container) return;

    const filtered = getFilteredDestinations();
    if (counter) counter.textContent = `Showing ${filtered.length} of ${DESTINATIONS.length}`;
    if (filtered.length === 0) {
        container.innerHTML = ""; container.classList.add("hidden");
        if (emptyBox) emptyBox.classList.remove("hidden");
        if (progressTrack) progressTrack.classList.add("hidden");
        return;
    }
    container.classList.remove("hidden");
    if (emptyBox) emptyBox.classList.add("hidden");
    if (progressTrack) progressTrack.classList.toggle("hidden", isGridView);
    container.className = isGridView ? "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-4" : "flex gap-6 overflow-x-auto snap-x snap-mandatory no-scrollbar pb-4 scroll-smooth";
    const cardWidth = isGridView ? "w-full" : "snap-start shrink-0 w-[86vw] sm:w-[375px] md:w-[395px]";

    container.innerHTML = filtered.map((d) => {
        const waMsg = `Hello ${FOUNDER_NAME}, I would like to book ${d.name} (${d.regionLabel}, ${d.duration}, ${d.altitude}, ${d.price}) with Himalayan Snow Horizon.`;
        return `
            <article class="${cardWidth} min-h-[465px] bg-[#111216] hairline-dark rounded-[26px] overflow-hidden flex flex-col justify-between transition-colors hover:border-white/25 group">
                <div>
                    <div class="relative h-[255px] w-full bg-[#181a20] overflow-hidden">
                        <img src="${escapeHtml(d.localPhoto)}" alt="${escapeHtml(d.name)}" loading="lazy" onerror="handleDestinationImgError(this, ${d.photoIndex})" class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700">
                        <div class="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/35"></div>
                        <div class="absolute top-3.5 inset-x-3.5 flex items-center justify-between gap-2">
                            <span class="bg-black/75 backdrop-blur-md text-white border border-white/15 text-[11px] font-semibold px-3 py-1 rounded-full">${escapeHtml(d.regionLabel)}</span>
                            <span class="bg-white/90 text-black text-[11px] font-semibold px-3 py-1 rounded-full">${escapeHtml(d.badgeType)}</span>
                        </div>
                        <div class="absolute bottom-3.5 right-3.5"><span class="bg-[#0071e3] text-white text-xs font-bold px-3.5 py-1.5 rounded-full shadow-lg">${escapeHtml(d.price)} / person</span></div>
                    </div>
                    <div class="p-5 sm:p-6">
                        <div class="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#2997ff] mb-1"><i class="fa-solid fa-location-dot text-[10px]"></i><span>${escapeHtml(d.baseCamp)}</span></div>
                        <h3 class="text-xl font-bold text-white tracking-tight leading-snug">${escapeHtml(d.name)}</h3>
                        <p class="mt-2 text-xs sm:text-sm text-[#a1a1a6] leading-relaxed line-clamp-3">${escapeHtml(d.overview)}</p>
                    </div>
                </div>
                <div class="px-5 sm:px-6 pb-5 sm:pb-6 space-y-3">
                    <div class="bg-[#181a20] border border-white/10 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-[11px] font-medium text-[#d1d1d6]">
                        <span class="inline-flex items-center gap-1.5"><i class="fa-regular fa-clock text-[#2997ff]"></i>${escapeHtml(d.duration)}</span>
                        <span class="inline-flex items-center gap-1.5"><i class="fa-solid fa-mountain text-[#2997ff]"></i>${escapeHtml(d.altitude)} &bull; ${escapeHtml(d.season)}</span>
                    </div>
                    <div class="flex items-center gap-2.5">
                        <button type="button" onclick="openItineraryModal('${escapeHtml(d.id)}')" class="flex-1 bg-white/[0.08] hover:bg-white/[0.15] text-white border border-white/10 text-xs font-semibold py-3 px-4 rounded-full transition">View Details &amp; Itinerary</button>
                        <a href="${buildWaWebUrl(waMsg)}" target="_top" rel="noopener noreferrer" data-wa-message="${escapeHtml(waMsg)}" onclick="return openWhatsAppDirect(this.dataset.waMessage)" class="shrink-0 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold py-3 px-4 rounded-full transition inline-flex items-center gap-1.5"><i class="fa-brands fa-whatsapp text-sm"></i><span>Book</span></a>
                    </div>
                </div>
            </article>`;
    }).join("");
    requestAnimationFrame(updateCarouselProgress);
}

function renderFixedBatches() {
    const container = document.getElementById("fixed-batches-list");
    const badgeText = document.getElementById("auto-season-badge-text");
    if (!container) return;
    if (badgeText) badgeText.textContent = `Auto Season: ${getAutoSeasonKey(new Date())}`;

    document.querySelectorAll(".batch-season-tab").forEach((btn) => {
        const isActive = btn.dataset.batchSeason === activeBatchSeason;
        btn.classList.toggle("bg-[#0071e3]", isActive); btn.classList.toggle("text-white", isActive); btn.classList.toggle("font-semibold", isActive);
        btn.classList.toggle("bg-[#111216]", !isActive); btn.classList.toggle("text-[#d1d1d6]", !isActive); btn.classList.toggle("hairline-dark", !isActive); btn.classList.toggle("font-medium", !isActive);
    });

    const list = SEASONAL_BATCHES[activeBatchSeason] || SEASONAL_BATCHES.Winter;
    container.innerHTML = list.map((batch) => {
        const waMsg = `Hello ${FOUNDER_NAME}, I would like to inquire about ${batch.title} (${batch.state}, Dates: ${batch.dates}, ${batch.price}/person, ${batch.duration}, ${batch.altitude}) with Himalayan Snow Horizon.`;
        return `
            <article class="bg-[#111216] border border-white/10 rounded-[24px] p-5 flex flex-col justify-between transition-colors duration-300 hover:border-white/25">
                <div class="space-y-3.5">
                    <div class="flex items-center justify-between gap-2">
                        <span class="text-[11px] font-bold uppercase tracking-[0.06em] text-[#2997ff]">${escapeHtml(batch.dates)}</span>
                        <span class="shrink-0 inline-flex items-center gap-1.5 bg-emerald-500/15 text-emerald-400 border border-emerald-400/30 text-[10px] font-bold uppercase tracking-[0.08em] px-2.5 py-1 rounded-full"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>${escapeHtml(batch.status)}</span>
                    </div>
                    <div class="flex items-baseline gap-1"><span class="text-xl sm:text-2xl font-bold text-[#f5c542] tracking-tight">${escapeHtml(batch.price)}</span><span class="text-xs text-[#a1a1a6]">/person</span></div>
                    <div class="flex flex-wrap items-baseline gap-2"><h3 class="text-xl sm:text-2xl font-bold text-white tracking-tight leading-tight">${escapeHtml(batch.title)}</h3><span class="text-xs text-[#86868b]">&bull; ${escapeHtml(batch.state)}</span></div>
                    <div class="flex flex-wrap items-center gap-2 text-[11px] font-medium">
                        <span class="inline-flex items-center gap-1.5 bg-[#1b1d22] border border-white/10 text-[#d1d1d6] px-3 py-1 rounded-full"><i class="fa-regular fa-clock text-[#86868b]"></i>${escapeHtml(batch.duration)}</span>
                        <span class="inline-flex items-center gap-1.5 bg-[#0e2a3a] border border-[#2997ff]/30 text-[#5ac8fa] px-3 py-1 rounded-full">${escapeHtml(batch.difficulty)}</span>
                        <span class="inline-flex items-center gap-1.5 bg-[#1b1d22] border border-white/10 text-[#d1d1d6] px-3 py-1 rounded-full"><i class="fa-solid fa-caret-up text-[#d1d1d6]"></i>${escapeHtml(batch.altitude)}</span>
                    </div>
                    <div class="flex items-center gap-1.5 text-xs text-[#a1a1a6] pt-0.5"><i class="fa-solid fa-location-dot text-rose-500 text-xs shrink-0"></i><span>${escapeHtml(batch.pickup)}</span></div>
                </div>
                <div class="grid grid-cols-2 gap-2.5 mt-5">
                    <a href="${buildWaWebUrl(waMsg)}" target="_top" rel="noopener noreferrer" data-wa-message="${escapeHtml(waMsg)}" onclick="return openWhatsAppDirect(this.dataset.waMessage)" class="bg-[#0071e3] hover:bg-[#0077ed] text-white text-xs sm:text-sm font-semibold py-3 px-3 rounded-full transition text-center inline-flex items-center justify-center">Inquire on WhatsApp</a>
                    <button type="button" onclick="openItineraryModal('${escapeHtml(batch.trekId)}')" class="bg-[#23252b] hover:bg-[#2d3038] text-white border border-white/10 text-xs sm:text-sm font-semibold py-3 px-3 rounded-full transition text-center">View Itinerary</button>
                </div>
            </article>`;
    }).join("");
}

function formatRatingStars(rating) {
    const n = Math.max(1, Math.min(5, Number(rating) || 5));
    return `<span class="inline-flex items-center gap-0.5">${Array.from({ length: n }, () => '<i class="fa-solid fa-star text-xs text-[#2997ff]"></i>').join("")}${Array.from({ length: 5 - n }, () => '<i class="fa-regular fa-star text-xs text-[#6e6e73]"></i>').join("")}</span>`;
}

function renderReviewCard(rev) {
    return `<article class="bg-[#111216] hairline-dark rounded-2xl p-5 space-y-2.5"><div class="flex items-start justify-between gap-2"><div><h4 class="text-sm font-semibold text-white">${escapeHtml(rev.name)}</h4><p class="text-xs text-[#86868b]">${escapeHtml(rev.from)}</p></div>${formatRatingStars(rev.rating)}</div><p class="text-xs sm:text-sm text-[#d1d1d6] leading-relaxed whitespace-pre-line">${escapeHtml(rev.comment)}</p></article>`;
}

function renderReviews() {
    const reviews = Array.isArray(firestoreReviews) ? firestoreReviews : [];
    const heroVal = document.getElementById("hero-rating-value");
    const heroLbl = document.getElementById("hero-rating-label");
    const summaryLine = document.getElementById("review-summary-line");
    const livePillWrap = document.getElementById("live-rating-pill-wrap");
    const livePill = document.getElementById("live-rating-pill");
    const topWrapper = document.getElementById("top-reviews-wrapper");
    const topGrid = document.getElementById("top-reviews-grid");
    const topMeta = document.getElementById("top-reviews-meta");
    const moreBox = document.getElementById("more-reviews-box");
    const moreList = document.getElementById("more-reviews-list");
    const moreMeta = document.getElementById("more-reviews-meta");

    if (!reviews.length) {
        if (heroVal) heroVal.textContent = ""; if (heroLbl) heroLbl.textContent = "";
        if (livePillWrap) livePillWrap.classList.add("hidden");
        if (summaryLine) summaryLine.textContent = "Be the first trekker to share your verified trail experience below.";
        if (topWrapper) topWrapper.classList.add("hidden");
        if (moreBox) moreBox.classList.add("hidden");
        return;
    }

    const total = reviews.length;
    const avg = (reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / total).toFixed(1);
    if (heroVal) heroVal.innerHTML = `<i class="fa-solid fa-star text-[#f5c542] text-2xl sm:text-3xl mr-1"></i>${avg}/5`;
    if (heroLbl) heroLbl.textContent = `Trekker Rating (${total})`;
    if (livePillWrap && livePill) { livePillWrap.classList.remove("hidden"); livePill.innerHTML = `<i class="fa-solid fa-star text-[#2997ff]"></i><span>${avg} / 5 (${total} ${total === 1 ? "review" : "reviews"})</span>`; }
    if (summaryLine) summaryLine.textContent = "Showing verified trekker feedback sorted by highest rating.";

    const ranked = [...reviews].sort((a, b) => ((Number(b.rating) || 0) - (Number(a.rating) || 0)) || ((Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0)));
    const topThree = ranked.slice(0, 3), remaining = ranked.slice(3);
    if (topWrapper && topGrid) { topWrapper.classList.remove("hidden"); if (topMeta) topMeta.textContent = `Top ${topThree.length} reviews`; topGrid.innerHTML = topThree.map(renderReviewCard).join(""); }
    if (moreBox && moreList) { if (remaining.length > 0) { moreBox.classList.remove("hidden"); if (moreMeta) moreMeta.textContent = `${remaining.length} more`; moreList.innerHTML = remaining.map(renderReviewCard).join(""); } else { moreBox.classList.add("hidden"); } }
}

function renderGearChecklist() {
    const container = document.getElementById("gear-checklist-groups");
    const progress = document.getElementById("checklist-progress");
    const progressBar = document.getElementById("checklist-progress-bar");
    if (!container) return;
    const checked = new Set(firestoreChecklistIds);
    const total = ALL_GEAR_ITEMS.length;
    if (progress) progress.textContent = `${checked.size} / ${total} Packed`;
    if (progressBar) progressBar.style.width = `${Math.round((checked.size / total) * 100)}%`;

    container.innerHTML = GEAR_GROUPS.map((group) => `
        <div class="bg-white rounded-[22px] p-4 sm:p-5 border border-black/10 shadow-sm">
            <div class="flex items-center gap-2 mb-3"><div class="w-7 h-7 rounded-lg bg-[#0071e3]/10 text-[#0071e3] flex items-center justify-center"><i class="fa-solid ${escapeHtml(group.icon)} text-[11px]"></i></div><h3 class="text-sm sm:text-base font-semibold text-[#1d1d1f]">${escapeHtml(group.groupTitle)}</h3></div>
            <div class="space-y-1.5">
                ${group.items.map((item) => {
                    const isChecked = checked.has(item.id);
                    return `<button type="button" data-gear-id="${escapeHtml(item.id)}" aria-pressed="${isChecked}" class="gear-item-btn w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-xl border transition ${isChecked ? "bg-[#0071e3]/10 border-[#0071e3]/40" : "bg-[#f5f5f7] hover:bg-black/[0.06] border-black/5"}"><span class="w-4 h-4 rounded-full flex items-center justify-center shrink-0 border ${isChecked ? "bg-[#0071e3] border-[#0071e3] text-white" : "bg-white border-black/25 text-transparent"}"><i class="fa-solid fa-check text-[9px]"></i></span><span class="min-w-0 flex-1"><span class="block text-xs font-medium ${isChecked ? "line-through text-[#86868b]" : "text-[#1d1d1f]"}">${escapeHtml(item.label)}</span><span class="block text-[11px] text-[#6e6e73]">${escapeHtml(item.note)}</span></span></button>`;
                }).join("")}
            </div>
        </div>`).join("");

    container.querySelectorAll(".gear-item-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
            const id = btn.dataset.gearId; if (!id) return;
            const nextSet = new Set(firestoreChecklistIds);
            if (nextSet.has(id)) nextSet.delete(id); else nextSet.add(id);
            firestoreChecklistIds = Array.from(nextSet);
            renderGearChecklist();
            try { await saveGearChecklistToFirestore(firestoreChecklistIds); } catch (_) {}
        });
    });
}

function renderFaqs() {
    const container = document.getElementById("faq-container");
    if (!container) return;
    const list = currentFaqCat === "all" ? FAQS : FAQS.filter((item) => item.cat === currentFaqCat);
    container.innerHTML = list.map((item, idx) => `
        <div class="bg-[#111216] hairline-dark rounded-[24px] overflow-hidden">
            <button type="button" aria-expanded="${idx === 0}" onclick="toggleFaqItem(this)" class="w-full px-6 sm:px-8 py-5 sm:py-6 text-left flex items-center justify-between gap-4 hover:bg-white/[0.03] transition"><span class="text-base sm:text-lg font-semibold text-white leading-snug">${escapeHtml(item.q)}</span><span class="w-9 h-9 rounded-full bg-white/[0.08] text-[#2997ff] flex items-center justify-center shrink-0"><i class="fa-solid ${idx === 0 ? "fa-minus" : "fa-plus"} text-xs"></i></span></button>
            <div class="faq-answer px-6 sm:px-8 pb-6 text-xs sm:text-sm text-[#a1a1a6] leading-relaxed ${idx === 0 ? "" : "hidden"}">${escapeHtml(item.a)}</div>
        </div>`).join("");
}

window.toggleFaqItem = function (btn) {
    const answer = btn.nextElementSibling, icon = btn.querySelector("i"), open = answer.classList.contains("hidden");
    answer.classList.toggle("hidden", !open); btn.setAttribute("aria-expanded", String(open));
    if (icon) { icon.classList.toggle("fa-plus", !open); icon.classList.toggle("fa-minus", open); }
};

window.openItineraryModal = function (trekId) {
    const trek = DESTINATIONS.find((d) => d.id === trekId) || DESTINATIONS[0]; if (!trek) return;
    activeCallbackTrekName = trek.name;
    document.getElementById("modal-state-badge").textContent = trek.regionLabel.toUpperCase();
    document.getElementById("modal-base-label").textContent = trek.baseCamp;
    document.getElementById("modal-title").textContent = trek.name;
    document.getElementById("modal-duration-box").textContent = trek.duration;
    document.getElementById("modal-altitude-box").textContent = `${trek.altitude} • ${trek.badgeType}`;
    document.getElementById("modal-price").textContent = trek.price;
    document.getElementById("modal-overview").textContent = trek.overview;
    document.getElementById("modal-highlight-box").textContent = `Highlight: ${trek.highlights}`;
    document.getElementById("modal-days").innerHTML = trek.days.map((line) => `<div class="flex items-start gap-2.5 text-xs sm:text-sm text-[#d1d1d6]"><i class="fa-solid fa-circle-check text-[#2997ff] text-sm mt-0.5 shrink-0"></i><span>${escapeHtml(line)}</span></div>`).join("");
    const msg = `Hello ${FOUNDER_NAME}, I would like to book ${trek.name} (${trek.regionLabel}, ${trek.duration}, ${trek.altitude}, ${trek.price}) with Himalayan Snow Horizon.`;
    const waBtn = document.getElementById("modal-wa-btn");
    waBtn.href = buildWaWebUrl(msg); waBtn.dataset.waMessage = msg;
    waBtn.onclick = function () { return window.openWhatsAppDirect(this.dataset.waMessage); };
    const modal = document.getElementById("itinerary-modal"); modal.classList.remove("hidden"); modal.classList.add("flex"); document.body.style.overflow = "hidden";
};

window.openPolicyModal = function (key) {
    const p = POLICIES[key]; if (!p) return;
    document.getElementById("policy-title").textContent = p.title;
    document.getElementById("policy-body").innerHTML = p.blocks.map((b) => `<p>${escapeHtml(b)}</p>`).join("");
    const modal = document.getElementById("policy-modal"); modal.classList.remove("hidden"); modal.classList.add("flex"); document.body.style.overflow = "hidden";
};

window.resetAllFilters = function () {
    currentRegion = "all"; currentSeason = "All Seasons"; currentSearch = "";
    const s = document.getElementById("trek-search"); if (s) s.value = "";
    renderDestinationsCarousel();
};
window.jumpToRegion = function (region) { const btn = document.querySelector(`.region-tab[data-region="${region}"]`); if (btn) btn.click(); };
window.jumpToSeason = function (season) { const btn = document.querySelector(`.season-pill[data-season="${season}"]`); if (btn) btn.click(); };

document.addEventListener("DOMContentLoaded", () => {
    const toggleBtn = document.getElementById("menu-toggle-btn"), toggleIcon = document.getElementById("menu-toggle-icon"), menuDrawer = document.getElementById("straight-vertical-menu");
    if (toggleBtn && menuDrawer) {
        toggleBtn.addEventListener("click", () => {
            const isHidden = menuDrawer.classList.contains("hidden");
            menuDrawer.classList.toggle("hidden", !isHidden);
            toggleBtn.setAttribute("aria-expanded", String(isHidden));
            if (toggleIcon) toggleIcon.className = isHidden ? "fa-solid fa-xmark text-xs" : "fa-solid fa-bars text-xs";
        });
        menuDrawer.querySelectorAll(".vertical-menu-link").forEach((link) => {
            link.addEventListener("click", () => { menuDrawer.classList.add("hidden"); toggleBtn.setAttribute("aria-expanded", "false"); if (toggleIcon) toggleIcon.className = "fa-solid fa-bars text-xs"; });
        });
    }

    renderDestinationsCarousel();
    const track = document.getElementById("destinations-carousel");
    if (track) track.addEventListener("scroll", updateCarouselProgress, { passive: true });
    document.getElementById("carousel-prev")?.addEventListener("click", () => track?.scrollBy({ left: -410, behavior: "smooth" }));
    document.getElementById("carousel-next")?.addEventListener("click", () => track?.scrollBy({ left: 410, behavior: "smooth" }));
    document.getElementById("view-mode-toggle")?.addEventListener("click", () => {
        isGridView = !isGridView;
        document.getElementById("view-mode-icon").className = isGridView ? "fa-solid fa-arrows-left-right text-xs text-[#2997ff]" : "fa-solid fa-grip text-xs text-[#2997ff]";
        document.getElementById("view-mode-label").textContent = isGridView ? "Slide View" : "View All Grid";
        renderDestinationsCarousel();
    });

    document.querySelectorAll(".region-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            currentRegion = tab.dataset.region || "all";
            document.querySelectorAll(".region-tab").forEach((t) => { const active = t === tab; t.classList.toggle("bg-[#0071e3]", active); t.classList.toggle("text-white", active); t.classList.toggle("text-[#a1a1a6]", !active); });
            renderDestinationsCarousel();
        });
    });
    document.querySelectorAll(".season-pill").forEach((pill) => {
        pill.addEventListener("click", () => {
            currentSeason = pill.dataset.season || "All Seasons";
            document.querySelectorAll(".season-pill").forEach((p) => { const active = p === pill; p.classList.toggle("bg-white", active); p.classList.toggle("text-black", active); p.classList.toggle("bg-[#111216]", !active); p.classList.toggle("text-[#d1d1d6]", !active); });
            renderDestinationsCarousel();
        });
    });
    const sInput = document.getElementById("trek-search"), cBtn = document.getElementById("clear-search");
    sInput?.addEventListener("input", () => { currentSearch = sInput.value; cBtn?.classList.toggle("hidden", !currentSearch); renderDestinationsCarousel(); });
    cBtn?.addEventListener("click", () => { sInput.value = ""; currentSearch = ""; cBtn.classList.add("hidden"); renderDestinationsCarousel(); });

    document.querySelectorAll(".batch-season-tab").forEach((btn) => { btn.addEventListener("click", () => { activeBatchSeason = btn.dataset.batchSeason || "Winter"; renderFixedBatches(); }); });
    renderFixedBatches();

    renderReviews();
    document.getElementById("review-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        const name = document.getElementById("rev-name").value.trim(), from = document.getElementById("rev-from").value.trim(), rating = Math.max(1, Math.min(5, Number(document.getElementById("rev-rating").value) || 5)), comment = document.getElementById("rev-comment").value.trim();
        if (!name || !from || !comment) return;
        const btn = document.getElementById("rev-submit-btn"); btn.disabled = true; btn.textContent = "Submitting...";
        try {
            const ok = await submitReviewToFirestore({ name, from, rating, comment });
            if (!ok) { firestoreReviews.push({ id: `local-${Date.now()}`, name, from, rating, comment, createdAtMs: Date.now() }); renderReviews(); }
            e.target.reset();
        } catch (err) { console.error("Review submit error:", err); }
        finally { btn.disabled = false; btn.textContent = "Submit Review"; }
    });

    renderGearChecklist();
    document.getElementById("reset-checklist-btn")?.addEventListener("click", async () => { firestoreChecklistIds = []; renderGearChecklist(); try { await saveGearChecklistToFirestore([]); } catch (_) {} });

    const sel = document.getElementById("cb-trek");
    if (sel) sel.innerHTML = DESTINATIONS.map((d) => `<option value="${escapeHtml(d.name)}">${escapeHtml(d.name)} (${escapeHtml(d.regionLabel)} • ${escapeHtml(d.price)})</option>`).join("");
    document.getElementById("callback-form")?.addEventListener("submit", (e) => {
        e.preventDefault();
        const msg = [`Hello ${FOUNDER_NAME}, I would like the Itinerary PDF for Himalayan Snow Horizon.`, `Name: ${document.getElementById("cb-name").value.trim()}`, `Phone: ${document.getElementById("cb-phone").value.trim()}`, `Destination: ${document.getElementById("cb-trek").value}`, `Season: ${document.getElementById("cb-month").value}`, `Group Size: ${document.getElementById("cb-trekkers").value}`, document.getElementById("cb-notes").value.trim() ? `Notes: ${document.getElementById("cb-notes").value.trim()}` : ""].filter(Boolean).join("\n");
        window.openWhatsAppDirect(msg);
    });

    renderFaqs();
    document.querySelectorAll(".faq-tab").forEach((tab) => {
        tab.addEventListener("click", () => {
            currentFaqCat = tab.dataset.faqcat || "all";
            document.querySelectorAll(".faq-tab").forEach((t) => { const active = t === tab; t.classList.toggle("bg-[#0071e3]", active); t.classList.toggle("text-white", active); t.classList.toggle("bg-[#111216]", !active); t.classList.toggle("text-[#86868b]", !active); });
            renderFaqs();
        });
    });

    document.getElementById("close-itinerary-modal")?.addEventListener("click", () => { document.getElementById("itinerary-modal").classList.add("hidden"); document.body.style.overflow = ""; });
    document.getElementById("close-policy-modal")?.addEventListener("click", () => { document.getElementById("policy-modal").classList.add("hidden"); document.body.style.overflow = ""; });
    document.getElementById("modal-callback-btn")?.addEventListener("click", () => { document.getElementById("itinerary-modal").classList.add("hidden"); document.body.style.overflow = ""; const s = document.getElementById("cb-trek"); if (s) s.value = activeCallbackTrekName; document.getElementById("callback-section")?.scrollIntoView({ behavior: "smooth" }); });

    initFirestoreSync({
        onReviewsUpdate: (items) => { firestoreReviews = items; renderReviews(); },
        onChecklistUpdate: (ids) => { firestoreChecklistIds = ids; renderGearChecklist(); }
    });
});
