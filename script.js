// =========================================================
// GREEN TREE HOME CARE — MAIN SCRIPT
// =========================================================

"use strict";

/* The site is served by Express, so the API is always same-origin.
   There is no hard-coded backend URL in the frontend. */
const API_BASE = "";

const WHATSAPP_NUMBERS = [
    "919384930070",
    "919384930071"
];

const PRIMARY_PHONE = "+919384930070";

/* ---------------------------------------------------------
   HELPERS
--------------------------------------------------------- */

function getCurrentLanguage() {
    const saved = localStorage.getItem("greenTreeLanguage");
    return saved === "ta" ? "ta" : "en";
}

function isTamil() {
    return getCurrentLanguage() === "ta";
}

function t(key) {
    return window.gt ? window.gt.t(key) : "";
}

function qs(id) {
    return document.getElementById(id);
}

function escapeHTML(value) {
    return String(value)
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function scrollToElement(element) {
    if (!element) return;

    element.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "start"
    });
}

function setFieldError(fieldId, message) {
    const field = qs(fieldId);
    if (!field) return;

    const errorId = fieldId + "Error";
    const errorNode = qs(errorId);

    field.setAttribute("aria-invalid", message ? "true" : "false");

    if (errorNode) {
        errorNode.textContent = message || "";
        errorNode.hidden = !message;
    }

    if (message) {
        field.setAttribute("aria-describedby", errorId);
    } else {
        field.removeAttribute("aria-describedby");
    }
}

function clearFormErrors(form) {
    form.querySelectorAll("[aria-invalid]").forEach((field) => {
        field.setAttribute("aria-invalid", "false");
    });

    form.querySelectorAll(".field-error").forEach((node) => {
        node.textContent = "";
        node.hidden = true;
    });
}

function todayIso() {
    const now = new Date();
    const offset = now.getTimezoneOffset();
    return new Date(now.getTime() - offset * 60000)
        .toISOString()
        .slice(0, 10);
}

/* ---------------------------------------------------------
   CARE FINDER DATA
--------------------------------------------------------- */

const careData = {
    elder: {
        service: "Elder Care",
        titleEn: "Elder Care",
        titleTa: "முதியோர் பராமரிப்பு",
        descriptionEn:
            "Compassionate support focused on comfort, dignity and everyday care needs.",
        descriptionTa:
            "வசதி, கண்ணியம் மற்றும் அன்றாட பராமரிப்புத் தேவைகளை மையமாகக் கொண்ட அன்பான ஆதரவு.",
        servicesEn: [
            "Personalised elder care support",
            "Comfort and companionship",
            "Daily care assistance"
        ],
        servicesTa: [
            "தனிப்பயனாக்கப்பட்ட முதியோர் பராமரிப்பு",
            "வசதியும் துணையும்",
            "அன்றாட பராமரிப்பு உதவி"
        ]
    },

    nursing: {
        service: "Nursing Care",
        titleEn: "Nursing Care",
        titleTa: "செவிலியர் பராமரிப்பு",
        descriptionEn:
            "Specialised nursing support at home, including tube, wound and catheter care.",
        descriptionTa:
            "டியூப், காயம் மற்றும் கேத்தீட்டர் பராமரிப்பு உட்பட வீட்டிலேயே சிறப்பு செவிலியர் ஆதரவு.",
        servicesEn: [
            "Tracheostomy and Ryles tube care",
            "Colostomy and PEG tube care",
            "Wound and catheter care"
        ],
        servicesTa: [
            "டிராக்கியோஸ்டமி மற்றும் ரைல்ஸ் டியூப் பராமரிப்பு",
            "கொலோஸ்டமி மற்றும் PEG டியூப் பராமரிப்பு",
            "காயம் மற்றும் கேத்தீட்டர் பராமரிப்பு"
        ]
    },

    physio: {
        service: "Physiotherapy Care",
        titleEn: "Physiotherapy Care",
        titleTa: "பிசியோதெரபி பராமரிப்பு",
        descriptionEn:
            "Personalised physiotherapy sessions focused on mobility, strength and independence.",
        descriptionTa:
            "இயக்கம், வலிமை மற்றும் சுயநிலையை மேம்படுத்தும் தனிப்பயனாக்கப்பட்ட பிசியோதெரபி அமர்வுகள்.",
        servicesEn: [
            "Mobility and strength exercises",
            "Post-surgery rehabilitation",
            "Personalised sessions at home"
        ],
        servicesTa: [
            "இயக்கம் மற்றும் வலிமை பயிற்சிகள்",
            "அறுவை சிகிச்சைக்குப் பின் மீட்பு",
            "வீட்டிலேயே தனிப்பயனாக்கப்பட்ட அமர்வுகள்"
        ]
    },

    dialysis: {
        service: "Peritoneal Dialysis Care",
        titleEn: "Peritoneal Dialysis Care",
        titleTa: "பெரிட்டோனியல் டயாலிசிஸ் பராமரிப்பு",
        descriptionEn:
            "Expert care and support for patients undergoing peritoneal dialysis at home.",
        descriptionTa:
            "வீட்டிலேயே பெரிட்டோனியல் டயாலிசிஸ் மேற்கொள்ளும் நோயாளிகளுக்கான நிபுணத்துவ பராமரிப்பு.",
        servicesEn: [
            "Peritoneal dialysis assistance",
            "Monitoring and support",
            "Coordination with your care team"
        ],
        servicesTa: [
            "பெரிட்டோனியல் டயாலிசிஸ் உதவி",
            "கண்காணிப்பு மற்றும் ஆதரவு",
            "உங்கள் பராமரிப்புக் குழுவுடன் ஒருங்கிணைப்பு"
        ]
    },

    daycare: {
        service: "Day Care",
        titleEn: "Day Care",
        titleTa: "பகல் நேர பராமரிப்பு",
        descriptionEn:
            "Day-time care and monitoring in a comfortable and supportive environment.",
        descriptionTa:
            "வசதியான மற்றும் ஆதரவான சூழலில் பகல் நேர பராமரிப்பு மற்றும் கண்காணிப்பு.",
        servicesEn: [
            "Day-time care support",
            "Comfortable environment",
            "Compassionate assistance"
        ],
        servicesTa: [
            "பகல் நேர பராமரிப்பு ஆதரவு",
            "வசதியான சூழல்",
            "அன்பான உதவி"
        ]
    }
};

