/* script.js - Třísloupcový Editor pro web Blood */
// TODO: Pridelat vykricniky na to, ze je tam malo postav z kategorie X
let currentLang = 'cz';
const iconsPath = './../data/icons/';

function getRomanNumeral(num) {
    if (!num && num !== 0) return '';
    const val = parseInt(num, 10);
    if (isNaN(val)) return String(num);
    const romanMap = [
        [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']
    ];
    let result = '';
    let n = val;
    for (const [v, r] of romanMap) {
        while (n >= v) {
            result += r;
            n -= v;
        }
    }
    return result || String(num);
}

// Stav aplikace
let activeScriptKeywords = []; // Výchozí postavy
let scriptMeta = { name: "", author: "" };
let isViewMode = new URLSearchParams(window.location.search).get('mode') === 'view';
let showSeriesInView = false;
let loadedFromFile = null;

// Elementy
const metaTitleInput = document.getElementById('meta-title');
const metaAuthorInput = document.getElementById('meta-author');
const editorRolesPreview = document.getElementById('editor-roles-preview');
const searchInput = document.getElementById('search-char');
const charListContainer = document.getElementById('character-list-container');
const filterCheckboxes = document.querySelectorAll('.filter-grid input[type="checkbox"]');
const btnLang = document.getElementById('btn-lang');
const btnShare = document.getElementById('btn-share');
const btnPrint = document.getElementById('btn-print');
const btnClear = document.getElementById('btn-clear');
const btnDownloadJson = document.getElementById('btn-download-json');
const btnUploadJson = document.getElementById('btn-upload-json');
const inputUploadJson = document.getElementById('input-upload-json');
const btnToggleMode = document.getElementById('btn-toggle-mode');
const btnToggleSeries = document.getElementById('btn-toggle-series');
let showAbilitiesInTvoric = false;
let creatorCategoryFilter = 'all';

function applyModeUI() {
    document.body.classList.toggle('view-mode', isViewMode);

    if (metaTitleInput) metaTitleInput.readOnly = isViewMode;
    if (metaAuthorInput) metaAuthorInput.readOnly = isViewMode;

    if (btnToggleMode) {
        if (isViewMode) {
            btnToggleMode.innerHTML = '<i class="fa-solid fa-pen-nib"></i> Editovat';
            btnToggleMode.title = 'Přepnout do režimu editace';
        } else {
            btnToggleMode.innerHTML = '<i class="fa-solid fa-eye"></i> Prohlížet';
            btnToggleMode.title = 'Přepnout do režimu prohlížení';
        }
    }

    if (btnToggleSeries) {
        btnToggleSeries.classList.toggle('series-active', showSeriesInView);
        btnToggleSeries.innerHTML = showSeriesInView
            ? '<i class="fa-solid fa-toggle-on"></i> Zobrazit sérii'
            : '<i class="fa-solid fa-toggle-off"></i> Zobrazit sérii';
    }

    if (isViewMode) {
        const charsDrawer = document.querySelector('.editor-layout > aside:first-of-type');
        if (charsDrawer && charsDrawer.classList.contains('mobile-drawer-open')) {
            charsDrawer.classList.remove('mobile-drawer-open');
            const backdrop = document.getElementById('mobile-drawer-backdrop');
            if (backdrop) backdrop.classList.remove('active');
            document.body.style.overflow = '';
        }
        document.title = scriptMeta.name ? `👁️ ${scriptMeta.name} | Blood` : '👁️ Prohlížení Skriptu | Blood';
    } else {
        document.title = '🖋️ Tvorba Skriptu | Blood';
    }
}

// --- INICIALIZACE ---
document.addEventListener('DOMContentLoaded', () => {
    loadScriptFromUrl();
    initMobileDrawers();

    const toggleAbilitiesBtn = document.getElementById('toggle-show-abilities-tvoric');
    if (toggleAbilitiesBtn) {
        toggleAbilitiesBtn.addEventListener('change', (e) => {
            showAbilitiesInTvoric = e.target.checked;
            const editorLayout = document.querySelector('.editor-layout');
            const leftSidebar = document.querySelector('.editor-layout > aside:first-of-type');
            const middlePanel = document.querySelector('.editor-panel.transparent-panel');

            if (showAbilitiesInTvoric) {
                if (editorLayout) editorLayout.classList.add('expanded-sidebar');
                if (leftSidebar) leftSidebar.classList.add('expanded-sidebar');
                if (middlePanel) middlePanel.classList.add('expanded-sidebar');
            } else {
                if (editorLayout) editorLayout.classList.remove('expanded-sidebar');
                if (leftSidebar) leftSidebar.classList.remove('expanded-sidebar');
                if (middlePanel) middlePanel.classList.remove('expanded-sidebar');
            }
            renderSidebar();
        });
    }

    // Listenery pro meta informace
    if (metaTitleInput) {
        metaTitleInput.addEventListener('input', (e) => {
            if (isViewMode) return;
            loadedFromFile = null;
            scriptMeta.name = e.target.value;
            updateUrlWithScript();
        });
    }
    if (metaAuthorInput) {
        metaAuthorInput.addEventListener('input', (e) => {
            if (isViewMode) return;
            loadedFromFile = null;
            scriptMeta.author = e.target.value;
            updateUrlWithScript();
        });
    }

    // Přepínání módu Prohlížet / Editovat
    if (btnToggleMode) {
        btnToggleMode.addEventListener('click', () => {
            isViewMode = !isViewMode;
            const toolsDrawer = document.querySelector('aside.editor-settings');
            const charsDrawer = document.querySelector('.editor-layout > aside:first-of-type');
            const backdrop = document.getElementById('mobile-drawer-backdrop');
            if (toolsDrawer) toolsDrawer.classList.remove('mobile-drawer-open');
            if (charsDrawer) charsDrawer.classList.remove('mobile-drawer-open');
            if (backdrop) backdrop.classList.remove('active');
            document.body.style.overflow = '';
            renderAll();
        });
    }

    // Přepínání zobrazení římského čísla série v módu Prohlížet
    if (btnToggleSeries) {
        btnToggleSeries.addEventListener('click', () => {
            showSeriesInView = !showSeriesInView;
            applyModeUI();
            renderMiddleEditor();
        });
    }

    // Tlačítko jazyka
    if (btnLang) {
        btnLang.addEventListener('click', () => {
            currentLang = currentLang === 'eng' ? 'cz' : 'eng';
            btnLang.textContent = currentLang === 'eng' ? '🇨🇿 Přepnout do Češtiny' : '🇬🇧 Switch to English';
            renderAll();
        });
    }

    // Tlačítko sdílení
    if (btnShare) {
        btnShare.addEventListener('click', copyShareableLink);
    }

    if (btnPrint) {
        btnPrint.addEventListener('click', printScript);
    }
    if (btnClear) {
        btnClear.addEventListener('click', () => {
            if (isViewMode) return;
            const msg = currentLang === 'cz' ? 'Opravdu chcete smazat celý setlist?' : 'Are you sure you want to clear the entire setlist?';
            if (confirm(msg)) {
                loadedFromFile = null;
                activeScriptKeywords = [];
                renderAll();
            }
        });
    }
    // Tlačítko pro nahrání JSON souboru
    if (btnUploadJson && inputUploadJson) {
        // Kliknutí na grafické tlačítko otevře okno pro výběr souboru
        btnUploadJson.addEventListener('click', () => inputUploadJson.click());

        // Po výběru souboru spustíme načtení
        inputUploadJson.addEventListener('change', uploadScriptJson);
    }
    // Tlačítko pro stažení JSON souboru
    if (btnDownloadJson) {
        btnDownloadJson.addEventListener('click', downloadScriptJson);
    }

    // Vyhledávání a kategorie v Tvořiči
    if (searchInput) {
        searchInput.addEventListener('input', renderSidebar);
    }

    const creatorCatChips = document.querySelectorAll('#tvoric-category-filters .cat-filter-chip');
    creatorCatChips.forEach(chip => {
        chip.addEventListener('click', () => {
            creatorCatChips.forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            creatorCategoryFilter = chip.dataset.type || 'all';
            renderSidebar();
        });
    });

    renderAll();
});

// --- HLAVNÍ RENDEROVÁNÍ ---
function renderAll() {
    applyModeUI();
    renderSidebar();
    renderMiddleEditor();
    renderScriptValidationBar();
    updateUrlWithScript();
}

const recommendedCategoryTargets = {
    townsfolk: { name: 'Měšťanů', target: 13, icon: 'fa-shield-halved' },
    outsider: { name: 'Outsiderů', target: 4, icon: 'fa-mask' },
    minion: { name: 'Přisluhovačů', target: 4, icon: 'fa-skull' },
    demon: { name: 'Démonů', target: 4, icon: 'fa-ghost' }
};

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function renderScriptValidationBar() {
    const bar = document.getElementById('script-validation-bar');
    if (!bar) return;

    if (isViewMode) {
        bar.style.display = 'none';
        bar.innerHTML = '';
        return;
    }

    const warnings = [];
    Object.keys(recommendedCategoryTargets).forEach(type => {
        const count = rolesData.filter(r => r.type === type && activeScriptKeywords.includes(r.keyword)).length;
        const config = recommendedCategoryTargets[type];
        if (count < config.target) {
            warnings.push({
                type: type,
                name: config.name,
                count: count,
                target: config.target,
                isOver: false,
                message: `Doporučený počet ${config.name} ve skriptu je ${config.target} (aktuálně: ${count}/${config.target}).`
            });
        } else if (count > config.target) {
            warnings.push({
                type: type,
                name: config.name,
                count: count,
                target: config.target,
                isOver: true,
                message: `Skript obsahuje příliš mnoho ${config.name}! Maximální počet je ${config.target} (aktuálně: ${count}/${config.target}).`
            });
        }
    });

    if (warnings.length === 0) {
        bar.style.display = 'none';
        bar.innerHTML = '';
        return;
    }

    bar.style.display = 'flex';
    bar.innerHTML = warnings.map(w => `
        <div class="validation-warning-item" onclick="toggleValidationBubble(event, this)">
            <i class="fa-solid fa-triangle-exclamation validation-warning-icon-only ${w.isOver ? 'over-limit' : ''}" title="${escapeHtml(w.message)}"></i>
            <div class="validation-bubble">${escapeHtml(w.message)}</div>
        </div>
    `).join('');
}

function toggleValidationBubble(event, el) {
    if (event) event.stopPropagation();
    const bubble = el ? el.querySelector('.validation-bubble') : null;
    if (!bubble) return;

    const isActive = bubble.classList.contains('active');
    document.querySelectorAll('.validation-bubble.active').forEach(b => b.classList.remove('active'));

    if (!isActive) {
        bubble.classList.add('active');
    }
}

document.addEventListener('click', (e) => {
    if (!e.target.closest('.validation-warning-item')) {
        document.querySelectorAll('.validation-bubble.active').forEach(b => b.classList.remove('active'));
    }
});

function normalizeText(str) {
    if (!str) return '';
    return String(str)
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
}

// 1. LEVÝ SLOUPEC: Seznam postav k výběru
function renderSidebar() {
    if (!charListContainer) return;
    const searchText = searchInput ? normalizeText(searchInput.value) : '';

    charListContainer.innerHTML = '';

    const typeOrder = ['townsfolk', 'outsider', 'minion', 'demon', 'traveller', 'fabled', 'loric'];

    typeOrder.forEach(type => {
        if (creatorCategoryFilter !== 'all' && creatorCategoryFilter !== type) return;

        const rolesOfType = rolesData.filter(r => {
            const rType = (r.type || '').toLowerCase();
            const rEd = String(r.edition || '').toLowerCase();
            const kw = (r.keyword || '').toLowerCase();
            if (rType === 'special' || rEd === 'special' || rEd === '0' || kw === 'djinn' || kw === 'dusk' || kw === 'dawn' || kw === 'demoninfo' || kw === 'minioninfo') {
                return false;
            }
            return rType === type && normalizeText(getTranslation(r, 'name')).includes(searchText);
        });

        if (rolesOfType.length === 0) return;

        rolesOfType.sort((a, b) => getTranslation(a, 'name').localeCompare(getTranslation(b, 'name'), 'cs'));

        rolesOfType.forEach(role => {
            const isActive = activeScriptKeywords.includes(role.keyword);
            const div = document.createElement('div');
            div.onclick = () => toggleRole(role.keyword);

            const roleName = getTranslation(role, 'name');
            const abilityText = getTranslation(role, 'ability');
            const setupReminder = getTranslation(role, 'setup_reminder') || role.setup_reminder_cz || role.setup_reminder_eng || '';

            let fullTooltip = roleName;
            if (abilityText) {
                fullTooltip += `: ${abilityText}`;
                if (setupReminder) {
                    fullTooltip += ` ${setupReminder}`;
                }
            }
            div.title = fullTooltip;

            const romanEdition = (showAbilitiesInTvoric && role.edition && typeof getRomanNumeral === 'function') ? getRomanNumeral(role.edition) : '';
            const editionBadgeHtml = romanEdition ? `<span class="role-edition-badge">${romanEdition}</span>` : '';

            if (showAbilitiesInTvoric && abilityText) {
                let fullAbility = abilityText;
                if (setupReminder) {
                    fullAbility += ` ${setupReminder}`;
                }

                div.className = `char-item has-ability-view ${isActive ? 'active' : ''}`;
                div.innerHTML = `
                    ${editionBadgeHtml}
                    <img src="${getIconPath(role)}" onerror="this.src='${iconsPath}default.png'">
                    <div class="char-item-content">
                        <span class="char-item-name">${roleName}</span>
                        <div class="char-item-ability">${formatText(fullAbility)}</div>
                    </div>
                    <i class="fa-solid fa-check check-icon"></i>
                `;
            } else {
                div.className = `char-item ${isActive ? 'active' : ''}`;
                div.innerHTML = `
                    ${editionBadgeHtml}
                    <img src="${getIconPath(role)}" onerror="this.src='${iconsPath}default.png'">
                    <span>${roleName}</span>
                    <i class="fa-solid fa-check check-icon"></i>
                `;
            }

            charListContainer.appendChild(div);
        });
    });
}

// Přidání / Odebrání role
function toggleRole(keyword) {
    if (isViewMode) return;
    loadedFromFile = null;
    const index = activeScriptKeywords.indexOf(keyword);
    if (index > -1) {
        activeScriptKeywords.splice(index, 1);
    } else {
        activeScriptKeywords.push(keyword);
    }
    renderAll();
}

// Pomocná funkce pro tučný text v abilitách
function formatText(text) {
    if (!text) return "";
    let formatted = text.replace(/\*\*(.*?)\*\*/g, '<b>$1</b>');
    formatted = formatted.replace(/\[b\](.*?)\[\/b\]/g, '<b>$1</b>');
    return formatted;
}
// 2. PROSTŘEDNÍ SLOUPEC: Živý náhled v editoru
function renderMiddleEditor() {
    if (!editorRolesPreview) return;
    editorRolesPreview.innerHTML = '';

    const typeOrder = ['townsfolk', 'outsider', 'minion', 'demon', 'traveller', 'fabled', 'loric'];
    let hasExtraSectionsStarted = false;

    typeOrder.forEach(type => {
        const rolesInTeam = rolesData.filter(r => r.type === type && activeScriptKeywords.includes(r.keyword));
        if (rolesInTeam.length === 0) return;

        rolesInTeam.sort((a, b) => {
            const posA = a.setlist_position !== undefined ? a.setlist_position : 999;
            const posB = b.setlist_position !== undefined ? b.setlist_position : 999;
            return posA - posB;
        });
        // 1. Spočítáme postavy v týmu
        let count = rolesInTeam.length;

        // 2. Pokud generujeme Fabled (Legendy) a na skriptu jsou aktivní jinxy, přičteme 1 za automatického Djinna
        if (type === 'fabled' && typeof jinxData !== 'undefined') {
            const hasActiveJinxes = jinxData.some(j =>
                activeScriptKeywords.includes(j.who) && activeScriptKeywords.includes(j.target)
            );
            if (hasActiveJinxes) {
                count += 1;
            }
        }
        const groupDiv = document.createElement('div');

        // Přidání dělicí čáry před první extra sekci (Cestovatelé, Legendy nebo Loričtí)
        let extraClass = '';
        if (['traveller', 'fabled', 'loric'].includes(type) && !hasExtraSectionsStarted) {
            extraClass = ' extra-divider';
            hasExtraSectionsStarted = true;
        }

        let headerWarningHtml = '';
        if (!isViewMode && recommendedCategoryTargets[type]) {
            const config = recommendedCategoryTargets[type];
            if (count < config.target) {
                const msg = `Doporučený počet ${config.name} ve skriptu je ${config.target} (aktuálně: ${count}/${config.target}).`;
                headerWarningHtml = `<i class="fa-solid fa-triangle-exclamation header-warning-icon" title="${msg}"></i>`;
            } else if (count > config.target) {
                const msg = `Skript obsahuje příliš mnoho ${config.name}! Maximální počet je ${config.target} (aktuálně: ${count}/${config.target}).`;
                headerWarningHtml = `<i class="fa-solid fa-triangle-exclamation header-warning-icon over-limit" title="${msg}"></i>`;
            }
        }

        groupDiv.className = `team-group${extraClass}`;
        groupDiv.dataset.teamType = type; // Důležité pro snadné dohledání sekce Legend
        groupDiv.innerHTML = `<h3>${getTeamTitle(type)} (${count}) ${headerWarningHtml}</h3>`;

        rolesInTeam.forEach(role => {
            let jinxIconsHtml = '';
            if (typeof jinxData !== 'undefined') {
                const relevantJinxes = jinxData.filter(j => j.who === role.keyword && activeScriptKeywords.includes(j.target));
                relevantJinxes.forEach(j => {
                    const targetRole = rolesData.find(r => r.keyword === j.target);
                    if (targetRole) {
                        jinxIconsHtml += `<img src="${getIconPath(targetRole)}" class="jinx-marker-icon" title="Jinx: ${getTranslation(targetRole, 'name')}">`;
                    }
                });
            }

            const abilityHtml = formatText(getTranslation(role, 'ability'));
            let setupHtml = '';
            if (role.setup) {
                setupHtml = `<span class="setup-text"> ${getTranslation(role, 'setup_reminder')}</span>`;
            }

            const shouldShowEdition = !isViewMode || showSeriesInView;
            const romanEdition = (shouldShowEdition && typeof getRomanNumeral === 'function') ? getRomanNumeral(role.edition) : '';
            const editionBadgeHtml = romanEdition ? `<span class="role-edition-badge">${romanEdition}</span>` : '';
            const removeBtnHtml = isViewMode ? '' : `
                <button class="editor-role-remove" onclick="toggleRole('${role.keyword}')" title="Odebrat ze skriptu">
                  <i class="fa-solid fa-xmark"></i>
                </button>`;

            const card = document.createElement('div');
            card.className = 'editor-role-item';
            card.innerHTML = `
                ${editionBadgeHtml}
                <img src="${getIconPath(role)}" class="editor-role-icon" onerror="this.src='${iconsPath}default.png'">
                <div class="editor-role-text">
                  <span class="editor-role-name">${getTranslation(role, 'name')} ${jinxIconsHtml}</span>
                  <span class="editor-role-ability">${abilityHtml}${setupHtml}</span>
                </div>
                ${removeBtnHtml}
            `;
            groupDiv.appendChild(card);
        });

        editorRolesPreview.appendChild(groupDiv);
    });

    // --- VYKRASLENÍ DJINNA DO LEGEND ---
    if (typeof jinxData !== 'undefined') {
        const activeJinxes = [];

        jinxData.forEach(j => {
            if (activeScriptKeywords.includes(j.who) && activeScriptKeywords.includes(j.target)) {
                const char1 = rolesData.find(r => r.keyword === j.who);
                const char2 = rolesData.find(r => r.keyword === j.target);

                if (char1 && char2) {
                    activeJinxes.push({
                        char1Icon: getIconPath(char1),
                        char1Name: getTranslation(char1, 'name'),
                        char2Icon: getIconPath(char2),
                        char2Name: getTranslation(char2, 'name'),
                        reasonText: getTranslation(j, 'description') || j.reason || ""
                    });
                }
            }
        });

        updateDjinnJinxes(activeJinxes, hasExtraSectionsStarted);
    }
}
// --- POMOCNÉ FUNKCE ---
function getTranslation(obj, key) {
    return obj[key + '_' + currentLang] || obj[key + '_cz'] || obj[key + '_eng'] || "";
}

function getIconPath(role) {
    return `${iconsPath}${role.type}/${role.keyword}_icon.png`;
}

function getTeamTitle(type) {
    const titles = {
        townsfolk: currentLang === 'cz' ? 'Měšťané' : 'Townsfolk',
        outsider: currentLang === 'cz' ? 'Outsideři' : 'Outsiders',
        minion: currentLang === 'cz' ? 'Přisluhovači' : 'Minions',
        demon: currentLang === 'cz' ? 'Démoni' : 'Demons',
        traveller: currentLang === 'cz' ? 'Cestovatelé' : 'Travellers',
        fabled: currentLang === 'cz' ? 'Legendy' : 'Fabled',
        loric: currentLang === 'cz' ? 'Loričtí' : 'Loric'
    };
    return titles[type] || type;
}// Pomocná funkce pro vložení Djinna přímo do Legend
function updateDjinnJinxes(activeJinxes, hasExtraSectionsStarted) {
    const existingDjinn = document.getElementById('auto-djinn-container');
    if (existingDjinn) existingDjinn.remove();

    if (!activeJinxes || activeJinxes.length === 0) return;

    // Hledáme, zda už na stránce existuje sekce pro Legendy (fabled)
    let fabledGroup = editorRolesPreview.querySelector('[data-team-type="fabled"]');

    // Pokud sekce Legend ještě neexistuje, vytvoříme ji
    if (!fabledGroup) {
        fabledGroup = document.createElement('div');
        const extraClass = !hasExtraSectionsStarted ? ' extra-divider' : '';
        fabledGroup.className = `team-group${extraClass}`;
        fabledGroup.dataset.teamType = 'fabled';
        fabledGroup.innerHTML = `<h3>${getTeamTitle('fabled')} (1)</h3>`;
        editorRolesPreview.appendChild(fabledGroup);
    }

    // Vytvoříme blok Djinna bez jakýchkoliv oddělovacích čar
    const djinnContainer = document.createElement('div');
    djinnContainer.id = 'auto-djinn-container';
    djinnContainer.className = 'djinn-section';

    let html = `
        <div class="djinn-header-item">
            <img src="${iconsPath}fabled/djinn_icon.png" class="editor-role-icon djinn-main-icon" onerror="this.src='${iconsPath}default.png'" alt="Djinn">
            <div class="djinn-header-text">
                <div class="editor-role-name">Djinn</div>
                <div class="editor-role-ability">
                    ${currentLang === 'cz'
            ? 'Použijte speciální pravidlo Djinna. Všichni hráči vědí, jaké to je.'
            : "Use the Djinn's special rule. All players know what it is."}
                </div>
            </div>
        </div>
        <div class="djinn-jinx-list">
    `;

    activeJinxes.forEach(jinx => {
        html += `
            <div class="djinn-jinx-row">
                <div class="djinn-jinx-icons">
                    <img src="${jinx.char1Icon}" class="jinx-mini-icon" title="${jinx.char1Name}">
                    <img src="${jinx.char2Icon}" class="jinx-mini-icon" title="${jinx.char2Name}">
                </div>
                <div class="djinn-jinx-text">${jinx.reasonText}</div>
            </div>
        `;
    });

    html += `</div>`;
    djinnContainer.innerHTML = html;

    // Přidáme Djinna přímo do sekce Legend
    fabledGroup.appendChild(djinnContainer);
}

// --- URL SDÍLENÍ ---
function updateUrlWithScript() {
    const newUrl = new URL(window.location.href);

    if (loadedFromFile) {
        newUrl.searchParams.set('file', loadedFromFile);
        newUrl.searchParams.delete('script');
    } else {
        newUrl.searchParams.delete('file');
        if (activeScriptKeywords.length > 0 || scriptMeta.name || scriptMeta.author) {
            const payload = [{ id: "_meta", name: scriptMeta.name, author: scriptMeta.author }, ...activeScriptKeywords];
            const jsonStr = JSON.stringify(payload);
            const encoded = btoa(encodeURIComponent(jsonStr));
            newUrl.searchParams.set('script', encoded);
        } else {
            newUrl.searchParams.delete('script');
        }
    }

    if (isViewMode) {
        newUrl.searchParams.set('mode', 'view');
    } else {
        newUrl.searchParams.delete('mode');
    }

    window.history.replaceState({ path: newUrl.href }, '', newUrl.href);
}

function loadScriptFromUrl() {
    const urlParams = new URLSearchParams(window.location.search);
    const fileParam = urlParams.get('file');
    const scriptParam = urlParams.get('script');
    isViewMode = urlParams.get('mode') === 'view';

    if (fileParam) {
        loadedFromFile = fileParam;
        fetch(`./../data/saved-scripts/${fileParam}`, { cache: 'no-cache' })
            .then(res => res.json())
            .then(parsed => {
                if (Array.isArray(parsed)) {
                    if (parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0].id === '_meta') {
                        scriptMeta.name = parsed[0].name || "";
                        scriptMeta.author = parsed[0].author || "";
                        if (metaTitleInput) metaTitleInput.value = scriptMeta.name;
                        if (metaAuthorInput) metaAuthorInput.value = scriptMeta.author;
                        activeScriptKeywords = parsed.slice(1);
                    } else {
                        activeScriptKeywords = parsed;
                    }
                    renderAll();
                }
            })
            .catch(err => console.error("Chyba při načítání souboru skriptu z URL:", err));
        return;
    }

    if (!scriptParam) return;

    try {
        const jsonStr = decodeURIComponent(atob(scriptParam));
        const parsed = JSON.parse(jsonStr);
        if (parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0].id === '_meta') {
            scriptMeta.name = parsed[0].name || "";
            scriptMeta.author = parsed[0].author || "";
            if (metaTitleInput) metaTitleInput.value = scriptMeta.name;
            if (metaAuthorInput) metaAuthorInput.value = scriptMeta.author;
            activeScriptKeywords = parsed.slice(1);
        } else {
            activeScriptKeywords = parsed;
        }
    } catch (e) {
        console.error("Chyba při načítání skriptu z URL", e);
    }
}

