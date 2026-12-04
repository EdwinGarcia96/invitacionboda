/**
 * Main wedding invitation UI controller.
 * Manages the envelope overlay, countdown timer, personalized RSVP flow,
 * and optional mock-mode developer toolbar.
 */
(function () {
    "use strict";

    var WEDDING_DATE_MS = new Date("2027-02-14T16:00:00-06:00").getTime();

    var state = {
        guestId: "",
        currentGuest: null,
        isSubmitting: false,
        isEnvelopeOpened: false,
        countdownTimerId: null
    };

    var dom = {};

    function cacheDom() {
        dom.envelopeModal = document.getElementById("envelope-modal");
        dom.envelope = document.getElementById("envelope");
        dom.envelopeGuestName = document.getElementById("envelope-guest-name");
        dom.envelopeSpotsText = document.getElementById("envelope-spots-text");
        dom.openEnvelopeBtn = document.getElementById("open-envelope-btn");

        dom.days = document.getElementById("days");
        dom.hours = document.getElementById("hours");
        dom.minutes = document.getElementById("minutes");
        dom.seconds = document.getElementById("seconds");

        dom.rsvpLoading = document.getElementById("rsvp-loading");
        dom.rsvpError = document.getElementById("rsvp-error");
        dom.rsvpErrorTitle = document.getElementById("rsvp-error-title");
        dom.rsvpErrorMessage = document.getElementById("rsvp-error-message");
        dom.rsvpRetryBtn = document.getElementById("rsvp-retry-btn");
        dom.rsvpContent = document.getElementById("rsvp-content");
        dom.rsvpGuestName = document.getElementById("rsvp-guest-name");
        dom.rsvpGuestAllowance = document.getElementById("rsvp-guest-allowance");
        dom.rsvpStatusBanner = document.getElementById("rsvp-status-banner");
        dom.rsvpStatusSummary = document.getElementById("rsvp-status-summary");
        dom.rsvpForm = document.getElementById("rsvpForm");
        dom.rsvpCompanionsGroup = document.getElementById("rsvp-companions-group");
        dom.rsvpCompanions = document.getElementById("rsvp-companions");
        dom.rsvpCompanionsHelper = document.getElementById("rsvp-companions-helper");
        dom.rsvpSubmitBtn = document.getElementById("rsvp-submit-btn");
        dom.rsvpFeedback = document.getElementById("rsvp-feedback");
    }

    function getQueryGuestId() {
        var params = new window.URLSearchParams(window.location.search);
        var rawId = params.get("id");
        return rawId ? rawId.trim() : "";
    }

    function hasCompanionAllowance(guest) {
        return Boolean(guest && guest.permiteAcompanantes && guest.maxAcompanantes > 0);
    }

    function padTwoDigits(value) {
        return value < 10 ? "0" + value : String(value);
    }

    /* ----------------------------------------------------------------------
     * Countdown Timer
     * -------------------------------------------------------------------- */
    function updateCountdown() {
        var now = Date.now();
        var distance = WEDDING_DATE_MS - now;

        if (distance <= 0) {
            dom.days.textContent = "00";
            dom.hours.textContent = "00";
            dom.minutes.textContent = "00";
            dom.seconds.textContent = "00";
            if (state.countdownTimerId) {
                window.clearInterval(state.countdownTimerId);
                state.countdownTimerId = null;
            }
            return;
        }

        var days = Math.floor(distance / (1000 * 60 * 60 * 24));
        var hours = Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        var minutes = Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60));
        var seconds = Math.floor((distance % (1000 * 60)) / 1000);

        dom.days.textContent = padTwoDigits(days);
        dom.hours.textContent = padTwoDigits(hours);
        dom.minutes.textContent = padTwoDigits(minutes);
        dom.seconds.textContent = padTwoDigits(seconds);
    }

    function initCountdown() {
        updateCountdown();
        state.countdownTimerId = window.setInterval(updateCountdown, 1000);
    }

    /* ----------------------------------------------------------------------
     * Envelope Modal
     * -------------------------------------------------------------------- */
    function openEnvelope() {
        if (state.isEnvelopeOpened || !dom.envelope || !dom.envelopeModal) {
            return;
        }
        state.isEnvelopeOpened = true;
        dom.envelope.classList.add("open");

        window.setTimeout(function () {
            dom.envelopeModal.classList.add("opacity-0", "pointer-events-none");
            window.setTimeout(function () {
                dom.envelopeModal.style.display = "none";
            }, 700);
        }, 900);
    }

    /* ----------------------------------------------------------------------
     * Envelope Guest Card Hydration
     * -------------------------------------------------------------------- */
    function renderEnvelopeLoading() {
        dom.envelopeGuestName.classList.add("loading-pulse");
        dom.envelopeGuestName.textContent = "Cargando tu invitación...";
        dom.envelopeSpotsText.textContent = "Verificando tu pase personalizado";
    }

    function renderEnvelopeGuest(guest) {
        dom.envelopeGuestName.classList.remove("loading-pulse");
        dom.envelopeGuestName.textContent = guest.nombre;

        dom.envelopeSpotsText.textContent = "";

        var prefix = document.createTextNode("Hemos reservado ");
        var highlight = document.createElement("strong");
        highlight.className = "text-gold-400";

        var suffixText;
        if (!hasCompanionAllowance(guest)) {
            highlight.textContent = "1 lugar";
            suffixText = " en tu honor";
        } else if (guest.maxAcompanantes === 1) {
            highlight.textContent = "2 lugares";
            suffixText = " en tu honor (tú + 1 acompañante)";
        } else {
            var totalSpots = 1 + guest.maxAcompanantes;
            highlight.textContent = totalSpots + " lugares";
            suffixText = " en tu honor (tú + " + guest.maxAcompanantes + " acompañantes)";
        }

        dom.envelopeSpotsText.appendChild(prefix);
        dom.envelopeSpotsText.appendChild(highlight);
        dom.envelopeSpotsText.appendChild(document.createTextNode(suffixText));
    }

    function renderEnvelopeError(errorCode) {
        dom.envelopeGuestName.classList.remove("loading-pulse");

        if (errorCode === "MISSING_ID") {
            dom.envelopeGuestName.textContent = "Invitación de Boda";
            dom.envelopeSpotsText.textContent =
                "Abre tu enlace personalizado para confirmar tu asistencia";
        } else if (errorCode === "NOT_FOUND") {
            dom.envelopeGuestName.textContent = "Enlace no reconocido";
            dom.envelopeSpotsText.textContent =
                "No encontramos tu pase, pero puedes abrir la invitación para ver los detalles";
        } else {
            dom.envelopeGuestName.textContent = "Bienvenido";
            dom.envelopeSpotsText.textContent =
                "No pudimos verificar tu pase ahora; podrás reintentar al confirmar";
        }
    }

    /* ----------------------------------------------------------------------
     * RSVP UI State & Form Helpers
     * -------------------------------------------------------------------- */
    function showRsvpLoading() {
        dom.rsvpLoading.classList.remove("hidden");
        dom.rsvpError.classList.add("hidden");
        dom.rsvpContent.classList.add("hidden");
    }

    function showRsvpError(result) {
        dom.rsvpLoading.classList.add("hidden");
        dom.rsvpContent.classList.add("hidden");
        dom.rsvpError.classList.remove("hidden");

        if (result.error === "MISSING_ID") {
            dom.rsvpErrorTitle.textContent = "Enlace sin código personal";
        } else if (result.error === "NOT_FOUND") {
            dom.rsvpErrorTitle.textContent = "Invitación no encontrada";
        } else if (result.error === "CONFIG_ERROR") {
            dom.rsvpErrorTitle.textContent = "Confirmación no disponible";
        } else {
            dom.rsvpErrorTitle.textContent = "No pudimos cargar tu invitación";
        }

        dom.rsvpErrorMessage.textContent =
            result.message || "Ocurrió un problema al consultar tu pase.";

        if (result.retryable) {
            dom.rsvpRetryBtn.classList.remove("hidden");
        } else {
            dom.rsvpRetryBtn.classList.add("hidden");
        }
    }

    function hideFeedback() {
        dom.rsvpFeedback.classList.add("hidden");
        dom.rsvpFeedback.classList.remove("rsvp-feedback--success", "rsvp-feedback--error");
        dom.rsvpFeedback.textContent = "";
    }

    function showFeedback(type, message) {
        dom.rsvpFeedback.classList.remove("hidden", "rsvp-feedback--success", "rsvp-feedback--error");
        dom.rsvpFeedback.classList.add(
            type === "success" ? "rsvp-feedback--success" : "rsvp-feedback--error"
        );
        dom.rsvpFeedback.textContent = message;
    }

    function getSelectedAttendance() {
        var checked = dom.rsvpForm.querySelector('input[name="asistencia"]:checked');
        return checked ? checked.value : "";
    }

    function setSelectedAttendance(value) {
        var radios = dom.rsvpForm.querySelectorAll('input[name="asistencia"]');
        radios.forEach(function (radio) {
            radio.checked = radio.value === value;
        });
    }

    function populateCompanionsSelect(maxCompanions) {
        dom.rsvpCompanions.textContent = "";

        for (var i = 0; i <= maxCompanions; i += 1) {
            var option = document.createElement("option");
            option.value = String(i);
            if (i === 0) {
                option.textContent = "Asistiré solo (0 acompañantes)";
            } else if (i === 1) {
                option.textContent = "1 acompañante";
            } else {
                option.textContent = i + " acompañantes";
            }
            dom.rsvpCompanions.appendChild(option);
        }

        dom.rsvpCompanionsHelper.textContent =
            maxCompanions === 1
                ? "Tu invitación incluye hasta 1 acompañante adicional."
                : "Tu invitación incluye hasta " + maxCompanions + " acompañantes adicionales.";
    }

    function updateCompanionsVisibility() {
        var guest = state.currentGuest;
        var attendance = getSelectedAttendance();
        var shouldShow = Boolean(hasCompanionAllowance(guest) && attendance === "SI");

        if (shouldShow) {
            dom.rsvpCompanionsGroup.classList.remove("hidden");
        } else {
            dom.rsvpCompanionsGroup.classList.add("hidden");
        }
    }

    function formatSavedStatusSummary(guest) {
        if (guest.asistira === "NO") {
            return "Indicaste que no podrás asistir";
        }

        if (guest.asistira === "SI") {
            if (!hasCompanionAllowance(guest)) {
                return "Confirmaste que asistirás solo";
            }
            if (guest.acompanantesConfirmados === 0) {
                return "Confirmaste que asistirás solo (0 acompañantes)";
            }
            if (guest.acompanantesConfirmados === null) {
                return "Confirmaste tu asistencia";
            }
            if (guest.acompanantesConfirmados === 1) {
                return "Confirmaste que asistirás con 1 acompañante";
            }
            return "Confirmaste que asistirás con " + guest.acompanantesConfirmados + " acompañantes";
        }

        return "";
    }

    function renderStatusBanner(guest) {
        var summary = formatSavedStatusSummary(guest);
        if (!summary) {
            dom.rsvpStatusBanner.classList.add("hidden");
            dom.rsvpStatusBanner.classList.remove(
                "rsvp-status-banner--confirmed",
                "rsvp-status-banner--declined"
            );
            return;
        }

        dom.rsvpStatusSummary.textContent = summary;
        dom.rsvpStatusBanner.classList.remove(
            "hidden",
            "rsvp-status-banner--confirmed",
            "rsvp-status-banner--declined"
        );
        dom.rsvpStatusBanner.classList.add(
            guest.asistira === "SI"
                ? "rsvp-status-banner--confirmed"
                : "rsvp-status-banner--declined"
        );
    }

    function updateSubmitButtonLabel(guest) {
        var hasResponded = guest && (guest.asistira === "SI" || guest.asistira === "NO");
        dom.rsvpSubmitBtn.textContent = hasResponded
            ? "Actualizar Confirmación"
            : "Enviar Confirmación";
    }

    function setFormDisabled(disabled) {
        dom.rsvpSubmitBtn.disabled = disabled;
        dom.rsvpCompanions.disabled = disabled;
        var radios = dom.rsvpForm.querySelectorAll('input[name="asistencia"]');
        radios.forEach(function (radio) {
            radio.disabled = disabled;
        });
    }

    function renderGuestAllowanceText(guest) {
        if (!hasCompanionAllowance(guest)) {
            return "Pase reservado: 1 lugar personal";
        }
        if (guest.maxAcompanantes === 1) {
            return "Pase reservado: 2 lugares (tú + 1 acompañante)";
        }
        return (
            "Pase reservado: " +
            (1 + guest.maxAcompanantes) +
            " lugares (tú + " +
            guest.maxAcompanantes +
            " acompañantes)"
        );
    }

    function hydrateRsvpGuest(guest) {
        state.currentGuest = guest;

        dom.rsvpGuestName.textContent = guest.nombre;
        dom.rsvpGuestAllowance.textContent = renderGuestAllowanceText(guest);

        if (hasCompanionAllowance(guest)) {
            populateCompanionsSelect(guest.maxAcompanantes);
        } else {
            dom.rsvpCompanions.textContent = "";
            dom.rsvpCompanionsHelper.textContent = "";
        }

        var initialAttendance =
            guest.asistira === "SI" || guest.asistira === "NO" ? guest.asistira : "SI";
        setSelectedAttendance(initialAttendance);

        if (hasCompanionAllowance(guest)) {
            var initialCompanions =
                guest.asistira === "SI" &&
                typeof guest.acompanantesConfirmados === "number" &&
                guest.acompanantesConfirmados >= 0 &&
                guest.acompanantesConfirmados <= guest.maxAcompanantes
                    ? String(guest.acompanantesConfirmados)
                    : "0";
            dom.rsvpCompanions.value = initialCompanions;
        }

        updateCompanionsVisibility();
        renderStatusBanner(guest);
        updateSubmitButtonLabel(guest);

        dom.rsvpLoading.classList.add("hidden");
        dom.rsvpError.classList.add("hidden");
        dom.rsvpContent.classList.remove("hidden");
    }

    function loadGuest() {
        renderEnvelopeLoading();
        showRsvpLoading();
        hideFeedback();

        window.WeddingRsvpApi.fetchGuest(state.guestId)
            .then(function (result) {
                if (result && result.ok && result.guest) {
                    renderEnvelopeGuest(result.guest);
                    hydrateRsvpGuest(result.guest);
                } else {
                    state.currentGuest = null;
                    renderEnvelopeError(result && result.error);
                    showRsvpError(
                        result || {
                            ok: false,
                            error: "NETWORK_ERROR",
                            message: "No pudimos cargar tu invitación. Por favor, intenta de nuevo.",
                            retryable: true
                        }
                    );
                }
            })
            .catch(function () {
                state.currentGuest = null;
                renderEnvelopeError("NETWORK_ERROR");
                showRsvpError({
                    ok: false,
                    error: "NETWORK_ERROR",
                    message: "Ocurrió un error inesperado al cargar tu invitación. Por favor, intenta de nuevo.",
                    retryable: true
                });
            });
    }

    function handleRsvpSubmit(event) {
        event.preventDefault();

        if (state.isSubmitting || !state.currentGuest) {
            return;
        }

        var asistira = getSelectedAttendance();
        if (asistira !== "SI" && asistira !== "NO") {
            showFeedback("error", "Por favor, selecciona si podrás asistir a nuestra boda.");
            return;
        }

        var allowsCompanions = hasCompanionAllowance(state.currentGuest);
        var acompanantesConfirmados = null;

        if (allowsCompanions && asistira === "SI") {
            var rawCompanions = String(
                dom.rsvpCompanions.value == null ? "" : dom.rsvpCompanions.value
            ).trim();
            var parsedValue = /^\d+$/.test(rawCompanions) ? Number(rawCompanions) : NaN;
            if (
                !isFinite(parsedValue) ||
                Math.floor(parsedValue) !== parsedValue ||
                parsedValue < 0 ||
                parsedValue > state.currentGuest.maxAcompanantes
            ) {
                showFeedback(
                    "error",
                    "Selecciona un número válido de acompañantes dentro de tu límite asignado."
                );
                return;
            }
            acompanantesConfirmados = parsedValue;
        }

        state.isSubmitting = true;
        hideFeedback();
        setFormDisabled(true);
        dom.rsvpSubmitBtn.textContent = "Guardando...";

        window.WeddingRsvpApi.saveRsvp({
            id: state.currentGuest.id,
            asistira: asistira,
            acompanantesConfirmados: acompanantesConfirmados
        })
            .then(function (result) {
                state.isSubmitting = false;
                setFormDisabled(false);

                if (result && result.ok && result.guest) {
                    hydrateRsvpGuest(result.guest);
                    var successMessage =
                        result.guest.asistira === "SI"
                            ? "¡Gracias por confirmar! Hemos guardado tu asistencia con mucho cariño."
                            : "Hemos registrado tu respuesta. Lamentamos que no puedas acompañarnos y agradecemos que nos hayas avisado.";
                    showFeedback("success", successMessage);
                } else {
                    updateSubmitButtonLabel(state.currentGuest);
                    showFeedback(
                        "error",
                        (result && result.message) ||
                            "No pudimos guardar tu confirmación. Por favor, intenta de nuevo."
                    );
                }
            })
            .catch(function () {
                state.isSubmitting = false;
                setFormDisabled(false);
                updateSubmitButtonLabel(state.currentGuest);
                showFeedback(
                    "error",
                    "Ocurrió un error inesperado al guardar tu confirmación. Por favor, intenta de nuevo."
                );
            });
    }

    /* ----------------------------------------------------------------------
     * Optional Mock-Mode Floating Developer Toolbar
     * -------------------------------------------------------------------- */
    function renderMockDevBar() {
        var config = window.WEDDING_CONFIG || {};
        if (!config.USE_MOCK_DATA) {
            return;
        }

        var mockGuests = config.MOCK_GUESTS || {};
        var guestIds = Object.keys(mockGuests);
        var activeId = state.guestId.toUpperCase();

        var bar = document.createElement("aside");
        bar.className = "mock-dev-bar";
        bar.setAttribute("aria-label", "Accesos rápidos de prueba");

        var label = document.createElement("span");
        label.className = "mock-dev-label";
        label.textContent = "Mock:";
        bar.appendChild(label);

        guestIds.forEach(function (id) {
            var link = document.createElement("a");
            link.href = "?id=" + encodeURIComponent(id);
            link.className =
                id.toUpperCase() === activeId
                    ? "mock-dev-chip mock-dev-chip--active"
                    : "mock-dev-chip";
            link.textContent = id;
            link.title = mockGuests[id].nombre || id;
            bar.appendChild(link);
        });

        var resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "mock-dev-reset";
        resetBtn.textContent = "Reset mock";
        resetBtn.addEventListener("click", function () {
            window.WeddingRsvpApi.resetMockData();
            loadGuest();
        });
        bar.appendChild(resetBtn);

        document.body.appendChild(bar);
    }

    /* ----------------------------------------------------------------------
     * Event Binding & Bootstrap
     * -------------------------------------------------------------------- */
    function bindEvents() {
        if (dom.openEnvelopeBtn) {
            dom.openEnvelopeBtn.addEventListener("click", openEnvelope);
        }

        if (dom.rsvpRetryBtn) {
            dom.rsvpRetryBtn.addEventListener("click", loadGuest);
        }

        if (dom.rsvpForm) {
            dom.rsvpForm.addEventListener("submit", handleRsvpSubmit);

            var radios = dom.rsvpForm.querySelectorAll('input[name="asistencia"]');
            radios.forEach(function (radio) {
                radio.addEventListener("change", function () {
                    updateCompanionsVisibility();
                    hideFeedback();
                });
            });
        }

        if (dom.rsvpCompanions) {
            dom.rsvpCompanions.addEventListener("change", hideFeedback);
        }
    }

    function init() {
        cacheDom();
        state.guestId = getQueryGuestId();
        bindEvents();
        initCountdown();
        renderMockDevBar();
        loadGuest();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }
})();