/* ---------------------------------------------------------
   CARE FINDER
--------------------------------------------------------- */

let selectedCareService = "";
window.currentCareKey = "";

function selectCare(type) {

    const selected = careData[type];
    if (!selected) return;

    selectedCareService = selected.service;
    window.currentCareKey = type;

    const step = qs("step1");
    const result = qs("careResult");
    const title = qs("resultTitle");
    const description = qs("resultDescription");
    const services = qs("resultServices");

    if (!step || !result || !title || !description || !services) return;

    title.textContent = isTamil() ? selected.titleTa : selected.titleEn;
    description.textContent = isTamil()
        ? selected.descriptionTa
        : selected.descriptionEn;

    const items = isTamil() ? selected.servicesTa : selected.servicesEn;

    services.replaceChildren();
    const list = document.createElement("ul");
    items.forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        list.append(li);
    });
    services.append(list);

    const customize = qs("careResultService");
    if (customize) {
        customize.textContent = isTamil()
            ? selected.titleTa
            : selected.titleEn;
    }

    step.hidden = true;
    result.hidden = false;

    result.focus({ preventScroll: true });
    result.scrollIntoView({
        behavior: prefersReducedMotion() ? "auto" : "smooth",
        block: "center"
    });
}

function restartCareFinder() {
    const result = qs("careResult");
    const step = qs("step1");

    if (result) result.hidden = true;
    if (step) step.hidden = false;

    selectedCareService = "";
    window.currentCareKey = "";

    const firstOption = document.querySelector(".care-option");
    if (firstOption) firstOption.focus();
}

function applyServiceSelection(service) {
    const select = qs("serviceRequired");

    if (select && service) {
        select.value = service;
        select.dispatchEvent(new Event("change", { bubbles: true }));
    }

    scrollToElement(qs("contact"));

    const nameField = qs("contactName");
    if (nameField) {
        setTimeout(() => nameField.focus({ preventScroll: true }), 450);
    }
}

/* ---------------------------------------------------------
   CONTACT FORM
--------------------------------------------------------- */

const contactForm = qs("contactForm");

