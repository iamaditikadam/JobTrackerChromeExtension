// KEEP your full webhook here
const WEBHOOK = "<YOUR_WEBHOOK_URL_HERE>";

const $ = (id) => document.getElementById(id);

function todayISO() {
    const d = new Date(), pad = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function getActiveTab() {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    return tab || {};
}

function detectSource(urlStr) {
    try {
        const h = new URL(urlStr).hostname;
        if (h.includes("linkedin.")) return "LinkedIn";
        if (h.includes("seek.")) return "Seek";
        if (h.includes("greenhouse.")) return "Greenhouse";
        if (h.includes("workday")) return "Workday";
        if (h.includes("lever.co")) return "Lever";
        if (h.includes("smartrecruiters.")) return "SmartRecruiters";
        return "Company site";
    } catch { return ""; }
}

function tidy(s) {
    return (s || "").replace(/\s+/g, " ").replace(/[–—]+/g, "-").trim();
}

// ask content script for {role, company, jobUrl}
async function getSeedFromContent(tabId) {
    if (!tabId) return {};
    return new Promise((resolve) => {
        try {
            chrome.tabs.sendMessage(tabId, { type: "GET_JOB_SEED" }, (res) => resolve(res || {}));
        } catch {
            resolve({});
        }
    });
}

async function sendToSheet(entry) {
    const r = await fetch(WEBHOOK, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(entry)
    });
    return r.ok;
}

document.addEventListener("DOMContentLoaded", async () => {
    $("dateApplied").value = todayISO();

    // 1) Base info from tab
    const tab = await getActiveTab();
    const tabUrl = tab.url || "";
    const tabTitle = tab.title || "";
    $("jobUrl").value = tabUrl;

    // 2) Ask page for canonical data (handles LinkedIn Easy Apply / Seek)
    const seed = await getSeedFromContent(tab.id);

    // choose the best role/company/url
    const role = tidy(seed.role || $("role").value || tabTitle);
    const company = tidy(seed.company || $("company").value);
    const jobUrl = tidy(
        (seed.jobUrl && /^https?:\/\//.test(seed.jobUrl) ? seed.jobUrl : tabUrl) || tabUrl
    );

    $("role").value = role;
    $("company").value = company;
    $("jobUrl").value = jobUrl;

    // 3) Set Source from the FINAL url
    const src = detectSource(jobUrl);
    if (src && $("source")) $("source").value = src;

    function setBtnState(state) {
        const btn = $("saveBtn");
        btn.classList.remove("is-saving", "is-success", "is-error");
        if (state === "saving") {
            btn.disabled = true;
            btn.classList.add("is-saving");
            btn.textContent = "Saving...";
        } else if (state === "success") {
            btn.disabled = false;
            btn.classList.add("is-success");
            btn.textContent = "Saved!";
        } else if (state === "error") {
            btn.disabled = false;
            btn.classList.add("is-error");
            btn.textContent = "Try again";
        } else {
            btn.disabled = false;
            btn.textContent = "Save to Sheet";
        }
    }


    // 4) Save handler
    $("saveBtn").addEventListener("click", async () => {
        const entry = {
            dateApplied: $("dateApplied").value,
            company: tidy($("company").value),
            role: tidy($("role").value),
            source: tidy($("source").value),
            status: $("status").value,
            jobUrl: tidy($("jobUrl").value),
            contact: tidy($("contact").value),
            notes: tidy($("notes").value),
            savedAt: new Date().toISOString()
        };

        if (!entry.company || !entry.role) {
            $("msg").textContent = "Company and Role are required.";
            setBtnState("error");
            setTimeout(() => setBtnState("idle"), 1200);
            return;
        }

        try {
            setBtnState("saving");
            const ok = await sendToSheet(entry);
            if (ok) {
                $("msg").textContent = "Saved to Google Sheet ";
                setBtnState("success");
                setTimeout(() => setBtnState("idle"), 1500);
            } else {
                $("msg").textContent = "Saved locally (Sheet sync failed)";
                setBtnState("error");
            }
        } catch {
            $("msg").textContent = "Could not reach the Sheet (check webhook/deployment).";
            setBtnState("error");
        }
    });

});