function copyShareableLink() {
    updateUrlWithScript();
    navigator.clipboard.writeText(window.location.href).then(() => {
        alert("🔗 Odkaz na skript byl zkopírován!");
    });
}

// --- LOGIKA SKROLOVÁNÍ MEZI SEKCIAMI ---
function scrollToNextSection(direction) {
    const sections = Array.from(document.querySelectorAll('.team-group'));
    if (sections.length === 0) return;

    // Najdeme sekci, která je aktuálně nejblíže hornímu okraji okna
    // (s malou tolerancí 30px pro přesnost)
    const currentIndex = sections.findIndex(sec => {
        const rect = sec.getBoundingClientRect();
        return rect.top <= 120 && rect.bottom > 120;
    });

    let targetIndex = 0;

    if (direction === 'down') {
        if (currentIndex === -1) {
            // Pokud jsme úplně nahoře, skočíme na první sekci
            targetIndex = 0;
        } else {
            // Posun na další sekci (nepřetečeme přes konec)
            targetIndex = Math.min(currentIndex + 1, sections.length - 1);
        }
    } else if (direction === 'up') {
        if (currentIndex === -1 || currentIndex === 0) {
            // Pokud jsme na první sekci nebo nad ní, skrolujeme na úplný vrch stránky
            window.scrollTo({ top: 0, behavior: 'smooth' });
            return;
        } else {
            // Posun na předchozí sekci
            targetIndex = Math.max(currentIndex - 1, 0);
        }
    }

    const targetSection = sections[targetIndex];
    if (targetSection) {
        // Vypočítáme přesnou cílovou pozici skrolu s rezervou pro top lištu
        const targetPosition = targetSection.getBoundingClientRect().top + window.scrollY - 10;

        window.scrollTo({
            top: targetPosition,
            behavior: 'smooth'
        });
    }
}