function validateContactForm() {
    const values = {
        name: qs("contactName")?.value.trim() || "",
        patientName: qs("patientName")?.value.trim() || "",
        email: qs("contactEmail")?.value.trim() || "",
        phone: qs("contactPhone")?.value.trim() || "",
        service: qs("serviceRequired")?.value || "",
        preferredDate: qs("preferredDate")?.value || "",
        preferredTime: qs("preferredTime")?.value || "",
        message: qs("contactMessage")?.value.trim() || ""
    };

    const errors = {};

    if (values.name.length < 2) {
        errors.contactName = t("error.name");
    }

    if (values.patientName.length < 2) {
        errors.patientName = t("error.patient");
    }

    if (
        values.email &&
        !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(values.email)
    ) {
        errors.contactEmail = t("error.email");
    }

    const digits = values.phone.replace(/[^\d]/g, "");
    if (
        digits.length < 7 ||
        digits.length > 15 ||
        !/^[+\d][\d\s().-]*$/.test(values.phone)
    ) {
        errors.contactPhone = t("error.phone");
    }

    if (!values.service) {
        errors.serviceRequired = t("error.service");
    }

    if (!values.preferredDate) {
        errors.preferredDate = t("error.date");
    }

    if (!values.preferredTime) {
        errors.preferredTime = t("error.time");
    }

    if (values.message.length > 1000) {
        values.message = values.message.slice(0, 1000);
    }

    return { values, errors };
}

function buildWhatsAppMessage(values) {
    if (isTamil()) {
        return `வணக்கம் Green Tree Home Care,

வீட்டு பராமரிப்பு சேவையை கோர விரும்புகிறேன்.

பெயர்: ${values.name}
நோயாளியின் பெயர்: ${values.patientName}
மின்னஞ்சல்: ${values.email || "-"}
தொலைபேசி: ${values.phone}
தேவையான சேவை: ${values.service}
விருப்பமான தேதி: ${values.preferredDate}
விருப்பமான நேரம்: ${values.preferredTime}
கூடுதல் செய்தி: ${values.message || "-"}

நன்றி.
Green Tree Home Care`;
    }

    return `Hello Green Tree Home Care,

I would like to request home care services.

Name: ${values.name}
Patient Name: ${values.patientName}
Email: ${values.email || "-"}
Phone: ${values.phone}
Service Required: ${values.service}
Preferred Date: ${values.preferredDate}
Preferred Time: ${values.preferredTime}
Additional Message: ${values.message || "-"}

Thank you.
Green Tree Home Care`;
}

function showFormStatus(message, type) {
    const status = qs("formStatus");
    if (!status) return;

    status.textContent = message;
    status.className = "form-status" + (type ? " is-" + type : "");
    status.hidden = false;
}

function showWhatsAppActions(values) {
    const actions = qs("whatsappActions");
    const status = qs("formStatus");
    if (!actions) return;

    if (status) {
        actions.before(status);
    }

    const message = buildWhatsAppMessage(values);
    actions.replaceChildren();

    const label = document.createElement("p");
    label.className = "whatsapp-actions-label";
    label.textContent = isTamil()
        ? "விரைவான பதிலுக்கு WhatsApp-ல் தொடரலாம்:"
        : "Continue on WhatsApp for a faster reply:";
    actions.append(label);

    const row = document.createElement("div");
    row.className = "whatsapp-actions-row";

    WHATSAPP_NUMBERS.forEach((number) => {
        const link = document.createElement("a");
        link.className = "btn btn-whatsapp";
        link.href =
            "https://wa.me/" +
            number +
            "?text=" +
            encodeURIComponent(message);
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent =
            "+" + number.slice(0, 2) + " " + number.slice(2);
        row.append(link);
    });

    actions.append(row);
    actions.hidden = false;
}

