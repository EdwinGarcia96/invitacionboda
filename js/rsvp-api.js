/**
 * RSVP API client supporting local mock storage and Google Apps Script Web App.
 * Exposes window.WeddingRsvpApi without ES modules so it works over HTTP and file://.
 */
(function () {
    "use strict";

    var MOCK_STORAGE_KEY = "wedding_rsvp_mock_v1";
    var MOCK_DELAY_MS = 140;
    var memoryMockStore = null;

    function getConfig() {
        return window.WEDDING_CONFIG || {};
    }

    function normalizeId(rawId) {
        return String(rawId == null ? "" : rawId).trim().toUpperCase();
    }

    function normalizeAttendance(rawValue) {
        var cleaned = String(rawValue == null ? "" : rawValue)
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .trim()
            .toUpperCase();
        if (cleaned === "SI" || cleaned === "NO") {
            return cleaned;
        }
        return "";
    }

    function parseNonNegativeInt(rawValue) {
        if (rawValue === null || rawValue === undefined || rawValue === "" || typeof rawValue === "boolean") {
            return 0;
        }
        var num = Number(rawValue);
        if (!isFinite(num) || Math.floor(num) !== num || num < 0) {
            return 0;
        }
        return num;
    }

    function parseStrictNonNegativeInt(rawValue) {
        if (typeof rawValue === "number") {
            return isFinite(rawValue) && Math.floor(rawValue) === rawValue && rawValue >= 0 ? rawValue : null;
        }
        if (typeof rawValue === "string") {
            var trimmed = rawValue.trim();
            if (!/^\d+$/.test(trimmed)) {
                return null;
            }
            return parseInt(trimmed, 10);
        }
        return null;
    }

    function normalizeGuest(rawGuest) {
        var permite = Boolean(rawGuest && rawGuest.permiteAcompanantes);
        var maxCompanions = permite ? parseNonNegativeInt(rawGuest.maxAcompanantes) : 0;
        var hasCompanions = permite && maxCompanions > 0;
        var asistira = normalizeAttendance(rawGuest && rawGuest.asistira);
        var confirmed = null;

        if (asistira === "SI" && hasCompanions) {
            var parsed = parseStrictNonNegativeInt(rawGuest.acompanantesConfirmados);
            if (parsed !== null && parsed <= maxCompanions) {
                confirmed = parsed;
            }
        }

        return {
            id: String(rawGuest && rawGuest.id != null ? rawGuest.id : "").trim(),
            nombre: String(rawGuest && rawGuest.nombre != null ? rawGuest.nombre : "").trim(),
            permiteAcompanantes: permite,
            maxAcompanantes: maxCompanions,
            asistira: asistira,
            acompanantesConfirmados: confirmed
        };
    }

    function buildSeedMockStore() {
        var config = getConfig();
        var seed = config.MOCK_GUESTS || {};
        var store = {};

        Object.keys(seed).forEach(function (key) {
            var normalizedKey = normalizeId(key);
            store[normalizedKey] = normalizeGuest(seed[key]);
        });

        return store;
    }

    function readMockStore() {
        var seedStore = buildSeedMockStore();

        try {
            var serialized = window.localStorage.getItem(MOCK_STORAGE_KEY);
            if (serialized) {
                var parsed = JSON.parse(serialized);
                if (parsed && typeof parsed === "object") {
                    Object.keys(seedStore).forEach(function (key) {
                        if (!parsed[key]) {
                            parsed[key] = seedStore[key];
                        } else {
                            parsed[key] = normalizeGuest(parsed[key]);
                        }
                    });
                    memoryMockStore = parsed;
                    return parsed;
                }
            }
        } catch (err) {
            // Fall back to in-memory store if localStorage is unavailable.
        }

        if (!memoryMockStore) {
            memoryMockStore = seedStore;
        }
        return memoryMockStore;
    }

    function writeMockStore(store) {
        memoryMockStore = store;
        try {
            window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(store));
        } catch (err) {
            // Keep in-memory state when localStorage writes are blocked.
        }
    }

    function resetMockData() {
        var freshStore = buildSeedMockStore();
        memoryMockStore = freshStore;
        try {
            window.localStorage.removeItem(MOCK_STORAGE_KEY);
        } catch (err) {
            // Ignore storage errors in restricted environments.
        }
        return freshStore;
    }

    function delay(ms) {
        return new Promise(function (resolve) {
            window.setTimeout(resolve, ms);
        });
    }

    function fetchGuestMock(rawId) {
        var id = normalizeId(rawId);

        return delay(MOCK_DELAY_MS).then(function () {
            if (!id) {
                return {
                    ok: false,
                    error: "MISSING_ID",
                    message: "No encontramos un código de invitación en el enlace. Por favor, abre el enlace personalizado que recibiste.",
                    retryable: false
                };
            }

            var store = readMockStore();
            var guest = store[id];

            if (!guest) {
                return {
                    ok: false,
                    error: "NOT_FOUND",
                    message: "No encontramos una invitación asociada a este código. Por favor, verifica tu enlace personalizado.",
                    retryable: false
                };
            }

            return {
                ok: true,
                guest: normalizeGuest(guest)
            };
        });
    }

    function saveRsvpMock(payload) {
        return delay(MOCK_DELAY_MS).then(function () {
            if (!payload || typeof payload !== "object") {
                return {
                    ok: false,
                    error: "INVALID_PAYLOAD",
                    message: "Los datos de confirmación no son válidos.",
                    retryable: false
                };
            }

            var id = normalizeId(payload.id);
            if (!id) {
                return {
                    ok: false,
                    error: "MISSING_ID",
                    message: "Falta el código de invitación para guardar tu respuesta.",
                    retryable: false
                };
            }

            var asistira = normalizeAttendance(payload.asistira);
            if (!asistira) {
                return {
                    ok: false,
                    error: "INVALID_ATTENDANCE",
                    message: "Por favor, indica si podrás asistir a nuestra boda.",
                    retryable: false
                };
            }

            var store = readMockStore();
            var existing = store[id];

            if (!existing) {
                return {
                    ok: false,
                    error: "NOT_FOUND",
                    message: "No encontramos tu invitación en la lista de invitados.",
                    retryable: false
                };
            }

            var permite = Boolean(existing.permiteAcompanantes);
            var maxCompanions = permite ? parseNonNegativeInt(existing.maxAcompanantes) : 0;
            var hasCompanions = permite && maxCompanions > 0;
            var validatedCompanions = null;

            if (hasCompanions && asistira === "SI") {
                var parsed = parseStrictNonNegativeInt(payload.acompanantesConfirmados);
                if (parsed === null || parsed < 0 || parsed > maxCompanions) {
                    return {
                        ok: false,
                        error: "INVALID_COMPANIONS",
                        message: "El número de acompañantes debe ser un número entero entre 0 y " + maxCompanions + ".",
                        retryable: false
                    };
                }
                validatedCompanions = parsed;
            }

            var updatedGuest = normalizeGuest({
                id: existing.id,
                nombre: existing.nombre,
                permiteAcompanantes: permite,
                maxAcompanantes: maxCompanions,
                asistira: asistira,
                acompanantesConfirmados: validatedCompanions
            });

            store[id] = updatedGuest;
            writeMockStore(store);

            return {
                ok: true,
                guest: normalizeGuest(updatedGuest)
            };
        });
    }

    function requestWithTimeout(url, options) {
        var config = getConfig();
        var timeoutMs = typeof config.REQUEST_TIMEOUT_MS === "number" && config.REQUEST_TIMEOUT_MS > 0
            ? config.REQUEST_TIMEOUT_MS
            : 15000;

        var hasAbortController = typeof window.AbortController === "function";
        var controller = hasAbortController ? new window.AbortController() : null;
        var timerId = null;

        var fetchOptions = Object.assign({ redirect: "follow" }, options);
        if (controller) {
            fetchOptions.signal = controller.signal;
            timerId = window.setTimeout(function () {
                controller.abort();
            }, timeoutMs);
        }

        function clearTimer() {
            if (timerId !== null) {
                window.clearTimeout(timerId);
                timerId = null;
            }
        }

        return window.fetch(url, fetchOptions)
            .then(function (response) {
                if (!response.ok) {
                    clearTimer();
                    return {
                        ok: false,
                        error: "HTTP_ERROR",
                        message: "El servidor respondió con un error (" + response.status + "). Por favor, intenta de nuevo.",
                        retryable: true
                    };
                }

                return response.text().then(function (text) {
                    clearTimer();
                    var data;
                    try {
                        data = JSON.parse(text);
                    } catch (parseErr) {
                        return {
                            ok: false,
                            error: "INVALID_RESPONSE",
                            message: "Recibimos una respuesta inesperada del servidor. Por favor, intenta de nuevo.",
                            retryable: true
                        };
                    }

                    if (!data || typeof data !== "object") {
                        return {
                            ok: false,
                            error: "INVALID_RESPONSE",
                            message: "Recibimos una respuesta inesperada del servidor. Por favor, intenta de nuevo.",
                            retryable: true
                        };
                    }

                    if (data.ok === true && data.guest) {
                        return {
                            ok: true,
                            guest: normalizeGuest(data.guest)
                        };
                    }

                    var errorCode = data.error || "SERVER_ERROR";
                    var nonRetryableCodes = ["MISSING_ID", "NOT_FOUND", "CONFIG_ERROR", "INVALID_COMPANIONS", "INVALID_ATTENDANCE"];

                    return {
                        ok: false,
                        error: errorCode,
                        message: data.message || "No pudimos completar tu solicitud. Por favor, intenta de nuevo.",
                        retryable: nonRetryableCodes.indexOf(errorCode) === -1
                    };
                });
            })
            .catch(function (err) {
                clearTimer();

                if (err && err.name === "AbortError") {
                    return {
                        ok: false,
                        error: "TIMEOUT",
                        message: "La conexión tardó demasiado tiempo. Por favor, verifica tu internet e intenta de nuevo.",
                        retryable: true
                    };
                }

                return {
                    ok: false,
                    error: "NETWORK_ERROR",
                    message: "No pudimos conectar con el servidor en este momento. Por favor, verifica tu conexión e intenta de nuevo.",
                    retryable: true
                };
            });
    }

    function getLiveBaseUrl() {
        var config = getConfig();
        return typeof config.APPS_SCRIPT_URL === "string" ? config.APPS_SCRIPT_URL.trim() : "";
    }

    function fetchGuest(rawId) {
        var config = getConfig();
        if (config.USE_MOCK_DATA) {
            return fetchGuestMock(rawId);
        }

        var id = normalizeId(rawId);
        if (!id) {
            return Promise.resolve({
                ok: false,
                error: "MISSING_ID",
                message: "No encontramos un código de invitación en el enlace. Por favor, abre el enlace personalizado que recibiste.",
                retryable: false
            });
        }

        var baseUrl = getLiveBaseUrl();
        if (!baseUrl) {
            return Promise.resolve({
                ok: false,
                error: "CONFIG_ERROR",
                message: "El servicio de confirmación aún no está configurado. Por favor, contacta a los novios.",
                retryable: false
            });
        }

        var separator = baseUrl.indexOf("?") === -1 ? "?" : "&";
        var requestUrl = baseUrl + separator + "id=" + encodeURIComponent(id);

        return requestWithTimeout(requestUrl, {
            method: "GET"
        });
    }

    function saveRsvp(payload) {
        var config = getConfig();
        if (config.USE_MOCK_DATA) {
            return saveRsvpMock(payload);
        }

        var baseUrl = getLiveBaseUrl();
        if (!baseUrl) {
            return Promise.resolve({
                ok: false,
                error: "CONFIG_ERROR",
                message: "El servicio de confirmación aún no está configurado. Por favor, contacta a los novios.",
                retryable: false
            });
        }

        var id = normalizeId(payload && payload.id);
        var asistira = normalizeAttendance(payload && payload.asistira);

        if (!id) {
            return Promise.resolve({
                ok: false,
                error: "MISSING_ID",
                message: "Falta el código de invitación para guardar tu respuesta.",
                retryable: false
            });
        }

        if (!asistira) {
            return Promise.resolve({
                ok: false,
                error: "INVALID_ATTENDANCE",
                message: "Por favor, indica si podrás asistir a nuestra boda.",
                retryable: false
            });
        }

        var body = JSON.stringify({
            id: id,
            asistira: asistira,
            acompanantesConfirmados: payload.acompanantesConfirmados
        });

        return requestWithTimeout(baseUrl, {
            method: "POST",
            headers: {
                "Content-Type": "text/plain;charset=utf-8"
            },
            body: body
        });
    }

    window.WeddingRsvpApi = {
        fetchGuest: fetchGuest,
        saveRsvp: saveRsvp,
        resetMockData: resetMockData
    };
})();
