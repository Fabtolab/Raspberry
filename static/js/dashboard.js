
/* =========================================
   FAB.TO.LAB KPI MONITORING SYSTEM
   LIVE OPENCART DATA
========================================= */

const REFRESH_INTERVAL_MS = 60000;
const SLIDE_INTERVAL_MS = 5000;

let currentPanel = 0;
let rotationTimer = null;
let refreshTimer = null;


/* =========================================
   HELPERS
========================================= */

function byId(id) {
    return document.getElementById(id);
}

function number(value) {

    if (
        value === null ||
        value === undefined ||
        value === ""
    ) {
        return 0;
    }

    const parsed = Number(value);

    return Number.isFinite(parsed) ? parsed : 0;
}

function formatNumber(value) {

    return Math.round(number(value)).toLocaleString("en-IN");
}

function formatDecimal(value) {

    return number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}


/* =========================================
   API VALIDATION
========================================= */

function validateApiData(data) {

    if (!data || typeof data !== "object") {
        throw new Error("Invalid API response.");
    }

    if (data.success !== true) {
        throw new Error("OpenCart API request failed.");
    }

    if (!Array.isArray(data.products)) {
        throw new Error("Product data is missing.");
    }

    if (!data.kpis || typeof data.kpis !== "object") {
        throw new Error("KPI data is missing.");
    }

    if (
        data.kpis.negative_stock_count === undefined ||
        data.kpis.usd_inr_rate === undefined
    ) {
        throw new Error("Required KPI values are missing.");
    }

    if (number(data.kpis.usd_inr_rate) <= 0) {
        throw new Error("Invalid USD/INR exchange rate.");
    }
}


/* =========================================
   KPI 1: NEGATIVES
========================================= */

function renderNegativeStock(data) {

    const count = data.kpis.negative_stock_count;

    byId("negative-stock-count").textContent =
        formatNumber(count);
}


/* =========================================
   KPI 2: 0's TO BUY
========================================= */

function renderZeroToBuy(data) {

    const products = data.products;

    const zeroToBuyProducts = products.filter(product => {

        const productId = number(product.product_id);
        const storedQuantity = number(product.stored_quantity);
        const actualStock = number(product.actual_stock);

        return (
            productId !== 478 &&
            storedQuantity !== 0 &&
            storedQuantity !== 10000 &&
            actualStock === 0
        );

    });

    byId("zero-to-buy-count").textContent =
        formatNumber(zeroToBuyProducts.length);

    console.log(
        "0's TO BUY:",
        zeroToBuyProducts.length
    );
}


/* =========================================
   KPI 3: TODAY'S USD RATE
========================================= */

function renderUsdRate(data) {

    const rate = number(data.kpis.usd_inr_rate);

    byId("usd-inr-rate").textContent =
        "₹" + formatDecimal(rate);

    console.log("USD to INR rate:", rate);
}


/* =========================================
   UPDATE ALL KPI DATA
========================================= */

function updateDashboard(data) {

    validateApiData(data);

    renderNegativeStock(data);

    renderZeroToBuy(data);

    renderUsdRate(data);

    console.log(
        "Dashboard updated:",
        new Date().toLocaleString()
    );

    console.log(
        "Database source:",
        data.data_source
    );

    console.log(
        "Total products:",
        data.total_products
    );
}


/* =========================================
   CLEAR VALUES WHEN API FAILS
========================================= */

function clearDashboard() {

    byId("negative-stock-count").textContent = "--";

    byId("zero-to-buy-count").textContent = "--";

    byId("usd-inr-rate").textContent = "--";
}


/* =========================================
   PANEL ROTATION
   EVERY 5 SECONDS
========================================= */

function initializeRotation() {

    const panels = document.querySelectorAll(".panel");

    if (panels.length === 0) return;

    panels.forEach((panel, index) => {

        panel.classList.toggle(
            "active",
            index === 0
        );

    });

    currentPanel = 0;

    if (rotationTimer !== null) {
        clearInterval(rotationTimer);
    }

    rotationTimer = setInterval(() => {

        panels[currentPanel].classList.remove("active");

        currentPanel++;

        if (currentPanel >= panels.length) {
            currentPanel = 0;
        }

        panels[currentPanel].classList.add("active");

    }, SLIDE_INTERVAL_MS);
}


/* =========================================
   FETCH DATA FROM FLASK API
========================================= */

async function loadDashboard() {

    try {

        const response = await fetch(
            "/api/products?_=" + Date.now(),
            {
                method: "GET",
                cache: "no-store",
                headers: {
                    "Accept": "application/json",
                    "Cache-Control": "no-cache",
                    "Pragma": "no-cache"
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                "Flask API returned HTTP " + response.status
            );

        }

        const data = await response.json();

        updateDashboard(data);

    } catch (error) {

        console.error(
            "Dashboard loading error:",
            error
        );

        clearDashboard();
    }
}


/* =========================================
   INITIALIZE DASHBOARD
========================================= */

function initializeDashboard() {

    initializeRotation();

    loadDashboard();

    if (refreshTimer !== null) {
        clearInterval(refreshTimer);
    }

    refreshTimer = setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );
}


if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();

}