if (contactForm) {

    const dateField = qs("preferredDate");
    if (dateField) dateField.min = todayIso();

    contactForm.addEventListener("submit", async (event) => {

        event.preventDefault();

        clearFormErrors(contactForm);

        const honeypot = qs("company");
        if (honeypot && honeypot.value) {
            return;
        }

        const { values, errors } = validateContactForm();
        const errorKeys = Object.keys(errors);

        if (errorKeys.length > 0) {
            errorKeys.forEach((field) => setFieldError(field, errors[field]));

            const firstField = qs(errorKeys[0]);
            if (firstField) firstField.focus();

            showFormStatus(t("error.generic"), "error");
            return;
        }

        const submitButton =
            contactForm.querySelector('button[type="submit"]');
        const originalLabel = submitButton
            ? submitButton.textContent
            : "";

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.setAttribute("aria-busy", "true");
            submitButton.textContent = t("form.sending");
        }

        qs("whatsappActions")?.setAttribute("hidden", "");
        qs("formStatus")?.setAttribute("hidden", "");

        try {
            const response = await fetch(API_BASE + "/api/requests", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(values)
            });

            let data = null;
            try {
                data = await response.json();
            } catch {
                data = null;
            }

            if (response.status === 422 && data?.errors) {
                const map = {
                    name: "contactName",
                    patientName: "patientName",
                    email: "contactEmail",
                    phone: "contactPhone",
                    service: "serviceRequired",
                    preferredDate: "preferredDate",
                    preferredTime: "preferredTime"
                };

                const messageKeys = {
                    contactName: "error.name",
                    patientName: "error.patient",
                    contactEmail: "error.email",
                    contactPhone: "error.phone",
                    serviceRequired: "error.service",
                    preferredDate: "error.date",
                    preferredTime: "error.time"
                };

                Object.keys(data.errors).forEach((field) => {
                    const key = map[field];
                    if (!key) return;
                    setFieldError(key, t(messageKeys[key]));
                });

                throw new Error("validation");
            }

            if (!response.ok) {
                if (response.status === 429) {
                    throw new Error("rate");
                }
                throw new Error("failed");
            }

            showFormStatus(t("success.message"), "success");
            showWhatsAppActions(values);

            contactForm.reset();
            if (dateField) dateField.min = todayIso();

            const status = qs("formStatus");
            if (status) status.focus({ preventScroll: true });

        } catch (error) {
            const message =
                error.message === "rate"
                    ? t("error.rate")
                    : error.message === "validation"
                        ? t("error.generic")
                        : t("error.network");

            showFormStatus(message, "error");
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.removeAttribute("aria-busy");
                submitButton.textContent = originalLabel;
            }
        }
    });
}

/* ---------------------------------------------------------
   SERVICE AREA CHECKER
--------------------------------------------------------- */

function checkServiceArea() {

    const input = qs("pincodeInput");
    const result = qs("areaResult");

    if (!input || !result) return;

    const pincode = input.value.trim();
    const tamil = isTamil();

    if (!/^\d{6}$/.test(pincode)) {
        result.className = "area-result is-warning";
        result.textContent = tamil
            ? "தயவுசெய்து சரியான 6 இலக்க பின்கோடை உள்ளிடுங்கள்."
            : "Please enter a valid 6-digit pincode.";
        input.focus();
        return;
    }

    const number = Number(pincode);

    if (number >= 641001 && number <= 641699) {
        result.className = "area-result is-available";

        const heading = document.createElement("strong");
        heading.textContent = tamil
            ? "சேவை கிடைக்கிறது."
            : "Service available.";

        const text = document.createElement("p");
        text.textContent = tamil
            ? "Green Tree Home Care கோயம்புத்தூர் முழுவதும் வீட்டுப் பராமரிப்பு வழங்குகிறது. பராமரிப்பைக் கோரலாம் அல்லது எங்கள் குழுவைத் தொடர்புகொள்ளலாம்."
            : "Green Tree Home Care provides home care across Coimbatore. You can request care or contact our team to discuss your needs.";

        const link = document.createElement("a");
        link.href = "#contact";
        link.className = "text-link";
        link.textContent = tamil
            ? "பராமரிப்பைக் கோருங்கள்"
            : "Request care";

        result.replaceChildren(heading, text, link);
        return;
    }

    result.className = "area-result is-unavailable";

    const heading = document.createElement("strong");
    heading.textContent = tamil
        ? "உங்கள் பகுதியை உறுதிப்படுத்த வேண்டும்."
        : "Let's confirm your area.";

    const text = document.createElement("p");
    text.textContent = tamil
        ? "எங்கள் முதன்மை சேவைப் பகுதி கோயம்புத்தூர். சேவை கிடைக்கிறதா என்பதை உறுதிப்படுத்த எங்கள் குழுவைத் தொடர்புகொள்ளுங்கள்."
        : "Our primary service area is Coimbatore. Please contact our team to confirm availability for your location.";

    const link = document.createElement("a");
    link.href = "tel:" + PRIMARY_PHONE;
    link.className = "text-link";
    link.textContent = "93849 30070";

    result.replaceChildren(heading, text, link);
}

/* ---------------------------------------------------------
   CARE ASSISTANT KNOWLEDGE BASE
   Rule-based, predefined answers only. Not a medical service.
--------------------------------------------------------- */

