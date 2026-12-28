
/* =========================================================
   FAB.TO.LAB - INVENTORY INTELLIGENCE SYSTEM
   Sales Analysis: Last 90 Days
   ========================================================= */


/* ---------------------------------------------------------
   DASHBOARD SETTINGS
   --------------------------------------------------------- */

const REFRESH_INTERVAL_MS = 60000;
const PRODUCT_ROTATION_INTERVAL_MS = 5000;

const ROWS_PER_PANEL = 4;

let currentPage = 0;
let dashboardProducts = [];

const LOW_STOCK_LIMIT = 10;
const MIN_GOOD_SALES_90D = 30;


/* ---------------------------------------------------------
   DOM HELPERS
   --------------------------------------------------------- */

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


function actualStock(value) {
    if (value === null || value === undefined || value === "") {
        return null;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : null;
}


function formatNumber(value) {
    return number(value).toLocaleString("en-IN");
}


function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, char => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };

        return entities[char];

    });

}


function getProductName(product) {

    return escapeHTML(
        product.name || "Unnamed Product"
    );

}


function getLastSoldDate(value) {

    if (!value) {
        return "Never";
    }

    const date = new Date(
        String(value).replace(" ", "T")
    );

    if (Number.isNaN(date.getTime())) {
        return "Unknown";
    }

    return date.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "2-digit"
    });

}


/* ---------------------------------------------------------
   UPDATE TABLE HEADINGS
   --------------------------------------------------------- */

function updateTableHeaders(tbodyId, headings) {

    const tbody = byId(tbodyId);

    if (!tbody) return;

    const table = tbody.closest("table");

    if (!table) return;

    const headerCells = table.querySelectorAll("thead th");

    headings.forEach((heading, index) => {

        if (headerCells[index]) {
            headerCells[index].textContent = heading;
        }

    });

}


/* ---------------------------------------------------------
   UPDATE PANEL COUNTS
   --------------------------------------------------------- */

function updateCount(elementId, count) {

    const element = byId(elementId);

    if (element) {
        element.textContent = formatNumber(count);
    }

}


/* ---------------------------------------------------------
   RENDER TABLE ROWS
   --------------------------------------------------------- */

function renderRows(tbodyId, products, columns, emptyMessage) {

    const tbody = byId(tbodyId);

    if (!tbody) return;

    if (!products.length) {

        tbody.innerHTML = `
            <tr>
                <td colspan="${columns.length}"
                    class="empty-message">
                    ${escapeHTML(emptyMessage)}
                </td>
            </tr>
        `;

        return;
    }

    // Calculate pages separately for each panel
    const totalPages = Math.ceil(
        products.length / ROWS_PER_PANEL
    );

    // Rotate within the available pages
    const pageIndex = currentPage % totalPages;

    const startIndex = pageIndex * ROWS_PER_PANEL;

    const visibleProducts = products.slice(
        startIndex,
        startIndex + ROWS_PER_PANEL
    );

    tbody.innerHTML = visibleProducts.map(product => {

        const cells = columns.map(column => {

            const value = column.value(product);

            const cssClass = column.className
                ? ` class="${column.className}"`
                : "";

            return `
                <td${cssClass} title="${escapeHTML(value)}">
                    ${escapeHTML(value)}
                </td>
            `;

        }).join("");

        return `<tr>${cells}</tr>`;

    }).join("");

}


/* ---------------------------------------------------------
   PANEL 1
   LOW STOCK - AVAILABLE

   Actual positive stock: 1 to 10 units.
   Products with sales in the last 90 days.
   --------------------------------------------------------- */

function renderLowStock(products) {

    const lowStockProducts = products.filter(product => {

        const stock = actualStock(product.actual_stock);

        return (
            stock !== null &&
            stock > 0 &&
            stock <= LOW_STOCK_LIMIT
        );

    });

    lowStockProducts.sort((a, b) => {

        const stockDifference =
            actualStock(a.actual_stock) -
            actualStock(b.actual_stock);

        if (stockDifference !== 0) {
            return stockDifference;
        }

        return number(b.units_sold_90d) -
               number(a.units_sold_90d);

    });

    updateCount(
        "lowStockCount",
        lowStockProducts.length
    );

    updateTableHeaders("lowStockRows", [
        "PRODUCT",
        "AVAILABLE STOCK",
        "SOLD / 90D"
    ]);

    renderRows(
        "lowStockRows",
        lowStockProducts,
        [
            {
                value: product => product.name
            },
            {
                value: product =>
                    formatNumber(product.actual_stock),
                className: "stock-warning"
            },
            {
                value: product =>
                    formatNumber(product.units_sold_90d)
            }
        ],
        "No low-stock products found"
    );

}


/* ---------------------------------------------------------
   PANEL 2
   NEGATIVE STOCK

   Most negative stock appears first.
   --------------------------------------------------------- */

