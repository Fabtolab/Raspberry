
import json
import os
from pathlib import Path

from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

from flask import Flask, render_template, jsonify, make_response
from dotenv import load_dotenv


# ============================================================
# 1. PROJECT CONFIGURATION
# ============================================================

BASE_DIR = Path(__file__).resolve().parent
ENV_FILE = BASE_DIR / ".env"

load_dotenv(dotenv_path=ENV_FILE, override=True)

app = Flask(
    __name__,
    template_folder=str(BASE_DIR / "templates"),
    static_folder=str(BASE_DIR / "static")
)

app.config["TEMPLATES_AUTO_RELOAD"] = True
app.jinja_env.auto_reload = True

API_URL = "https://www.fabtolab.com/stock_api/products.php"

API_TIMEOUT = 60


# ============================================================
# 2. FETCH LIVE DATA FROM OPENCART PHP API
# ============================================================

def load_products():

    load_dotenv(dotenv_path=ENV_FILE, override=True)

    api_key = os.getenv("FABTOLAB_API_KEY", "").strip()

    if not api_key:
        raise RuntimeError(
            "API key missing. Check FABTOLAB_API_KEY in .env."
        )

    request = Request(
        API_URL,
        headers={
            "X-API-Key": api_key,
            "Accept": "application/json",
            "User-Agent": "FabtoLab-Inventory-Dashboard/1.0",
            "Cache-Control": "no-cache",
            "Pragma": "no-cache"
        },
        method="GET"
    )

    try:

        with urlopen(request, timeout=API_TIMEOUT) as response:

            response_text = response.read().decode("utf-8")

            try:
                data = json.loads(response_text)

            except json.JSONDecodeError as error:
                raise RuntimeError(
                    "OpenCart API returned invalid JSON."
                ) from error

    except HTTPError as error:

        if error.code in (401, 403):
            raise RuntimeError(
                f"API authentication failed ({error.code}). "
                "Check PHP API key and .env key."
            ) from error

        raise RuntimeError(
            f"OpenCart API HTTP error: {error.code}"
        ) from error

    except URLError as error:

        raise RuntimeError(
            f"Could not connect to OpenCart API: {error.reason}"
        ) from error

    except TimeoutError as error:

        raise RuntimeError(
            "OpenCart API request timed out."
        ) from error

    # --------------------------------------------------------
    # VALIDATE API RESPONSE
    # --------------------------------------------------------

    if not isinstance(data, dict):
        raise RuntimeError(
            "Unexpected API response format."
        )

    if not data.get("success"):
        raise RuntimeError(
            data.get(
                "error",
                "OpenCart API returned an unsuccessful response."
            )
        )

    if not isinstance(data.get("products"), list):
        raise RuntimeError(
            "API response does not contain a valid products list."
        )

    if not isinstance(data.get("kpis"), dict):
        raise RuntimeError(
            "API response does not contain valid KPI information."
        )

    kpis = data["kpis"]

    if "negative_stock_count" not in kpis:
        raise RuntimeError(
            "Negative stock count is missing from PHP API."
        )

    if "usd_inr_rate" not in kpis:
        raise RuntimeError(
            "USD exchange rate is missing from PHP API."
        )

    if (
        kpis["usd_inr_rate"] is None or
        float(kpis["usd_inr_rate"]) <= 0
    ):
        raise RuntimeError(
            "Invalid USD exchange rate received."
        )

    # --------------------------------------------------------
    # LOG LIVE API INFORMATION
    # --------------------------------------------------------

    app.logger.info(
        "Live OpenCart API loaded: Products=%s, Negative Stock=%s",
        data.get("total_products", 0),
        kpis.get("negative_stock_count", 0)
    )

    app.logger.info(
        "External USD/INR exchange rate: %s",
        kpis.get("usd_inr_rate")
    )

    return data


# ============================================================
# 3. DASHBOARD
# ============================================================

@app.route("/")
def dashboard():

    response = make_response(
        render_template("dashboard.html")
    )

    response.headers["Cache-Control"] = (
        "no-store, no-cache, must-revalidate, max-age=0"
    )

    response.headers["Pragma"] = "no-cache"
    response.headers["Expires"] = "0"

    return response


# ============================================================
# 4. LIVE PRODUCTS API
# ============================================================

@app.route("/api/products")
def get_products():

    try:

        data = load_products()

        response = jsonify(data)

        response.headers["Cache-Control"] = (
            "no-store, no-cache, must-revalidate, max-age=0"
        )

        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"

        return response

    except Exception as error:

        app.logger.exception(
            "Unable to fetch live Fab.to.Lab OpenCart data"
        )

        return jsonify({
            "success": False,
            "error": str(error)
        }), 502


# ============================================================
# 5. HEALTH CHECK
# ============================================================

@app.route("/api/health")
def health():

    return jsonify({
        "status": "running",
        "application": "Fab.to.Lab Inventory Dashboard"
    })


# ============================================================
# 6. API KEY CHECK
# ============================================================

@app.route("/api/check-key")
def check_key():

    api_key = os.getenv(
        "FABTOLAB_API_KEY",
        ""
    ).strip()

    return jsonify({
        "env_file_exists": ENV_FILE.exists(),
        "api_key_found": bool(api_key),
        "api_key_length": len(api_key)
    })


# ============================================================
# 7. RUN APPLICATION
# ============================================================

if __name__ == "__main__":

    print("==========================================")
    print("FAB.TO.LAB INVENTORY MONITORING SYSTEM")
    print("==========================================")

    print("Project folder:", BASE_DIR)
    print("Environment file exists:", ENV_FILE.exists())

    print(
        "API key status:",
        "FOUND" if os.getenv("FABTOLAB_API_KEY") else "MISSING"
    )

    print("OpenCart API:", API_URL)

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=False
    )
