/**
 * Wedding invitation runtime configuration.
 *
 * Deployment steps:
 * 1. Deploy apps-script/Code.gs as a Google Apps Script Web App.
 * 2. Paste the Web App URL into APPS_SCRIPT_URL below.
 * 3. Change USE_MOCK_DATA from true to false.
 */
window.WEDDING_CONFIG = {
    APPS_SCRIPT_URL: "https://script.google.com/macros/s/AKfycbyfIge0AqpkWj62JzWGnJ0kTLHuEQ5jk1X4OaKs_RZeE4S5-mPKaS0EaDliR_tG6F9F/exec",
    USE_MOCK_DATA: false,
    REQUEST_TIMEOUT_MS: 15000,
    MOCK_GUESTS: {}
};