function getCareAssistantAnswer(question) {

    const text = String(question).toLowerCase();
    const ta = isTamil();

    const has = (...terms) => terms.some((term) => text.includes(term));

    /* Emergency — always answered first. */
    if (has("emergency", "urgent", "அவசர")) {
        return ta
            ? "<strong>இது ஒரு மருத்துவ அவசரநிலை என்றால்</strong>, உடனடியாக உங்கள் உள்ளூர் அவசர மருத்துவ சேவைகளையோ சுகாதார நிபுணரையோ தொடர்புகொள்ளுங்கள். இந்த உதவியாளர் மருத்துவ நிலைகளைக் கண்டறியவோ சிகிச்சை அளிக்கவோ முடியாது."
            : "<strong>If this is a medical emergency</strong>, please contact your local emergency medical services or a healthcare professional immediately. This assistant cannot diagnose or treat medical conditions.";
    }

    /* Greeting */
    if (has("hello", "hi ", "hey", "வணக்கம்")) {
        return ta
            ? "வணக்கம்! நான் Green Tree பராமரிப்பு உதவியாளர். எங்கள் சேவைகள், சேவைப் பகுதி, தொடர்பு விவரங்கள் மற்றும் பராமரிப்பை எவ்வாறு கோருவது என்பது குறித்து உதவ முடியும்."
            : "Hello! I'm the Green Tree Care Assistant. I can help you learn about our services, service area, contact details and how to request home care.";
    }

    /* Contact */
    if (has("contact", "phone", "call", "whatsapp", "email", "தொடர்பு", "அழைக்க")) {
        return ta
            ? "<strong>தொடர்பு விவரங்கள்</strong><br>தொலைபேசி: 93849 30070 / 93849 30071<br>மின்னஞ்சல்: greentreehomecare.cbe@gmail.com<br><br>WhatsApp மூலமாகவும் விசாரிக்கலாம்."
            : "<strong>Contact details</strong><br>Phone: 93849 30070 / 93849 30071<br>Email: greentreehomecare.cbe@gmail.com<br><br>You can also send an enquiry through WhatsApp.";
    }

    /* Location / service area */
    if (has("coimbatore", "location", "area", "where", "address", "கோயம்புத்தூர்", "இருப்பிடம்")) {
        return ta
            ? "<strong>சேவைப் பகுதி</strong><br>Green Tree Home Care கோயம்புத்தூர் முழுவதும் வீட்டுப் பராமரிப்பு வழங்குகிறது.<br><br>அலுவலக முகவரி:<br>1845, முதல் தளம்,<br>தடாகம் மெயின் ரோடு,<br>கோவில்மேடு பேருந்து நிறுத்தம்,<br>கோயம்புத்தூர் - 641025."
            : "<strong>Service area</strong><br>Green Tree Home Care provides home care services across Coimbatore.<br><br>Office address:<br>1845, First Floor,<br>Thadagam Main Road,<br>Kovilmedu Bus Stop,<br>Coimbatore - 641025.";
    }

    /* Request care */
    if (has("request", "book", "start", "get care", "appointment", "கோர", "தொடங்க")) {
        return ta
            ? "<strong>பராமரிப்பைத் தொடங்குவது எளிது</strong><br><br>1. தேவையான பராமரிப்புச் சேவையைத் தேர்ந்தெடுங்கள்.<br>2. வீட்டுப் பராமரிப்பு கோரிக்கைப் படிவத்தை நிரப்புங்கள்.<br>3. உங்கள் விசாரணை WhatsApp-ல் திறக்கப்படும்.<br>4. செய்தியை எங்கள் குழுவிற்கு அனுப்புங்கள்.<br><br>எங்கள் குழு பின்னர் உங்களைத் தொடர்புகொள்ளும்."
            : "<strong>Getting started is easy</strong><br><br>1. Choose the care service you need.<br>2. Submit the Request Home Care form.<br>3. Your enquiry opens in WhatsApp.<br>4. Send the message to our team.<br><br>Our team can then get back to you.";
    }

    /* Nursing */
    if (has("nursing", "nurse", "tracheostomy", "catheter", "peg", "ryles", "colostomy", "wound", "செவிலியர்")) {
        return ta
            ? "<strong>செவிலியர் பராமரிப்பு</strong><br><br>வீட்டிலேயே சிறப்பு செவிலியர் பராமரிப்பை வழங்குகிறோம். இதில் டிராக்கியோஸ்டமி பராமரிப்பு, ரைல்ஸ் டியூப் பராமரிப்பு, கொலோஸ்டமி பராமரிப்பு, PEG டியூப் பராமரிப்பு, தொற்று ஏற்பட்ட காயப் பராமரிப்பு மற்றும் கேத்தீட்டர் பராமரிப்பு அடங்கும்."
            : "<strong>Nursing Care</strong><br><br>We provide specialised nursing care at home, including Tracheostomy Care, Ryles Tube Care, Colostomy Care, PEG Tube Care, Infected Wound Care and Catheter Care.";
    }

    /* Dialysis */
    if (has("dialysis", "டயாலிசிஸ்")) {
        return ta
            ? "<strong>பெரிட்டோனியல் டயாலிசிஸ் பராமரிப்பு</strong><br><br>வீட்டிலேயே பெரிட்டோனியல் டயாலிசிஸ் மேற்கொள்ளும் நோயாளிகளுக்கு தனிப்பயனாக்கப்பட்ட ஆதரவை வழங்குகிறோம்."
            : "<strong>Peritoneal Dialysis Care</strong><br><br>We provide Peritoneal Dialysis Care with personalised support for patients at home.";
    }

    /* Physiotherapy */
    if (has("physio", "physical", "mobility", "rehab", "பிசியோ")) {
        return ta
            ? "<strong>பிசியோதெரபி பராமரிப்பு</strong><br><br>வசதியான வீட்டுச் சூழலில் இயக்கம், வலிமை மற்றும் சுயநிலையை மேம்படுத்தும் தனிப்பயனாக்கப்பட்ட பிசியோதெரபி அமர்வுகளை வழங்குகிறோம்."
            : "<strong>Physiotherapy Care</strong><br><br>We provide Physiotherapy Care at home with a personalised approach focused on mobility, strength and independence.";
    }

    /* Elder */
    if (has("elder", "older", "senior", "old age", "முதியோர்")) {
        return ta
            ? "<strong>முதியோர் பராமரிப்பு</strong><br><br>வசதி, கண்ணியம் மற்றும் அன்றாட பராமரிப்புத் தேவைகளை மையமாகக் கொண்ட அன்பான ஆதரவை வழங்குகிறோம்."
            : "<strong>Elder Care</strong><br><br>Our Elder Care service provides compassionate support focused on comfort, dignity and everyday care needs.";
    }

    /* Day care */
    if (has("day care", "daycare", "child", "பகல்")) {
        return ta
            ? "<strong>பகல் நேர பராமரிப்பு</strong><br><br>வசதியான சூழலில் பகல் நேரத்தில் அன்பான ஆதரவை எங்கள் Day Care சேவை வழங்குகிறது."
            : "<strong>Day Care</strong><br><br>Our Day Care service provides caring support during the day in a comfortable and supportive environment.";
    }

    /* Services (after specific ones so keywords don't swallow them) */
    if (has("service", "provide", "offer", "சேவை")) {
        return ta
            ? "<strong>நாங்கள் வழங்கும் சேவைகள்</strong><br><br>செவிலியர் பராமரிப்பு<br>பெரிட்டோனியல் டயாலிசிஸ் பராமரிப்பு<br>பிசியோதெரபி பராமரிப்பு<br>முதியோர் பராமரிப்பு<br>பகல் நேர பராமரிப்பு<br><br>செவிலியர் பராமரிப்பில் டிராக்கியோஸ்டமி, ரைல்ஸ் டியூப், கொலோஸ்டமி, PEG டியூப், காயம் மற்றும் கேத்தீட்டர் பராமரிப்பு அடங்கும்."
            : "<strong>Our home care services</strong><br><br>Nursing Care<br>Peritoneal Dialysis Care<br>Physiotherapy Care<br>Elder Care<br>Day Care<br><br>Nursing Care also includes Tracheostomy, Ryles Tube, Colostomy, PEG Tube, Infected Wound and Catheter Care.";
    }

    /* Fallback */
    return ta
        ? "Green Tree Home Care பற்றிய தகவல்களுக்கு நான் உதவுகிறேன். நீங்கள் இவற்றைப் பற்றிக் கேட்கலாம்:<br><br>சேவைகள்<br>முதியோர் பராமரிப்பு<br>பிசியோதெரபி<br>டயாலிசிஸ் பராமரிப்பு<br>கோயம்புத்தூர் சேவைப் பகுதி<br>தொடர்பு விவரங்கள்<br>பராமரிப்பை எவ்வாறு கோருவது"
        : "I'm here to help with information about Green Tree Home Care. You can ask me about:<br><br>Services<br>Elder Care<br>Physiotherapy<br>Dialysis Care<br>Coimbatore service area<br>Contact details<br>How to request care";
}

