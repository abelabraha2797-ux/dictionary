let dictionary = null;

let mainEntries = [];
let subEntries = [];

let subentriesByParent = new Map();

let favorites = new Set();

const FAVORITES_KEY = "dictionaryFavorites";


/* =========================
   ELEMENTS
========================= */

const searchInput =
    document.getElementById("searchInput");

const results =
    document.getElementById("results");

const status =
    document.getElementById("status");

const clearButton =
    document.getElementById("clearButton");

const themeButton =
    document.getElementById("themeButton");

const favoritesButton =
    document.getElementById("favoritesButton");

const backButton =
    document.getElementById("backButton");


/* =========================
   FAVORITES
========================= */

function loadFavorites() {

    try {

        const saved =
            localStorage.getItem(FAVORITES_KEY);

        if (saved) {

            const ids = JSON.parse(saved);

            if (Array.isArray(ids)) {

                favorites = new Set(
                    ids.map(id => Number(id))
                );

            }

        }

    } catch (error) {

        console.error(
            "Could not load favorites:",
            error
        );

        favorites = new Set();
    }
}


function saveFavorites() {

    try {

        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify([...favorites])
        );

    } catch (error) {

        console.error(
            "Could not save favorites:",
            error
        );
    }
}


function isFavorite(id) {

    return favorites.has(Number(id));
}


function toggleFavorite(id) {

    id = Number(id);

    if (favorites.has(id)) {

        favorites.delete(id);

    } else {

        favorites.add(id);
    }

    saveFavorites();

    if (
        document.body.dataset.page ===
        "favorites"
    ) {

        showFavorites();

    } else {

        updateFavoriteButtons();
    }
}


function updateFavoriteButtons() {

    const buttons =
        document.querySelectorAll(
            ".favorite-button"
        );

    buttons.forEach(button => {

        const id =
            Number(button.dataset.id);

        if (isFavorite(id)) {

            button.textContent = "★";

            button.classList.add(
                "favorite-active"
            );

        } else {

            button.textContent = "☆";

            button.classList.remove(
                "favorite-active"
            );
        }

    });
}


/* =========================
   LOAD DICTIONARY
========================= */

async function loadDictionary() {

    try {

        status.textContent =
            "Loading dictionary...";


        const response =
            await fetch("dictionary.json");


        if (!response.ok) {

            throw new Error(
                "Could not load dictionary.json"
            );
        }


        dictionary =
            await response.json();


        mainEntries =
            dictionary.mainentries || [];

        subEntries =
            dictionary.subentries || [];


        /* Build subentry index */

        subentriesByParent =
            new Map();


        for (const sub of subEntries) {

            const parentId =
                Number(sub.parentid);


            if (
                !subentriesByParent.has(
                    parentId
                )
            ) {

                subentriesByParent.set(
                    parentId,
                    []
                );
            }


            subentriesByParent
                .get(parentId)
                .push(sub);
        }


        status.textContent =
            `${mainEntries.length.toLocaleString()} main entries loaded`;


        console.log(
            "Dictionary loaded"
        );

        console.log(
            "Main entries:",
            mainEntries.length
        );

        console.log(
            "Subentries:",
            subEntries.length
        );


        showWelcome();


    } catch (error) {

        console.error(error);

        status.textContent =
            "Failed to load dictionary.";


        results.innerHTML = `

            <div class="no-results">

                <div class="welcome-icon">
                    ⚠️
                </div>

                <h2>
                    Dictionary could not be loaded
                </h2>

                <p>
                    Make sure dictionary.json is in the
                    same folder as index.html.
                </p>

            </div>

        `;
    }
}


/* =========================
   SEARCH
========================= */

