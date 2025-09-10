// Robust job info extraction for LinkedIn / Seek / common ATS.
// Returns { role, company, jobUrl } when the popup asks.

(function () {
    const firstText = (sel) => document.querySelector(sel)?.textContent?.trim() || "";
    const firstAttr = (sel, attr) => document.querySelector(sel)?.getAttribute(attr) || "";

    // 1) Structured data (works on many sites)
    function fromLD() {
        const scripts = [...document.querySelectorAll('script[type="application/ld+json"]')];
        for (const s of scripts) {
            try {
                const data = JSON.parse(s.textContent.trim());
                const arr = Array.isArray(data) ? data : [data];
                for (const d of arr) {
                    const type = Array.isArray(d['@type']) ? d['@type'].join(",") : d['@type'];
                    if (type && /JobPosting/i.test(type)) {
                        const company = d.hiringOrganization?.name || d.employerOverview?.name || "";
                        const role = d.title || "";
                        const url = d.url || "";
                        if (role || company) return { role, company, jobUrl: url };
                    }
                }
            } catch { }
        }
        return {};
    }

    // 2) LinkedIn specific (detail page + Easy Apply modal + list panel)
    function fromLinkedIn() {
        // Detail panel titles (new & old UI)
        const role =
            firstText(".job-details-jobs-unified-top-card__job-title") ||
            firstText("h1.jobs-unified-top-card__job-title") ||
            firstText("h1.top-card-layout__title") ||
            firstText('[data-test-job-title]') ||
            firstText('[data-test-id="job-details"] h1');

        const company =
            firstText(".job-details-jobs-unified-top-card__company-name a") ||
            firstText(".jobs-unified-top-card__company-name a") ||
            firstText(".topcard__org-name-link") ||
            // Easy Apply modal header like "Apply to Hanwha Defence Australia"
            (() => {
                const modal = document.querySelector('[role="dialog"]');
                const label = modal?.getAttribute("aria-label") || modal?.innerText || "";
                const m = /Apply to\s+(.+?)\s*(?:$|[-–—|])/i.exec(label);
                return (m && m[1].trim()) || "";
            })();

        // Canonical job URL if available in the panel (better than /collections/)
        const jobUrl =
            document.querySelector('a[href*="/jobs/view/"]')?.href ||
            location.href;

        return { role, company, jobUrl };
    }

    // 3) Seek specific (common selectors)
    function fromSeek() {
        const role =
            firstText('[data-automation="job-detail-title"]') ||
            firstText('[data-automation="jobTitle"]') ||
            firstText("h1");
        const company =
            firstText('[data-automation="advertiser-name"]') ||
            firstText('[data-automation="jobCompany"]') ||
            firstText('[itemprop="hiringOrganization"] [itemprop="name"]') ||
            firstText(".company") ||
            firstText("meta[property='og:site_name']");
        return { role, company, jobUrl: location.href };
    }

    // 4) Generic fallback
    function generic() {
        const role = firstText("h1") || document.title.split("|")[0].trim();
        const company =
            firstText("[data-company-name], .company, .posting-company, .job-company") ||
            firstAttr("meta[property='og:site_name']", "content") ||
            firstAttr("meta[name='twitter:site']", "content").replace(/^@/, "") ||
            (() => {
                const host = location.hostname.replace(/^www\./, "");
                const base = host.split(".")[0];
                return base.charAt(0).toUpperCase() + base.slice(1);
            })();
        return { role, company, jobUrl: location.href };
    }

    function getSeed() {
        const ld = fromLD();
        const host = location.hostname;
        const isLinkedIn = /(^|\.)linkedin\.com$/.test(host) || host.includes("linkedin.");
        const isSeek = host.includes("seek.");

        const li = isLinkedIn ? fromLinkedIn() : {};
        const sk = isSeek ? fromSeek() : {};
        const gn = generic();

        // Priority: LinkedIn/Seek → JSON-LD → generic
        return {
            role: li.role || sk.role || ld.role || gn.role || "",
            company: li.company || sk.company || ld.company || gn.company || "",
            jobUrl: li.jobUrl || sk.jobUrl || ld.jobUrl || gn.jobUrl || location.href
        };
    }

    // Respond to popup requests
    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
        if (msg?.type === "GET_JOB_SEED") {
            sendResponse(getSeed());
        }
    });

    // Also update if the page content changes (SPA / Easy Apply opens)
    const mo = new MutationObserver(() => {
        // no-op; popup will request fresh values each time it opens
    });
    mo.observe(document.documentElement, { childList: true, subtree: true });
})();