/* ---------------------------------------------------------
   CARE ASSISTANT UI
--------------------------------------------------------- */

function askCareAssistant(question) {
    const input = qs("aiUserInput");
    if (!input) return;

    input.value = question;
    sendAIMessage();
}

function handleAIEnter(event) {
    if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        sendAIMessage();
    }
}

function addUserMessage(chat, message) {
    const wrapper = document.createElement("div");
    wrapper.className = "ai-message user-message";

    const content = document.createElement("div");
    content.className = "ai-message-content";
    content.textContent = message;

    wrapper.append(content);
    chat.append(wrapper);

    chat.scrollTop = chat.scrollHeight;
}

function addBotMessage(chat, html) {
    const wrapper = document.createElement("div");
    wrapper.className = "ai-message bot-message";

    const avatar = document.createElement("div");
    avatar.className = "ai-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "GT";

    const content = document.createElement("div");
    content.className = "ai-message-content";
    content.innerHTML = html;

    wrapper.append(avatar, content);
    chat.append(wrapper);

    chat.scrollTop = chat.scrollHeight;
}

function showTypingIndicator(chat) {
    const wrapper = document.createElement("div");
    wrapper.className = "ai-message bot-message typing-row";
    wrapper.dataset.typing = "true";

    const avatar = document.createElement("div");
    avatar.className = "ai-avatar";
    avatar.setAttribute("aria-hidden", "true");
    avatar.textContent = "GT";

    const bubble = document.createElement("div");
    bubble.className = "ai-message-content typing-indicator";
    bubble.setAttribute("aria-hidden", "true");
    bubble.innerHTML = "<span></span><span></span><span></span>";

    wrapper.append(avatar, bubble);
    chat.append(wrapper);
    chat.scrollTop = chat.scrollHeight;

    return wrapper;
}