function renderNegativeStock(products) {

    const negativeProducts = products.filter(product => {

        return number(product.stored_quantity) < 0;

    });

    negativeProducts.sort((a, b) => {

        return number(a.stored_quantity) -
               number(b.stored_quantity);

    });

    updateCount(
        "fastCount",
        negativeProducts.length
    );

    updateTableHeaders("fastRows", [
        "PRODUCT",
        "NEGATIVE STOCK",
        "SOLD / 90D"
    ]);

    renderRows(
        "fastRows",
        negativeProducts,
        [
            {
                value: product => product.name
            },
            {
                value: product =>
                    formatNumber(product.stored_quantity),
                className: "stock-danger"
            },
            {
                value: product =>
                    formatNumber(product.units_sold_90d)
            }
        ],
        "No negative-stock products found"
    );

}


/* ---------------------------------------------------------
   PANEL 3
   DEAD STOCK

   Actual positive stock but zero sales in 90 days.
   Highest available stock appears first.
   --------------------------------------------------------- */

function renderDeadStock(products) {

    const deadStockProducts = products.filter(product => {

        const stock = actualStock(product.actual_stock);

        const sold = number(product.units_sold_90d);

        return (
            stock !== null &&
            stock > 0 &&
            sold === 0
        );

    });

    deadStockProducts.sort((a, b) => {

        return actualStock(b.actual_stock) -
               actualStock(a.actual_stock);

    });

    updateCount(
        "deadCount",
        deadStockProducts.length
    );

    updateTableHeaders("deadRows", [
        "PRODUCT",
        "AVAILABLE STOCK",
        "LAST SOLD"
    ]);

    renderRows(
        "deadRows",
        deadStockProducts,
        [
            {
                value: product => product.name
            },
            {
                value: product =>
                    formatNumber(product.actual_stock)
            },
            {
                value: product =>
                    getLastSoldDate(product.last_sale_date)
            }
        ],
        "No dead-stock products found"
    );

}


/* ---------------------------------------------------------
   PANEL 4
   HIGH SALES - OUT OF STOCK

   Stored quantity = 1000 means zero stock.
   Minimum 30 units sold in last 90 days.
   Highest sales appear first.
   --------------------------------------------------------- */

function renderOutOfStock(products) {

    const rows = products
        .filter(product =>
            number(product.stored_quantity) === 1000 &&
            number(product.units_sold_90d) >= MIN_GOOD_SALES_90D
        )
        .sort((a, b) =>
            number(b.units_sold_90d) -
            number(a.units_sold_90d)
        );

    updateCount("replenishCount", rows.length);

    renderRows(
        "replenishRows",
        rows,
        [
            {
                value: product => product.name
            },
            {
                value: product =>
                    formatNumber(product.units_sold_90d)
            },
            {
                value: product =>
                    formatNumber(product.order_count_90d)
            }
        ],
        "No high-sales out-of-stock products found"
    );

}


/* ---------------------------------------------------------
   UPDATE DASHBOARD
   --------------------------------------------------------- */

function updateDashboard(products) {

    dashboardProducts = products;

    renderLowStock(products);

    renderNegativeStock(products);

    renderDeadStock(products);

    renderOutOfStock(products);

}


/* ---------------------------------------------------------
   ROTATE PRODUCTS
   --------------------------------------------------------- */

function rotateProducts() {

    if (!dashboardProducts.length) {
        return;
    }

    currentPage++;

    // Refresh all four panels using the next page
    updateDashboard(dashboardProducts);

    console.log(
        "Product rotation - Page:",
        currentPage + 1
    );

}


/* ---------------------------------------------------------
   CONNECTION STATUS
   --------------------------------------------------------- */

function setConnectionStatus(connected) {

    const status = byId("connectionStatus");

    if (!status) return;

    if (connected) {

        status.textContent = "CONNECTED";

        status.classList.remove("offline");

        status.classList.add("online");

    } else {

        status.textContent = "CONNECTION ERROR";

        status.classList.remove("online");

        status.classList.add("offline");

    }

}


/* ---------------------------------------------------------
   LAST UPDATED TIME
   --------------------------------------------------------- */

function updateLastUpdated() {

    const element = byId("lastUpdated");

    if (!element) return;

    element.textContent =
        "Last updated: " +
        new Date().toLocaleString("en-IN");

}


/* ---------------------------------------------------------
   FETCH PRODUCTS FROM FLASK API
   --------------------------------------------------------- */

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

        if (!data.success || !Array.isArray(data.products)) {

            throw new Error("Invalid API response");

        }

        updateDashboard(data.products);

        setConnectionStatus(true);

        updateLastUpdated();

        console.log(
            "Fab.to.Lab dashboard updated:",
            data.products.length,
            "products"
        );

    }

    catch (error) {

        console.error(
            "Dashboard loading error:",
            error
        );

        setConnectionStatus(false);

    }

}


/* ---------------------------------------------------------
   INITIALIZE DASHBOARD
   --------------------------------------------------------- */

function initializeDashboard() {

    // Initial API load
    loadDashboard();

    // Refresh OpenCart data every 60 seconds
    setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );

    // Rotate products every 5 seconds
    setInterval(
        rotateProducts,
        PRODUCT_ROTATION_INTERVAL_MS
    );

}


/* ---------------------------------------------------------
   START DASHBOARD
   --------------------------------------------------------- */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();

}