function searchDictionary(query) {

    query =
        query.trim().toLowerCase();


    results.innerHTML = "";


    if (!query) {

        showWelcome();

        return;
    }


    const exactMatches = [];

    const startsWithMatches = [];

    const containsMatches = [];

    const otherMatches = [];


    const addedIds =
        new Set();


    /* =========================
       MAIN ENTRIES
    ========================= */

    for (const item of mainEntries) {

        const id =
            Number(item._id);


        const entry =
            String(item.entry || "")
                .trim()
                .toLowerCase();


        const pronunciation =
            String(item.pronunc || "")
                .toLowerCase();


        const definition =
            String(item.def || "")
                .toLowerCase();


        if (!entry) {
            continue;
        }


        if (entry === query) {

            exactMatches.push(item);

            addedIds.add(id);

        } else if (
            entry.startsWith(query)
        ) {

            startsWithMatches.push(item);

            addedIds.add(id);

        } else if (
            entry.includes(query)
        ) {

            containsMatches.push(item);

            addedIds.add(id);

        } else if (
            pronunciation.includes(query) ||
            definition.includes(query)
        ) {

            otherMatches.push(item);

            addedIds.add(id);
        }
    }


    /* =========================
       SUBENTRIES
    ========================= */

    const matchingParents =
        new Set();


    for (const sub of subEntries) {

        const entry =
            String(sub.entry || "")
                .trim()
                .toLowerCase();


        const pronunciation =
            String(sub.pronunc || "")
                .toLowerCase();


        const definition =
            String(sub.def || "")
                .toLowerCase();


        const matches =

            entry === query ||

            entry.startsWith(query) ||

            entry.includes(query) ||

            pronunciation.includes(query) ||

            definition.includes(query);


        if (matches) {

            matchingParents.add(
                Number(sub.parentid)
            );
        }
    }


    /* Add parents of matching subentries */

    for (const item of mainEntries) {

        const id =
            Number(item._id);


        if (
            matchingParents.has(id) &&
            !addedIds.has(id)
        ) {

            otherMatches.push(item);

            addedIds.add(id);
        }
    }


    /* =========================
       FINAL RESULTS
    ========================= */

    const finalResults = [

        ...exactMatches,

        ...startsWithMatches,

        ...containsMatches,

        ...otherMatches

    ];


    const limitedResults =
        finalResults.slice(0, 50);


    status.textContent =
        `${finalResults.length} result${
            finalResults.length === 1
                ? ""
                : "s"
        }`;


    /* =========================
       NO RESULTS
    ========================= */

    if (limitedResults.length === 0) {

        results.innerHTML = `

            <div class="no-results">

                <div class="welcome-icon">
                    🔎
                </div>

                <h2>
                    No results
                </h2>

                <p>
                    No dictionary entry was found for
                    "<strong>${escapeHTML(query)}</strong>"
                </p>

            </div>

        `;

        return;
    }


    /* =========================
       DISPLAY RESULTS
    ========================= */

    for (const item of limitedResults) {

        const id =
            Number(item._id);


        const relatedSubentries =
            subentriesByParent.get(id) || [];


        displayEntry(
            item,
            relatedSubentries
        );
    }


    updateFavoriteButtons();
}


/* =========================
   DISPLAY ENTRY
========================= */

function displayEntry(
    item,
    relatedSubentries
) {

    const id =
        Number(item._id);


    const card =
        document.createElement("article");


    card.className = "card";


    /* =========================
       SUBENTRIES
    ========================= */

    let subentriesHTML = "";


    if (relatedSubentries.length > 0) {

        subentriesHTML = `

            <div class="subentries">

                <div class="subentries-title">
                    Related entries
                </div>

                ${relatedSubentries.map(
                    sub => `

                    <div class="subentry">

                        <div class="subentry-word">
                            ${escapeHTML(
                                sub.entry || ""
                            )}
                        </div>


                        ${
                            sub.pronunc
                            ? `
                                <div class="subentry-pronunciation">
                                    ${escapeHTML(
                                        sub.pronunc
                                    )}
                                </div>
                              `
                            : ""
                        }


                        ${
                            sub.partofsp
                            ? `
                                <span class="part-of-speech">
                                    ${escapeHTML(
                                        sub.partofsp
                                    )}
                                </span>
                              `
                            : ""
                        }


                        ${
                            sub.def
                            ? `
                                <div class="subentry-definition">
                                    ${escapeHTML(
                                        sub.def
                                    )}
                                </div>
                              `
                            : ""
                        }

                    </div>

                `
                ).join("")}

            </div>

        `;
    }


    /* =========================
       MAIN ENTRY
    ========================= */

    card.innerHTML = `

        <div class="entry-top">

            <div>

                <div class="entry">
                    ${escapeHTML(
                        item.entry || ""
                    )}
                </div>


                ${
                    item.pronunc
                    ? `
                        <div class="pronunciation">
                            ${escapeHTML(
                                item.pronunc
                            )}
                        </div>
                      `
                    : ""
                }

            </div>


            <button
                class="favorite-button ${
                    isFavorite(id)
                        ? "favorite-active"
                        : ""
                }"
                type="button"
                data-id="${id}"
                title="${
                    isFavorite(id)
                        ? "Remove from favorites"
                        : "Add to favorites"
                }"
                aria-label="${
                    isFavorite(id)
                        ? "Remove from favorites"
                        : "Add to favorites"
                }"
            >
                ${
                    isFavorite(id)
                        ? "★"
                        : "☆"
                }
            </button>

        </div>


        ${
            item.partofsp
            ? `
                <span class="part-of-speech">
                    ${escapeHTML(
                        item.partofsp
                    )}
                </span>
              `
            : ""
        }


        ${
            item.supportinfo
            ? `
                <div class="support">
                    ${escapeHTML(
                        item.supportinfo
                    )}
                </div>
              `
            : ""
        }


        ${
            item.def
            ? `
                <div class="definition">
                    ${escapeHTML(
                        item.def
                    )}
                </div>
              `
            : ""
        }


        ${subentriesHTML}

    `;


    /* =========================
       FAVORITE BUTTON EVENT
    ========================= */

    const favoriteButton =
        card.querySelector(
            ".favorite-button"
        );


    favoriteButton.addEventListener(
        "click",
        function () {

            toggleFavorite(id);

        }
    );


    results.appendChild(card);
}