function sendAIMessage() {

    const input = qs("aiUserInput");
    const chat = qs("aiChatWindow");

    if (!input || !chat) return;

    const question = input.value.trim().slice(0, 300);

    if (!question) {
        input.focus();
        return;
    }

    chat.dataset.started = "true";

    addUserMessage(chat, question);
    input.value = "";
    input.focus();

    const typing = showTypingIndicator(chat);
    const answer = getCareAssistantAnswer(question);
    const delay = prefersReducedMotion() ? 0 : 500;

    setTimeout(() => {
        typing.remove();
        addBotMessage(chat, answer);
        chat.scrollTop = chat.scrollHeight;
    }, delay);
}

/* ---------------------------------------------------------
   DYNAMIC LANGUAGE UPDATES
--------------------------------------------------------- */

function updateDynamicLanguage(language) {

    const chat = qs("aiChatWindow");

    if (chat && chat.dataset.started !== "true") {
        const greeting = chat.querySelector(
            ".bot-message .ai-message-content"
        );
        if (greeting) {
            greeting.textContent = window.gt
                ? window.gt.translate("assistant.greeting", language)
                : greeting.textContent;
        }
    }

    if (
        window.currentCareKey &&
        qs("careResult") &&
        !qs("careResult").hidden
    ) {
        selectCare(window.currentCareKey);
    }

    const areaResult = qs("areaResult");
    if (areaResult && areaResult.textContent.trim()) {
        checkServiceArea();
    }
}

/* ---------------------------------------------------------
   NAVIGATION
--------------------------------------------------------- */

function setupNavigation() {

    const header = document.querySelector("header");
    const menuToggle = qs("menuToggle");
    const nav = qs("primaryNav");

    if (header) {
        const onScroll = () => {
            header.classList.toggle("is-scrolled", window.scrollY > 10);
        };
        onScroll();
        window.addEventListener("scroll", onScroll, { passive: true });
    }

    if (!menuToggle || !nav) return;

    const setOpen = (open) => {
        nav.classList.toggle("is-open", open);
        menuToggle.setAttribute("aria-expanded", String(open));
        menuToggle.setAttribute(
            "aria-label",
            open ? "Close menu" : "Open menu"
        );
        document.body.classList.toggle("nav-open", open);
    };

    menuToggle.addEventListener("click", () => {
        setOpen(menuToggle.getAttribute("aria-expanded") !== "true");
    });

    nav.addEventListener("click", (event) => {
        if (event.target.closest("a")) setOpen(false);
    });

    document.addEventListener("keydown", (event) => {
        if (
            event.key === "Escape" &&
            menuToggle.getAttribute("aria-expanded") === "true"
        ) {
            setOpen(false);
            menuToggle.focus();
        }
    });

    document.addEventListener("click", (event) => {
        if (
            menuToggle.getAttribute("aria-expanded") === "true" &&
            !event.target.closest("header")
        ) {
            setOpen(false);
        }
    });

    window.addEventListener("resize", () => {
        if (window.innerWidth > 900) setOpen(false);
    });
}

