/* =========================================
   FAB.TO.LAB INVENTORY MONITORING SYSTEM
   SALES ANALYSIS: LAST 365 DAYS
========================================= */

/* SETTINGS */

const REFRESH_INTERVAL_MS = 60000;
const PRODUCT_ROTATION_INTERVAL_MS = 5000;

const ROWS_PER_PANEL = 6;
const LOW_STOCK_LIMIT = 10;

let currentPage = 0;
let dashboardProducts = [];


/* HELPERS */

function byId(id) {
    return document.getElementById(id);
}

function number(value) {
    if (value === null || value === undefined || value === "") {
        return 0;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : 0;
}

function getSales(product) {
    return number(product.units_sold_365d);
}

function getActualStock(product) {
    if (
        product.actual_stock === null ||
        product.actual_stock === undefined ||
        product.actual_stock === ""
    ) {
        return null;
    }

    const stock = Number(product.actual_stock);

    return Number.isFinite(stock) ? stock : null;
}

function getProductName(product) {
    return product.name || "Unnamed Product";
}


/* RENDER PRODUCT NAMES */

function renderNames(elementId, products) {

    const list = byId(elementId);

    if (!list) return;

    list.innerHTML = "";

    if (products.length === 0) {
        const item = document.createElement("li");

        item.className = "empty";
        item.textContent = "No matching products found";

        list.appendChild(item);
        return;
    }

    const totalPages = Math.ceil(
        products.length / ROWS_PER_PANEL
    );

    const pageIndex = currentPage % totalPages;

    const startIndex = pageIndex * ROWS_PER_PANEL;

    const visibleProducts = products.slice(
        startIndex,
        startIndex + ROWS_PER_PANEL
    );

    visibleProducts.forEach(product => {

        const item = document.createElement("li");

        item.textContent = getProductName(product);
        item.title = getProductName(product);

        list.appendChild(item);

    });
}


/* PANEL 1: LOW STOCK */

function renderLowStock(products) {

    const rows = products
        .filter(product => {

            const stock = getActualStock(product);

            return (
                stock !== null &&
                stock >= 1 &&
                stock <= LOW_STOCK_LIMIT &&
                getSales(product) > 0
            );

        })
        .sort((a, b) => {

            return getSales(b) - getSales(a);

        });

    renderNames("lowStockRows", rows);
}


/* PANEL 2: NEGATIVE STOCK */

function renderNegativeStock(products) {

    const negativeCount = products.filter(product => {

        return number(product.stored_quantity) < 0;

    }).length;

    const element = byId("negative-stock-count");

    if (element) {
        element.textContent = negativeCount.toLocaleString("en-IN");
    }
}


/* PANEL 3: DEAD STOCK */

function renderDeadStock(products) {

    const rows = products
        .filter(product => {

            const stock = getActualStock(product);

            return (
                stock !== null &&
                stock > 0 &&
                getSales(product) === 0
            );

        })
        .sort((a, b) => {

            return (
                getActualStock(b) -
                getActualStock(a)
            );

        });

    renderNames("deadRows", rows);
}


/* PANEL 4: HIGH SALES - OUT OF STOCK */

function renderOutOfStock(products) {

    const rows = products
        .filter(product => {

            return (
                number(product.stored_quantity) === 1000 &&
                getSales(product) > 0
            );

        })
        .sort((a, b) => {

            return getSales(b) - getSales(a);

        });

    renderNames("replenishRows", rows);
}


/* UPDATE ALL PANELS */

function updateDashboard(products) {

    dashboardProducts = products;

    renderLowStock(products);
    renderNegativeStock(products);
    renderDeadStock(products);
    renderOutOfStock(products);

}


/* ROTATE PRODUCTS EVERY 5 SECONDS */

function rotateProducts() {

    if (dashboardProducts.length === 0) {
        return;
    }

    currentPage++;

    updateDashboard(dashboardProducts);

}


/* CONNECTION STATUS */

function setConnectionStatus(connected) {

    const status = byId("connectionStatus");
    const dot = byId("liveDot");

    if (!status || !dot) return;

    if (connected) {

        status.textContent = "LIVE";
        dot.classList.remove("offline");

    } else {

        status.textContent = "OFFLINE";
        dot.classList.add("offline");

    }

}


/* FETCH PRODUCTS FROM FLASK API */

async function loadDashboard() {

    try {

        const response = await fetch(
            "/api/products",
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!response.ok) {

            throw new Error(
                "Flask API returned HTTP " + response.status
            );

        }

        const data = await response.json();

        if (
            !data.success ||
            !Array.isArray(data.products)
        ) {

            throw new Error("Invalid API response");

        }

        currentPage = 0;

        updateDashboard(data.products);

        setConnectionStatus(true);

        console.log(
            "Dashboard updated:",
            data.products.length,
            "products"
        );

    }

    catch (error) {

        console.error("Dashboard loading error:", error);

        setConnectionStatus(false);

    }

}


/* INITIALIZE */

function initializeDashboard() {

    loadDashboard();

    setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );

    setInterval(
        rotateProducts,
        PRODUCT_ROTATION_INTERVAL_MS
    );

}


/* START */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();

}