/* =========================
   WELCOME
========================= */

function showWelcome() {

    status.textContent =
        `${mainEntries.length.toLocaleString()} main entries loaded`;


    results.innerHTML = `

        <div class="welcome">

            <div class="welcome-icon">
                📖
            </div>

            <h2>
                Welcome
            </h2>

            <p>
                Search for an English or Tigrinya word
                to see its meaning.
            </p>

        </div>

    `;
}


/* =========================
   FAVORITES PAGE
========================= */

function showFavorites() {

    if (!dictionary) {

        return;
    }


    document.body.dataset.page =
        "favorites";


    favoritesButton.style.display =
        "none";

    backButton.style.display =
        "inline-block";


    searchInput.value = "";

    clearButton.style.display =
        "none";


    results.innerHTML = "";


    const favoriteEntries =
        mainEntries.filter(
            item =>
                favorites.has(
                    Number(item._id)
                )
        );


    status.textContent =
        `${favoriteEntries.length} favorite${
            favoriteEntries.length === 1
                ? ""
                : "s"
        }`;


    if (
        favoriteEntries.length === 0
    ) {

        results.innerHTML = `

            <div class="welcome">

                <div class="welcome-icon">
                    ☆
                </div>

                <h2>
                    No favorites yet
                </h2>

                <p>
                    Search for a word and tap ☆
                    to save it here.
                </p>

            </div>

        `;

        return;
    }


    for (
        const item of favoriteEntries
    ) {

        const id =
            Number(item._id);


        const relatedSubentries =
            subentriesByParent.get(id) || [];


        displayEntry(
            item,
            relatedSubentries
        );
    }


    updateFavoriteButtons();
}


/* =========================
   BACK TO DICTIONARY
========================= */

function closeFavorites() {

    document.body.dataset.page =
        "dictionary";


    favoritesButton.style.display =
        "inline-block";

    backButton.style.display =
        "none";


    searchInput.value = "";

    clearButton.style.display =
        "none";


    showWelcome();
}


/* =========================
   CLEAR
========================= */

clearButton.addEventListener(
    "click",
    function () {

        searchInput.value = "";

        clearButton.style.display =
            "none";

        searchInput.focus();

        searchDictionary("");

    }
);


/* =========================
   SEARCH INPUT
========================= */

searchInput.addEventListener(
    "input",
    function () {

        const query =
            searchInput.value;


        clearButton.style.display =
            query
                ? "block"
                : "none";


        searchDictionary(query);

    }
);


/* =========================
   FAVORITES BUTTON
========================= */

favoritesButton.addEventListener(
    "click",
    function () {

        showFavorites();

    }
);


/* =========================
   BACK BUTTON
========================= */

backButton.addEventListener(
    "click",
    function () {

        closeFavorites();

    }
);


/* =========================
   DARK MODE
========================= */

function updateThemeIcon() {

    if (
        document.body.classList.contains(
            "dark"
        )
    ) {

        themeButton.textContent =
            "☀️";

    } else {

        themeButton.textContent =
            "🌙";
    }
}


themeButton.addEventListener(
    "click",
    function () {

        document.body.classList.toggle(
            "dark"
        );


        const dark =
            document.body.classList.contains(
                "dark"
            );


        localStorage.setItem(
            "darkMode",
            dark
                ? "true"
                : "false"
        );


        updateThemeIcon();

    }
);


/* =========================
   RESTORE DARK MODE
========================= */

if (
    localStorage.getItem(
        "darkMode"
    ) === "true"
) {

    document.body.classList.add(
        "dark"
    );
}


updateThemeIcon();


/* =========================
   ESCAPE HTML
========================= */

function escapeHTML(value) {

    return String(value)

        .replace(
            /&/g,
            "&amp;"
        )

        .replace(
            /</g,
            "&lt;"
        )

        .replace(
            />/g,
            "&gt;"
        )

        .replace(
            /"/g,
            "&quot;"
        )

        .replace(
            /'/g,
            "&#039;"
        );
}


/* =========================
   START
========================= */

loadFavorites();

loadDictionary();
/* =========================
   SERVICE WORKER
========================= */

if ("serviceWorker" in navigator) {

    window.addEventListener(
        "load",
        () => {

            navigator.serviceWorker
                .register("./service-worker.js")
                .then(registration => {

                    console.log(
                        "Service Worker registered:",
                        registration.scope
                    );

                })
                .catch(error => {

                    console.error(
                        "Service Worker registration failed:",
                        error
                    );

                });

        }
    );
}