// Navázání event listenerů po načtení DOMu
document.addEventListener('DOMContentLoaded', () => {
    // ... tvůj stávající kód uvnitř DOMContentLoaded ...

    const btnNavUp = document.getElementById('nav-up');
    const btnNavDown = document.getElementById('nav-down');

    if (btnNavUp) {
        btnNavUp.addEventListener('click', (e) => {
            e.preventDefault();
            scrollToNextSection('up');
        });
    }

    if (btnNavDown) {
        btnNavDown.addEventListener('click', (e) => {
            e.preventDefault();
            scrollToNextSection('down');
        });
    }
});
function formatReminderText(text) {
    if (!text) return "";
    const iconHtml = '<i class="fa-solid fa-circle reminder-token"></i>';
    return formatText(text.replaceAll("{reminder_token}", iconHtml));
}
// --- FUNKCE PRO VYTISKNUTÍ PŮVODNÍHO LAYOUTU ---
function printScript() {
    const printArea = document.getElementById('print-area');
    if (!printArea) return;

    // 1. Zcela přesná původní HTML šablona vložená do print-area
    printArea.innerHTML = `
        <section class="sheet" id="print-page-roles">
            <header class="script-header">
                <h1 id="print-script-title"></h1>
                <div class="script-author-line" id="print-author-line">by <span id="print-script-author"></span></div>
            </header>

            <div class="role-section"><h2 class="team-title" id="print-townsfolk_heading"></h2><div id="print-list-townsfolk" class="role-grid"></div></div>
            <div class="role-section"><h2 class="team-title" id="print-outsider_heading"></h2><div id="print-list-outsider" class="role-grid"></div></div>
            <div class="role-section"><h2 class="team-title" id="print-minion_heading"></h2><div id="print-list-minion" class="role-grid"></div></div>
            <div class="role-section"><h2 class="team-title" id="print-demon_heading"></h2><div id="print-list-demon" class="role-grid"></div></div>
            <div class="sheet-footer"><div class="footer-disclaimer" id="print-disclaimer_text"></div></div>
        </section>

        <section class="sheet" id="print-page-travellers">
            <div class="role-section" id="print-section-fabled">
                <h2 class="team-title" id="print-fabled_heading"></h2>
                <div id="print-list-fabled" class="role-grid"></div>
            </div>
            <div class="role-section" id="print-section-loric">
                <h2 class="team-title" id="print-loric_heading"></h2>
                <div id="print-list-loric" class="role-grid"></div>
            </div>
            <div class="role-section" id="print-section-traveller">
                <h2 class="team-title" id="print-traveller_heading"></h2>
                <div id="print-list-traveller" class="role-grid"></div>
            </div>

            <div class="setup-table-container" id="print-setup-table">
                <table class="setup-table">
                    <thead>
                        <tr><th id="print-players_heading"></th><th>5</th><th>6</th><th>7</th><th>8</th><th>9</th><th>10</th><th>11</th><th>12</th><th>13</th><th>14</th><th>15+</th></tr>
                    </thead>
                    <tbody>
                        <tr class="row-townsfolk"><td id="print-table-townsfolk"></td><td>3</td><td>3</td><td>5</td><td>5</td><td>5</td><td>7</td><td>7</td><td>7</td><td>9</td><td>9</td><td>9</td></tr>
                        <tr class="row-outsider"><td id="print-table-outsider"></td><td>0</td><td>1</td><td>0</td><td>1</td><td>2</td><td>0</td><td>1</td><td>2</td><td>0</td><td>1</td><td>2</td></tr>
                        <tr class="row-minion"><td id="print-table-minion"></td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>2</td><td>2</td><td>2</td><td>3</td><td>3</td><td>3</td></tr>
                        <tr class="row-demon"><td id="print-table-demon"></td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td><td>1</td></tr>
                    </tbody>
                </table>
            </div>
            <div class="sheet-footer"><div class="footer-script-name print-footer-name"></div></div>
        </section>

        <section class="sheet" id="print-page-first-night">
            <header class="script-header" style="margin-bottom: 0; justify-content: center;"><h1 id="print-firstnight_heading"></h1></header>
            <div class="night-list" id="print-list-first-night"></div>
            <div class="sheet-footer"><div class="footer-script-name print-footer-name"></div></div>
        </section>

        <section class="sheet" id="print-page-other-night">
            <header class="script-header" style="margin-bottom: 0; justify-content: center;"><h1 id="print-othernight_heading"></h1></header>
            <div class="night-list" id="print-list-other-night"></div>
            <div class="sheet-footer"><div class="footer-script-name print-footer-name"></div></div>
        </section>
    `;

    // 2. Naplnění metadat a skrytí prázdného "by", pokud není autor
    const scriptName = scriptMeta.name || "";
    document.getElementById('print-script-title').textContent = scriptName;
    document.querySelectorAll('.print-footer-name').forEach(el => el.textContent = scriptName);

    const authorLine = document.getElementById('print-author-line');
    if (scriptMeta.author) {
        document.getElementById('print-script-author').textContent = scriptMeta.author;
        authorLine.style.display = '';
    } else {
        authorLine.style.display = 'none'; // Opravuje chybu s visícím slovem "by"
    }

    // 3. Původní slovník a nadpisy
    const localHeadings = {
        "disclaimer_cz": "* Ne první noc", "disclaimer_eng": "* Not the first night",
        "outsider_eng": "Outsiders", "outsider_cz": "Outsideři",
        "townsfolk_eng": "Townsfolk", "townsfolk_cz": "Měšťané",
        "minion_eng": "Minions", "minion_cz": "Přisluhovači",
        "demon_eng": "Demons", "demon_cz": "Démoni",
        "traveller_cz": "Cestovatelé", "traveller_eng": "Travellers",
        "firstnight_cz": "První Noc", "firstnight_eng": "First Night",
        "othernight_cz": "Ostatní Noci", "othernight_eng": "Other Nights",
        "players_cz": "Hráčů", "players_eng": "Players",
        "fabled_cz": "Legendy", "fabled_eng": "Fabled",
        "loric_cz": "Loričtí", "loric_eng": "Loric"
    };
    const getHeading = (key) => localHeadings[key + '_' + currentLang] || localHeadings[key + '_cz'];

    document.getElementById('print-disclaimer_text').textContent = getHeading('disclaimer');
    ['townsfolk', 'outsider', 'minion', 'demon', 'fabled', 'loric', 'traveller', 'firstnight', 'othernight', 'players'].forEach(key => {
        const el = document.getElementById(`print-${key}_heading`);
        if (el) el.textContent = getHeading(key);
    });
    ['townsfolk', 'outsider', 'minion', 'demon'].forEach(key => {
        document.getElementById(`print-table-${key}`).textContent = getHeading(key);
    });

    // 4. Přesná kopie tvé původní funkce createRoleCard pro tisk
    function createOriginalRoleCard(role) {
        const name = getTranslation(role, 'name');
        const ability = formatText(getTranslation(role, 'ability'));
        const iconSrc = getIconPath(role);
        let setupHTML = role.setup ? `<span class="setup-text"> ${getTranslation(role, 'setup_reminder')}</span>` : '';
        let jinxIconsHtml = '';
        if (typeof jinxData !== 'undefined') {
            const relevantJinxes = jinxData.filter(j => j.who === role.keyword && activeScriptKeywords.includes(j.target));
            relevantJinxes.forEach(j => {
                const targetRole = rolesData.find(r => r.keyword === j.target);
                if (targetRole) jinxIconsHtml += `<img src="${getIconPath(targetRole)}" class="jinx-marker-icon">`;
            });
        }
        return `
        <div class="role-item ${role.type}">
            <img src="${iconSrc}" class="role-icon" onerror="this.src='${iconsPath}default.png'">
            <div class="role-text"><span class="role-name">${name}${jinxIconsHtml}</span><span class="role-ability">${ability}${setupHTML}</span></div>
        </div>`;
    }

    // 5. Třídění a dosazení rolí do DOMu
    const activeRoles = rolesData.filter(r => activeScriptKeywords.includes(r.keyword));
    activeRoles.sort((a, b) => (a.setlist_position !== undefined ? a.setlist_position : 999) - (b.setlist_position !== undefined ? b.setlist_position : 999));

    // 6. Dosazení rolí do DOMu
    let djinnIsActive = false;
    activeRoles.forEach(role => {
        const type = role.type ? role.type.toLowerCase() : 'unknown';
        const container = document.getElementById(`print-list-${type}`);
        if (container) container.innerHTML += createOriginalRoleCard(role);
    });

    // Djinn a Jinx list
    const listFabled = document.getElementById('print-list-fabled');
    if (typeof jinxData !== 'undefined') {
        const activeJinxes = jinxData.filter(jinx => activeScriptKeywords.includes(jinx.who) && activeScriptKeywords.includes(jinx.target));
        if (activeJinxes.length > 0) {
            const djinnRole = rolesData.find(r => r.keyword === 'djinn');
            if (djinnRole) {
                djinnIsActive = true;
                // Djinn card spans the full row (both columns)
                listFabled.innerHTML += `<div class="djinn-full-row">${createOriginalRoleCard(djinnRole)}</div>`;
                let jinxRowsHtml = '';
                activeJinxes.forEach(jinx => {
                    const desc = getTranslation(jinx, 'description') || jinx.reason || "";
                    const char1 = rolesData.find(r => r.keyword === jinx.who);
                    const char2 = rolesData.find(r => r.keyword === jinx.target);
                    const icon1 = char1 ? getIconPath(char1) : `${iconsPath}default.png`;
                    const icon2 = char2 ? getIconPath(char2) : `${iconsPath}default.png`;
                    jinxRowsHtml += `
                        <div class="jinx-item">
                            <div class="jinx-icons-wrapper"><img src="${icon1}" class="jinx-icon"><img src="${icon2}" class="jinx-icon"></div>
                            <div class="jinx-text">${desc}</div>
                        </div>`;
                });
                listFabled.innerHTML += `<div class="djinn-jinx-container">${jinxRowsHtml}</div>`;
            }
        }
    }

    // Skrytí sekcí druhé stránky, pokud jsou prázdné
    const hasFabled = document.getElementById('print-list-fabled').children.length > 0;
    document.getElementById('print-section-fabled').style.display = hasFabled ? '' : 'none';
    const hasLoric = document.getElementById('print-list-loric').children.length > 0;
    document.getElementById('print-section-loric').style.display = hasLoric ? '' : 'none';
    const hasTravel = document.getElementById('print-list-traveller').children.length > 0;
    document.getElementById('print-section-traveller').style.display = hasTravel ? '' : 'none';

    // 7. Noční listy (přesná kopie)
    function fillNightSheet(isFirstNight) {
        const container = document.getElementById(isFirstNight ? 'print-list-first-night' : 'print-list-other-night');
        let nightRoles = activeRoles.filter(r => (isFirstNight ? r.first_night_position : r.other_night_position) > 0);
        rolesData.filter(r => r.type === 'special').forEach(sp => {
            const pos = isFirstNight ? sp.first_night_position : sp.other_night_position;
            if (pos && pos > 0 && !nightRoles.includes(sp)) nightRoles.push(sp);
        });
        nightRoles.sort((a, b) => (isFirstNight ? a.first_night_position : a.other_night_position) - (isFirstNight ? b.first_night_position : b.other_night_position));

        nightRoles.forEach(item => {
            const name = getTranslation(item, 'name');
            const reminder = isFirstNight ? getTranslation(item, 'first_night_reminder') : getTranslation(item, 'other_night_reminder');
            const iconSrc = getIconPath(item);
            const special_class = item.type === "special" ? "special-icon" : "";
            container.innerHTML += `
            <div class="night-item">
                <img src="${iconSrc}" class="role-icon ${special_class}" onerror="this.src='${iconsPath}default.png'">
                <div class="night-text ${item.type}"><span class="role-name">${name}</span><span class="role-reminder">${formatReminderText(reminder)}</span></div>
            </div>`;
        });
    }
    fillNightSheet(true);
    fillNightSheet(false);

    // 8. Respektování checkboxů v UI
    const chkSetup = document.getElementById('chk-setup-table');
    if (chkSetup && !chkSetup.checked) {
        const setupTableEl = document.getElementById('print-setup-table');
        if (setupTableEl) setupTableEl.style.setProperty('display', 'none', 'important');
    }

    const chkTravellers = document.getElementById('chk-show-travellers');
    if (chkTravellers && !chkTravellers.checked) {
        const travEl = document.getElementById('print-page-travellers');
        if (travEl) travEl.style.setProperty('display', 'none', 'important');
    }

    const chkNight = document.getElementById('chk-show-night');
    if (chkNight && !chkNight.checked) {
        const fnEl = document.getElementById('print-page-first-night');
        const onEl = document.getElementById('print-page-other-night');
        if (fnEl) fnEl.style.setProperty('display', 'none', 'important');
        if (onEl) onEl.style.setProperty('display', 'none', 'important');
    }

    // KONEČNĚ: Vyvolání tisku (s malým zpožděním kvůli načtení DOMu)
    setTimeout(() => window.print(), 100);
}
// 2. Systémová ochrana pro náhodný refresh (F5) nebo zavření karty
window.addEventListener('beforeunload', (e) => {
    if (!isViewMode && activeScriptKeywords && activeScriptKeywords.length > 0) {
        const msg = currentLang === 'cz'
            ? 'Máš rozpracovaný skript. Opravdu chceš odejít? Pokud si neuložíš soubor nebo nezkopíruješ odkaz, skript bude ztracen!'
            : 'You have an unsaved script. Are you sure you want to leave? If you do not save the file or copy the link, the script will be lost!';

        e.preventDefault();
        e.returnValue = msg; // Nastavení tvojí hlášky
        return msg;
    }
});