/* ---------------------------------------------------------
   SCROLL SPY
--------------------------------------------------------- */

function setupScrollSpy() {

    if (!("IntersectionObserver" in window)) return;

    const links = Array.from(
        document.querySelectorAll(".nav-links a[href^='#']")
    );

    const targets = links
        .map((link) => document.querySelector(link.getAttribute("href")))
        .filter(Boolean);

    if (targets.length === 0) return;

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;

                links.forEach((link) => {
                    const active =
                        link.getAttribute("href") === "#" + entry.target.id;
                    if (active) {
                        link.setAttribute("aria-current", "true");
                    } else {
                        link.removeAttribute("aria-current");
                    }
                });
            });
        },
        { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );

    targets.forEach((target) => observer.observe(target));
}

/* ---------------------------------------------------------
   FAQ ACCORDION
--------------------------------------------------------- */

function setupFaq() {

    const items = Array.from(document.querySelectorAll(".faq-item"));

    items.forEach((item, index) => {
        const button = item.querySelector(".faq-question");
        const answer = item.querySelector(".faq-answer");

        if (!button || !answer) return;

        answer.id = answer.id || "faq-answer-" + (index + 1);
        answer.hidden = true;
        button.setAttribute("aria-controls", answer.id);
        button.setAttribute("aria-expanded", "false");

        button.addEventListener("click", () => {
            const isOpen = item.classList.contains("is-open");

            items.forEach((other) => {
                if (other === item) return;
                other.classList.remove("is-open");
                const otherButton = other.querySelector(".faq-question");
                const otherAnswer = other.querySelector(".faq-answer");
                otherButton?.setAttribute("aria-expanded", "false");
                if (otherAnswer) otherAnswer.hidden = true;
            });

            item.classList.toggle("is-open", !isOpen);
            button.setAttribute("aria-expanded", String(!isOpen));
            answer.hidden = isOpen;
        });
    });
}

/* ---------------------------------------------------------
   FOOTER YEAR
--------------------------------------------------------- */

function setupFooterYear() {
    const year = qs("footerYear");
    if (year) year.textContent = String(new Date().getFullYear());
}

/* ---------------------------------------------------------
   INIT
--------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {

    document.querySelectorAll(".care-option").forEach((button) => {
        button.addEventListener("click", () =>
            selectCare(button.dataset.care)
        );
    });

    qs("requestServiceBtn")?.addEventListener("click", () => {
        applyServiceSelection(selectedCareService);
    });

    qs("restartCareBtn")?.addEventListener("click", restartCareFinder);

    document.querySelectorAll("[data-enquire-service]").forEach((link) => {
        link.addEventListener("click", () => {
            applyServiceSelection(link.dataset.enquireService);
        });
    });

    qs("areaCheckButton")?.addEventListener("click", checkServiceArea);
    qs("pincodeInput")?.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
            event.preventDefault();
            checkServiceArea();
        }
    });

    setupNavigation();
    setupFaq();
    setupScrollSpy();
    setupFooterYear();
});

/* ---------------------------------------------------------
   CHAT BINDINGS
--------------------------------------------------------- */

document.addEventListener("DOMContentLoaded", () => {

    const chat = qs("aiChatWindow");
    const input = qs("aiUserInput");
    const sendButton = qs("aiSendButton");

    if (input) {
        input.maxLength = 300;
        input.addEventListener("keydown", handleAIEnter);
    }

    sendButton?.addEventListener("click", sendAIMessage);

    document.querySelectorAll("[data-question]").forEach((button) => {
        button.addEventListener("click", () => {
            askCareAssistant(button.dataset.question);
        });
    });

    if (chat) {
        chat.setAttribute("aria-live", "polite");
        chat.setAttribute("aria-relevant", "additions");
    }
});

/* Expose the dynamic hook used by the translation layer. */
window.updateDynamicLanguage = updateDynamicLanguage;
