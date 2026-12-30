
/* =========================================
   FAB.TO.LAB KPI MONITORING SYSTEM
========================================= */

const REFRESH_INTERVAL_MS = 60000;
const SLIDE_INTERVAL_MS = 5000;

let currentPanel = 0;
let rotationTimer = null;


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

    return Math.round(value).toLocaleString("en-IN");

}

function formatDecimal(value) {

    return Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 1,
        maximumFractionDigits: 1
    });

}


/* =========================================
   KPI 1: NEGATIVES
========================================= */

function calculateNegativeStock(products) {

    const negativeProducts = products.filter(product => {

        return number(product.stored_quantity) < 0;

    });

    const count = negativeProducts.length;

    byId("negative-stock-count").textContent =
        formatNumber(count);

    console.log("Negative stock products:", count);

}


/* =========================================
   KPI 2: NOT SOLD IN LAST 365 DAYS

   Uses actual API field:
   units_sold_365d

   Percentage =
   Products with zero sales in 365 days
   / Total active products * 100
========================================= */

function calculateNotSold(products) {

    if (!products || products.length === 0) {

        byId("not-sold-percentage").textContent = "--%";

        return;

    }

    // Check that the API supplies the 365-day field.
    const has365DayData = products.every(product => {

        return (
            product.units_sold_365d !== null &&
            product.units_sold_365d !== undefined &&
            product.units_sold_365d !== ""
        );

    });

    if (!has365DayData) {

        console.error(
            "Missing units_sold_365d in API response."
        );

        byId("not-sold-percentage").textContent = "--%";

        return;

    }

    // Products with no sales during the last 365 days.
    const notSoldProducts = products.filter(product => {

        return number(product.units_sold_365d) === 0;

    });

    const totalProducts = products.length;

    const notSoldCount = notSoldProducts.length;

    const percentage =
        (notSoldCount / totalProducts) * 100;

    byId("not-sold-percentage").textContent =
        formatDecimal(percentage) + "%";

    console.log("365-day sales analysis:");
    console.log("Total active products:", totalProducts);
    console.log("Not sold in last 365 days:", notSoldCount);
    console.log("Sold in last 365 days:",
        totalProducts - notSoldCount);
    console.log("Not sold percentage:",
        formatDecimal(percentage) + "%");

}


/* =========================================
   READ KPI VALUES FROM API
========================================= */

function getApiMetric(data, names) {

    const sources = [
        data.kpis,
        data.metrics,
        data
    ];

    for (const source of sources) {

        if (!source || typeof source !== "object") {
            continue;
        }

        for (const name of names) {

            if (
                source[name] !== undefined &&
                source[name] !== null &&
                source[name] !== ""
            ) {

                return source[name];

            }

        }

    }

    return null;

}


/* =========================================
   KPI 3: AVERAGE DELIVERY TIME
========================================= */

function renderAverageDelivery(data) {

    const value = getApiMetric(data, [
        "average_delivery_hours",
        "avg_delivery_hours",
        "average_delivery_time"
    ]);

    if (value === null) {

        byId("average-delivery").textContent = "--";

        return;

    }

    byId("average-delivery").textContent =
        formatDecimal(number(value));

}


/* =========================================
   KPI 4: SUCCESSFUL SALES
========================================= */

function renderSuccessfulSales(data) {

    const value = getApiMetric(data, [
        "successful_sales_percentage",
        "successful_sales",
        "success_rate"
    ]);

    if (value === null) {

        byId("successful-sales").textContent = "--%";

        return;

    }

    byId("successful-sales").textContent =
        formatDecimal(number(value)) + "%";

}


/* =========================================
   UPDATE ALL KPI DATA
========================================= */

function updateDashboard(data) {

    const products = data.products;

    calculateNegativeStock(products);

    calculateNotSold(products);

    renderAverageDelivery(data);

    renderSuccessfulSales(data);

}


/* =========================================
   FULL SCREEN ROTATION
   CHANGE EVERY 5 SECONDS
========================================= */

function initializeRotation() {

    const panels = document.querySelectorAll(".panel");

    if (panels.length === 0) return;

    panels.forEach((panel, index) => {

        panel.classList.toggle("active", index === 0);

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

        const response = await fetch("/api/products", {
            method: "GET",
            cache: "no-store"
        });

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

        updateDashboard(data);

        console.log(
            "Dashboard successfully updated:",
            data.products.length,
            "products"
        );

    } catch (error) {

        console.error(
            "Dashboard loading error:",
            error
        );

    }

}


/* =========================================
   INITIALIZE DASHBOARD
========================================= */

function initializeDashboard() {

    loadDashboard();

    initializeRotation();

    setInterval(
        loadDashboard,
        REFRESH_INTERVAL_MS
    );

}


/* =========================================
   START
========================================= */

if (document.readyState === "loading") {

    document.addEventListener(
        "DOMContentLoaded",
        initializeDashboard
    );

} else {

    initializeDashboard();

}