// --- STAŽENÍ SKRIPTU VE FORMÁTU JSON ---
function downloadScriptJson() {
    if (!activeScriptKeywords || activeScriptKeywords.length === 0) {
        alert(currentLang === 'cz' ? 'Skript je prázdný, není co uložit!' : 'The script is empty, nothing to save!');
        return;
    }

    // Sestavení přesného formátu: na indexu 0 objekt _meta, pak pole stringů
    const payload = [
        {
            id: "_meta",
            author: scriptMeta.author || "Neznámý",
            name: scriptMeta.name || "Bez Názvu"
        },
        ...activeScriptKeywords
    ];

    const jsonString = JSON.stringify(payload, null, 4);
    const blob = new Blob([jsonString], { type: "application/json" });
    const url = URL.createObjectURL(blob);

    // Vytvoření dynamického odkazu ke stažení
    const a = document.createElement('a');
    a.href = url;

    // Název souboru podle názvu skriptu
    const fileName = (scriptMeta.name || "skript").toLowerCase().replace(/[^a-z0-9]/gi, '_');
    a.download = `${fileName}.json`;

    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

// --- NAHRÁNÍ SKRIPTU ZE SOUBORU JSON ---
function uploadScriptJson(event) {
    const file = event.target.files[0];
    if (!file) return;

    // Pokud je skript rozpracovaný, zkontrolujeme, zda ho uživatel chce přepsat
    if (activeScriptKeywords.length > 0) {
        const confirmMsg = currentLang === 'cz'
            ? 'Nahraním nového skriptu přepíšete váš stávající. Chcete pokračovat?'
            : 'Uploading a new script will overwrite your current one. Continue?';

        if (!confirm(confirmMsg)) {
            inputUploadJson.value = ''; // Vynulujeme výběr
            return;
        }
    }

    const reader = new FileReader();

    reader.onload = function (e) {
        try {
            const parsed = JSON.parse(e.target.result);

            if (!Array.isArray(parsed)) {
                throw new Error("Neznámý formát JSON souboru.");
            }

            // 1. Načtení metadat (první prvek v poli)
            if (parsed.length > 0 && typeof parsed[0] === 'object' && parsed[0].id === '_meta') {
                scriptMeta.name = parsed[0].name || "";
                scriptMeta.author = parsed[0].author || "";

                if (metaTitleInput) metaTitleInput.value = scriptMeta.name;
                if (metaAuthorInput) metaAuthorInput.value = scriptMeta.author;

                // Zbytek pole jsou klíčová slova rolí
                activeScriptKeywords = parsed.slice(1).filter(item => typeof item === 'string');
            } else {
                // Pokud _meta chybí, všechna pole bereme jako klíčová slova rolí
                activeScriptKeywords = parsed.filter(item => typeof item === 'string');
            }

            // 2. Překreslení celého editoru a aktualizace URL
            loadedFromFile = null;
            renderAll();

        } catch (err) {
            console.error("Chyba při zpracování JSON:", err);
            alert(currentLang === 'cz'
                ? 'Chyba při načítání souboru! Zkontrolujte, zda jde o platný JSON skriptu.'
                : 'Error loading file! Make sure it is a valid script JSON.');
        } finally {
            inputUploadJson.value = ''; // Vyčištění inputu pro možnost opakového nahrání stejného souboru
        }
    };

    reader.readAsText(file);
}

// --- OBSLUHA MOBILNÍCH ZÁSUVEK (DRAWERS) ---
function initMobileDrawers() {
    const charsBtn = document.getElementById('mobile-toggle-chars-btn');
    const toolsBtn = document.getElementById('mobile-toggle-tools-btn');
    const closeCharsBtn = document.getElementById('close-chars-drawer-btn');
    const closeToolsBtn = document.getElementById('close-tools-drawer-btn');
    const backdrop = document.getElementById('mobile-drawer-backdrop');

    const charsDrawer = document.querySelector('.editor-layout > aside:first-of-type');
    const toolsDrawer = document.querySelector('aside.editor-settings');

    function openDrawer(drawer) {
        closeAllDrawers();
        if (drawer) {
            drawer.classList.add('mobile-drawer-open');
        }
        if (backdrop) {
            backdrop.classList.add('active');
        }
        document.body.style.overflow = 'hidden';
    }

    function closeAllDrawers() {
        if (charsDrawer) charsDrawer.classList.remove('mobile-drawer-open');
        if (toolsDrawer) toolsDrawer.classList.remove('mobile-drawer-open');
        if (backdrop) backdrop.classList.remove('active');
        document.body.style.overflow = '';
    }

    if (charsBtn) {
        charsBtn.addEventListener('click', () => openDrawer(charsDrawer));
    }
    if (toolsBtn) {
        toolsBtn.addEventListener('click', () => openDrawer(toolsDrawer));
    }
    if (closeCharsBtn) {
        closeCharsBtn.addEventListener('click', closeAllDrawers);
    }
    if (closeToolsBtn) {
        closeToolsBtn.addEventListener('click', closeAllDrawers);
    }
    if (backdrop) {
        backdrop.addEventListener('click', closeAllDrawers);
    }
}