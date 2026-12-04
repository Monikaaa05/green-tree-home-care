// =========================================================
// GREEN TREE HOME CARE — ADMIN APP
// =========================================================

(() => {
    "use strict";

    const state = {
        requests: [],
        selectedId: null,
        pendingDeleteId: null
    };

    const els = {
        loginView: document.getElementById("loginView"),
        dashboardView: document.getElementById("dashboardView"),
        loginForm: document.getElementById("loginForm"),
        loginError: document.getElementById("loginError"),
        loginButton: document.getElementById("loginButton"),
        logoutButton: document.getElementById("logoutButton"),
        statusMessage: document.getElementById("statusMessage"),
        searchInput: document.getElementById("searchInput"),
        statusFilter: document.getElementById("statusFilter"),
        requestsBody: document.getElementById("requestsBody"),
        emptyState: document.getElementById("emptyState"),
        statTotal: document.getElementById("statTotal"),
        statPending: document.getElementById("statPending"),
        statContacted: document.getElementById("statContacted"),
        statCompleted: document.getElementById("statCompleted"),
        detailDialog: document.getElementById("detailDialog"),
        confirmDialog: document.getElementById("confirmDialog"),
        refreshButton: document.getElementById("refreshButton")
    };

    const detail = {
        id: document.getElementById("detailId"),
        name: document.getElementById("detailName"),
        meta: document.getElementById("detailMeta"),
        patient: document.getElementById("detailPatient"),
        phone: document.getElementById("detailPhone"),
        email: document.getElementById("detailEmail"),
        service: document.getElementById("detailService"),
        date: document.getElementById("detailDate"),
        time: document.getElementById("detailTime"),
        message: document.getElementById("detailMessage"),
        status: document.getElementById("detailStatus"),
        save: document.getElementById("saveStatusButton"),
        remove: document.getElementById("deleteButton")
    };

    /* ---------------------------------------------------------
       API
    --------------------------------------------------------- */

    async function api(path, options = {}) {
        const response = await fetch(path, {
            credentials: "same-origin",
            headers: options.body
                ? { "Content-Type": "application/json" }
                : undefined,
            ...options
        });

        let payload = null;

        try {
            payload = await response.json();
        } catch {
            payload = null;
        }

        if (response.status === 401 && path !== "/api/admin/login") {
            showLogin("Your session expired. Please sign in again.");
            throw new Error("Unauthorized");
        }

        if (!response.ok) {
            const error = new Error(
                payload?.message || "Request failed."
            );
            error.status = response.status;
            error.payload = payload;
            throw error;
        }

        return payload;
    }

    /* ---------------------------------------------------------
       VIEWS
    --------------------------------------------------------- */

    function showLogin(message) {
        els.dashboardView.hidden = true;
        els.loginView.hidden = false;

        if (location.pathname !== "/admin/login") {
            history.replaceState({}, "", "/admin/login");
        }

        if (message) {
            els.loginError.textContent = message;
            els.loginError.hidden = false;
        }

        document.getElementById("username").focus();
    }

    function showDashboard() {
        els.loginView.hidden = true;
        els.dashboardView.hidden = false;
        els.loginError.hidden = true;

        if (location.pathname !== "/admin/dashboard") {
            history.replaceState({}, "", "/admin/dashboard");
        }
    }

    function flash(message, isError = false) {
        els.statusMessage.textContent = message;
        els.statusMessage.classList.toggle("is-error", isError);
        els.statusMessage.hidden = false;

        clearTimeout(flash.timer);
        flash.timer = setTimeout(() => {
            els.statusMessage.hidden = true;
        }, 4000);
    }

    /* ---------------------------------------------------------
       LOGIN
    --------------------------------------------------------- */

    els.loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const username = document.getElementById("username").value.trim();
        const password = document.getElementById("password").value;

        els.loginError.hidden = true;

        if (!username || !password) {
            els.loginError.textContent = "Enter your username and password.";
            els.loginError.hidden = false;
            return;
        }

        els.loginButton.disabled = true;
        els.loginButton.textContent = "Signing in…";

        try {
            await api("/api/admin/login", {
                method: "POST",
                body: JSON.stringify({ username, password })
            });

            document.getElementById("password").value = "";
            document.getElementById("adminName").textContent = username;
            showDashboard();
            await loadRequests();
        } catch (error) {
            els.loginError.textContent =
                error.status === 429
                    ? "Too many attempts. Please wait a few minutes."
                    : "Invalid username or password.";
            els.loginError.hidden = false;
        } finally {
            els.loginButton.disabled = false;
            els.loginButton.textContent = "Sign in";
        }
    });

    els.logoutButton.addEventListener("click", async () => {
        try {
            await api("/api/admin/logout", { method: "POST" });
        } catch {
            /* sign out locally regardless */
        }
        showLogin("You have been signed out.");
    });

    /* ---------------------------------------------------------
       DATA
    --------------------------------------------------------- */

    async function loadRequests() {
        try {
            const payload = await api("/api/requests");
            state.requests = Array.isArray(payload.requests)
                ? payload.requests
                : [];
            render();
        } catch (error) {
            if (error.status !== 401) {
                flash("Could not load requests. Please refresh.", true);
            }
        }
    }

    function formatDate(value) {
        if (!value) return "—";
        const date = new Date(String(value).replace(" ", "T") + "Z");
        if (Number.isNaN(date.getTime())) return String(value);
        return date.toLocaleDateString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
    }

    function badgeClass(status) {
        if (status === "Contacted") return "badge badge-contacted";
        if (status === "Completed") return "badge badge-completed";
        return "badge badge-pending";
    }

    function visibleRequests() {
        const query = els.searchInput.value.trim().toLowerCase();
        const status = els.statusFilter.value;

        return state.requests.filter((request) => {
            if (status && request.status !== status) return false;
            if (!query) return true;

            return [
                request.name,
                request.patient_name,
                request.phone,
                request.email
            ]
                .filter(Boolean)
                .some((value) =>
                    String(value).toLowerCase().includes(query)
                );
        });
    }

    function render() {
        const rows = visibleRequests();

        const counts = state.requests.reduce(
            (total, request) => {
                total.all += 1;
                if (request.status === "Pending") total.pending += 1;
                if (request.status === "Contacted") total.contacted += 1;
                if (request.status === "Completed") total.completed += 1;
                return total;
            },
            { all: 0, pending: 0, contacted: 0, completed: 0 }
        );

        els.statTotal.textContent = counts.all;
        els.statPending.textContent = counts.pending;
        els.statContacted.textContent = counts.contacted;
        els.statCompleted.textContent = counts.completed;

        els.requestsBody.replaceChildren();
        els.emptyState.hidden = rows.length > 0;

        rows.forEach((request) => {
            const row = document.createElement("tr");
            row.tabIndex = 0;
            row.dataset.id = request.id;
            row.setAttribute(
                "aria-label",
                `Request ${request.id} from ${request.name}`
            );

            const idCell = document.createElement("td");
            idCell.className = "cell-muted";
            idCell.textContent = `#${request.id}`;

            const nameCell = document.createElement("td");
            nameCell.className = "cell-name";
            const strong = document.createElement("strong");
            strong.textContent = request.name || "—";
            const small = document.createElement("span");
            small.textContent = request.patient_name
                ? `Patient: ${request.patient_name}`
                : "";
            nameCell.append(strong, small);

            const serviceCell = document.createElement("td");
            serviceCell.textContent = request.service || "—";

            const dateCell = document.createElement("td");
            dateCell.className = "cell-muted";
            dateCell.textContent = `${formatDate(request.preferred_date)} · ${request.preferred_time || ""}`;

            const phoneCell = document.createElement("td");
            phoneCell.textContent = request.phone || "—";

            const statusCell = document.createElement("td");
            const badge = document.createElement("span");
            badge.className = badgeClass(request.status);
            badge.textContent = request.status || "Pending";
            statusCell.append(badge);

            const actionCell = document.createElement("td");
            actionCell.className = "row-actions";
            const openButton = document.createElement("button");
            openButton.type = "button";
            openButton.className = "row-open";
            openButton.textContent = "View";
            openButton.addEventListener("click", (event) => {
                event.stopPropagation();
                openDetails(request.id);
            });
            actionCell.append(openButton);

            row.append(
                idCell,
                nameCell,
                serviceCell,
                dateCell,
                phoneCell,
                statusCell,
                actionCell
            );

            row.addEventListener("click", () => openDetails(request.id));
            row.addEventListener("keydown", (event) => {
                if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openDetails(request.id);
                }
            });

            els.requestsBody.append(row);
        });
    }

    /* ---------------------------------------------------------
       DETAILS
    --------------------------------------------------------- */

    function openDetails(id) {
        const request = state.requests.find(
            (item) => Number(item.id) === Number(id)
        );

        if (!request) return;

        state.selectedId = request.id;

        detail.id.textContent = `#${request.id}`;
        detail.name.textContent = request.name || "Unnamed request";
        detail.meta.textContent =
            `Received ${formatDate(request.created_at)} · ${request.status}`;
        detail.patient.textContent = request.patient_name || "—";
        detail.phone.textContent = request.phone || "—";
        detail.email.textContent = request.email || "—";
        detail.service.textContent = request.service || "—";
        detail.date.textContent = formatDate(request.preferred_date);
        detail.time.textContent = request.preferred_time || "—";
        detail.message.textContent = request.message || "No message provided.";
        detail.status.value = request.status || "Pending";

        els.detailDialog.showModal();
    }

    detail.save.addEventListener("click", async () => {
        if (!state.selectedId) return;

        const status = detail.status.value;
        detail.save.disabled = true;

        try {
            await api(`/api/requests/${state.selectedId}/status`, {
                method: "PATCH",
                body: JSON.stringify({ status })
            });
            els.detailDialog.close();
            flash("Request status updated.");
            await loadRequests();
        } catch (error) {
            if (error.status !== 401) {
                flash(error.message || "Could not update status.", true);
            }
        } finally {
            detail.save.disabled = false;
        }
    });

    detail.remove.addEventListener("click", () => {
        state.pendingDeleteId = state.selectedId;
        els.detailDialog.close();
        els.confirmDialog.showModal();
    });

    document
        .getElementById("cancelDeleteButton")
        .addEventListener("click", () => {
            state.pendingDeleteId = null;
            els.confirmDialog.close();
        });

    document
        .getElementById("confirmDeleteButton")
        .addEventListener("click", async (event) => {
            if (!state.pendingDeleteId) return;

            const button = event.currentTarget;
            button.disabled = true;

            try {
                await api(`/api/requests/${state.pendingDeleteId}`, {
                    method: "DELETE"
                });
                els.confirmDialog.close();
                state.pendingDeleteId = null;
                flash("Request deleted.");
                await loadRequests();
            } catch (error) {
                if (error.status !== 401) {
                    flash(error.message || "Could not delete request.", true);
                }
            } finally {
                button.disabled = false;
            }
        });

    /* ---------------------------------------------------------
       CONTROLS
    --------------------------------------------------------- */

    els.searchInput.addEventListener("input", render);
    els.statusFilter.addEventListener("change", render);
    els.refreshButton.addEventListener("click", () => {
        flash("Refreshing…");
        loadRequests();
    });

    /* ---------------------------------------------------------
       BOOT
    --------------------------------------------------------- */

    (async () => {
        try {
            const payload = await api("/api/admin/me");
            document.getElementById("adminName").textContent =
                payload.username || "admin";
            showDashboard();
            await loadRequests();
        } catch {
            showLogin();
        }
    })();

})();
