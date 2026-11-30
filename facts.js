// Bid-factor rules, shared by the page (script tag) and the server (require). The server precomputes each notice's
// factors from its full text so the page does not need the long "shall" lists up front.
(function (root) {
  var FACT_RULES = [
    // gate: true = decides who may bid; shown in the Eligibility column (a softer "possible" chip when only keyword-matched).
    // Everything else is a Bid factor in Details (cost / effort / attractiveness).
    { label: "TSA-checked workers",        sev: "hard", gate: true, re: /\bTSA\b|transportation security administration|\bTWIC\b/i },
    { label: "Security clearance",         sev: "hard", gate: true, re: /security clearance|secret clearance|top secret|\bpublic trust\b|\bNACI\b|\bCAC\b/i },
    { label: "Background checks / fingerprinting", sev: "hard", gate: true, re: /background (check|investigation|screening)|fingerprint|criminal history|\bE-?Verify\b|\bbadg(e|ing)\b/i },
    { label: "License / certification",    sev: "hard", gate: true, re: /\blicens(e|ed|ure)\b|certified by|certification required|\bOSHA[- ]?(10|30)\b|master (plumber|electrician)|\bEPA\b.*certif/i },
    { label: "Minimum experience required", sev: "hard", gate: true, re: /(minimum|at least)\s+(of\s+)?(\w+\s+)?\(?\d*\)?\s*years?[^.]{0,40}experience|must have[^.]{0,40}\byears\b/i },
    { label: "Bid bond / bid guarantee",   sev: "hard", gate: true, re: /\bbid (bond|guarantee|security|deposit)\b|\bproposal (guarantee|security|deposit)\b/i },
    { label: "Bonding capacity minimum",   sev: "hard", gate: true, re: /bonding (capacity|capability)[^.]{0,40}(minimum|at least|\$)|\$[\d,.]+\s*(million)?[^.]{0,30}bonding (capacity|capability)/i },
    { label: "Performance / payment bond", sev: "cost", re: /(performance|payment|surety)\s+(bond|security)|\bsurety\b|bonding/i },
    { label: "Insurance minimums",         sev: "cost", re: /\binsurance\b|general liability|workers.? comp/i },
    { label: "Prevailing / living wage",   sev: "cost", re: /prevailing wage|living wage|service contract (labor )?standards|\bSCA\b|davis[- ]bacon|wage determination|\bunions?\b(?!\s+(station|square|city|county|pacific|street|avenue))|collective bargaining/i },
    { label: "Mandatory site visit / pre-bid", sev: "cost", re: /(mandatory|required)[^.]{0,60}(pre-?bid|site (visit|walk)|walk-?through|conference)|pre-?bid[^.]{0,40}mandatory|(site (visit|walk)|walk-?through)[^.]{0,30}(required|mandatory)/i },
    { label: "24/7 or after-hours",        sev: "cost", re: /24\s*\/\s*7|24[- ]hour|after[- ]hours|overnight|night shift|on-?call|emergency response/i },
    // note: true = the chip shows as written (a condition of the job), not as "Must provide ...".
    { label: "Domestic-content rule (Buy America / TAA)", sev: "cost", re: /buy america|buy american|\bBABA\b|trade agreements act|\bTAA\b|domestic (content|preference|product)|made in (the )?(usa|u\.s\.)|country of origin/i },
    { label: "Retainage or slow payment terms", sev: "cost", note: true, re: /\bretainage\b|\bretention (of|\d)|\bnet[- ]?(45|60|90)\b|payment (within|in) (45|60|90)|paid (within|in) (45|60|90)/i },
    { label: "Liquidated damages for late work", sev: "cost", note: true, re: /liquidated damages/i },
    { label: "Delivery terms (FOB / inside delivery)", sev: "cost", note: true, re: /\bF\.?O\.?B\.?\b|inside delivery|white[- ]glove|lift-?gate|delivery appointment|delivery window|place of delivery|unload(ing)? and (stag|unpack)/i },
    { label: "Escorted or restricted site access", sev: "cost", note: true, re: /\bescort(ed|s)?\b|restricted (area|access)|secure (facility|area|site)|\bSIDA\b|airport security|access badge/i },
    { label: "Drug testing of workers", sev: "cost", re: /drug[- ](test|screen)|drug-free workplace/i },
    { label: "Certified payroll / compliance reporting", sev: "cost", re: /certified payroll|utilization report|payroll report|compliance report|\bLCPtracker\b|\bB2Gnow\b|\bCompliance Wire\b/i },
    { label: "Permits and fees on the contractor", sev: "cost", note: true, re: /(contractor|vendor|bidder)[^.]{0,40}\b(obtain|pay for|secure|responsible for)[^.]{0,30}\bpermits?\b|\bpermits?\b[^.]{0,40}(at|by) (the )?(contractor|vendor)/i },
    { label: "Hazardous materials handling", sev: "cost", note: true, re: /asbestos|lead[- ]based paint|hazardous (material|waste)|\bSWPPP\b|abatement/i },
    { label: "Fixed price, no escalation", sev: "cost", note: true, re: /no (price )?escalation|firm[- ]fixed[- ]price|prices? (shall |must |will )?(remain|be held) (fixed|firm)|price adjustments? (is|are) not (permitted|allowed)/i },
    { label: "Warranty requirement", sev: "info", note: true, re: /warrant(y|ies)\b[^.]{0,50}\b(year|month|extended|period)|\b(one|two|three|five|\d+)[- ]year warranty/i },
    { label: "Brand-name / \"or equal\" spec", sev: "info", note: true, re: /brand[- ]name|\bor (approved )?equal\b(?! (to|in|or))|salient characteristics/i },
    { label: "Owner can terminate for convenience", sev: "info", note: true, re: /terminat\w+ for (the )?(convenience|government.s convenience)/i },
    { label: "Submittals / samples for approval", sev: "info", note: true, re: /\bsubmittals?\b|samples? (for|must be) (approval|submitted)/i },
    { label: "Local / in-state preference", sev: "info", re: /\b(local|in-state|resident) (vendor|bidder|business|preference)\b/i },
    { label: "Past performance / references", sev: "info", re: /past performance|references|\bCPARS\b|years of experience|similar (projects|contracts)/i },
    { label: "Multi-year / renewal term",  sev: "info", re: /option (year|period)|base (year|period)|\b\d+[- ]year (contract|term)|renewal/i },
    // Requirement checklist rules (specs, submission, delivery, payment, compliance paperwork). They are shown under Requirements on the details page and as chips on the cards.
    { label: "Quantities stated",          sev: "info", note: true, re: /\b\d[\d,]*(?:\.\d+)?\s+(?:units?|each|ea\b|items?|pieces?|licen[sc]es?|seats?|users?|vehicles?|gallons?|tons?|pounds?|lbs?\.?|boxes|cases|sets?|pairs?|acres?|sq\.? ?ft\.?|square feet|linear feet|lots?|doors?|windows?|devices?|computers?|laptops?|buses|trucks?|rooms?|buildings?|sites?|locations?|kits?)\b|\bquantity (of|:)\s*\d|estimated (annual )?quantit/i },
    { label: "Quality / technical standards", sev: "info", note: true, re: /\bASTM\b|\bISO[- ]?\d|\bANSI\b|\bUL[- ]?\d*\s*(listed|certified|approved)|\bNSF\b|\bNFPA\b|\bASHRAE\b|\bIEEE\b|\bFDA[- ](approved|registered)|\bEnergy Star\b|\bMIL-(STD|SPEC)|meets? or exceeds?|conform(s|ing)? to (the )?(specifications?|standards?)/i },
    { label: "Submission format / method", sev: "info", note: true, re: /sealed (bids?|proposals?|quotes?)|submit(ted)? (your )?(bids?|proposals?|quotes?|offers?)?\s*(electronically|online|by email|via|through)|electronic(ally)? submi|hard copy|original and \d+ (copies|cop(y|ies))|\d+ (hard )?cop(y|ies) of (the |your )?(bid|proposal|quote)|\bnotariz|bids? must be (submitted|received|delivered)|(proposals?|bids?|quotes?) (shall|must) be (submitted|signed|sealed|marked)/i },
    { label: "Questions / amendment deadline", sev: "info", note: true, re: /(questions?|inquiries|requests? for clarification)[^.]{0,60}(due|must be (submitted|received)|no later than|deadline|by \d)|deadline for (questions|inquiries)/i },
    { label: "Delivery / completion timeline", sev: "cost", note: true, re: /deliver(y|ed|ies)?[^.]{0,60}within\s+\(?\w+\)?\s*\(?\d*\)?\s*(calendar |business |working )?(days?|weeks?|months?)|within\s+\(?\w+\)?\s*\(?\d*\)?\s*(calendar |business |working )?(days?|weeks?) (of|after|from) (the )?(award|receipt|notice|purchase order|contract|order)|(completion|delivery) (date|time)|completed? (by|within)\s+\w+|period of performance|notice to proceed|\blead[- ]time|\bdelivery schedule/i },
    { label: "Payment terms", sev: "info", note: true, re: /\bnet[- ]?(10|15|20|30)\b|payment (will be made |is due |shall be made )?(within|in) \w*\s*\(?\d+\)?\s*(calendar )?days|invoices?[^.]{0,40}(monthly|within \d+|upon (completion|delivery))|progress payments?|payment terms|prompt pay|paid (upon|after|monthly)|payment (schedule|will be)/i },
    { label: "Required forms / compliance documents", sev: "cost", note: true, re: /\bW-?9\b|affidavit|non-?collusion|certificate of insurance|debarment|conflict of interest (form|disclosure|statement)|representations and certifications|\bSF[- ]?\d{2,4}\b|\bMWBE\b[^.]{0,30}(plan|utilization|form)|utilization plan|equal employment|affirmative action|iran (divest|investment)|anti-?kickback|disclosure (form|statement)|signed (and notarized )?(form|certification)|\bsubmit\b[^.]{0,40}\bcertificates?\b|vendor (application|registration form)/i }
  ];
  // Which checklist group each rule belongs to (shown as one colour per group on the cards, and as sub-headings under Requirements).
  var GROUPS = [
    { id: "specs",    title: "Specs, quantities and quality", color: "#ccfbf1", ink: "#0f5c55" },
    { id: "deadline", title: "Deadlines and submission",      color: "#dbeafe", ink: "#1d4ed8" },
    { id: "delivery", title: "Delivery and schedule",         color: "#ffedd5", ink: "#9a3412" },
    { id: "payment",  title: "Payment and financial",         color: "#dcfce7", ink: "#166534" },
    { id: "certs",    title: "Certifications and compliance", color: "#f3e8ff", ink: "#6b21a8" },
    { id: "terms",    title: "Other terms",                   color: "#e2e8f0", ink: "#334155" }
  ];
  var GROUP_OF = {
    "Quantities stated": "specs", "Quality / technical standards": "specs", "Brand-name / \"or equal\" spec": "specs", "Submittals / samples for approval": "specs",
    "Warranty requirement": "specs", "Domestic-content rule (Buy America / TAA)": "specs", "Hazardous materials handling": "specs",
    "Submission format / method": "deadline", "Questions / amendment deadline": "deadline", "Mandatory site visit / pre-bid": "deadline",
    "Delivery / completion timeline": "delivery", "Delivery terms (FOB / inside delivery)": "delivery", "24/7 or after-hours": "delivery", "Escorted or restricted site access": "delivery",
    "Liquidated damages for late work": "delivery", "Multi-year / renewal term": "delivery",
    "Payment terms": "payment", "Retainage or slow payment terms": "payment", "Bid bond / bid guarantee": "payment", "Bonding capacity minimum": "payment", "Performance / payment bond": "payment",
    "Insurance minimums": "payment", "Prevailing / living wage": "payment", "Fixed price, no escalation": "payment", "Permits and fees on the contractor": "payment",
    "TSA-checked workers": "certs", "Security clearance": "certs", "Background checks / fingerprinting": "certs", "License / certification": "certs", "Minimum experience required": "certs",
    "Required forms / compliance documents": "certs", "Certified payroll / compliance reporting": "certs", "Drug testing of workers": "certs", "Past performance / references": "certs"
  };
  function groupOf(label) { return GROUP_OF[label] || "terms"; }
  var TERM_KEYS = ["specs", "deadline", "delivery", "payment", "certs"]; // the same ids as GROUPS; AI-read lines live in record.terms
  var KEYWORD_ONLY = /^(NY|WY|DE|TXDOT|ID|KS|PA)-/;
  // Short hover text: just the stretch of text around the match, not the whole paragraph.
  function excerpt(text, m) {
    var raw = String(text);
    // m.index is an offset into the raw text: collapse whitespace in the part before the match the same way, so the offset
    // still lands on the match (an indexOf of the match text could hit an earlier copy or miss and fall back to 0).
    var at = raw.slice(0, m.index).replace(/\s+/g, " ").replace(/^ /, "").length;
    text = raw.replace(/\s+/g, " ").trim();
    var max = 120;
    // The sentence holding the match: from the previous ". " to the next one.
    // A ". " after an abbreviation ("F.O.B.", "R.S.", "No.") or before a lowercase word does not end the sentence.
    function stop(i) { return !/^[a-z]/.test(text.slice(i + 2)) && !/\b(?:[A-Za-z]|Nos?|St|Ft|Mt|Dr|Inc|Co|Corp|Ltd|Ave|Blvd|Rd|Bldg|Dept|approx|vs)$/.test(text.slice(0, i)); }
    var start = text.lastIndexOf(". ", at);
    while (start >= 0 && !stop(start)) start = start ? text.lastIndexOf(". ", start - 1) : -1;
    start = start < 0 ? 0 : start + 2;
    var end = text.indexOf(". ", at);
    while (end >= 0 && !stop(end)) end = text.indexOf(". ", end + 1);
    end = end < 0 ? text.length : end + 1;
    var s = text.slice(start, end);
    if (s.length <= max) return s;
    // Still long: keep a window around the match, cut at word boundaries.
    var a = Math.max(0, at - start - 40), b = Math.min(s.length, a + max);
    if (a > 0) a = s.indexOf(" ", a) + 1 || a;
    if (b < s.length) { var sp = s.lastIndexOf(" ", b); if (sp > a) b = sp; }
    return (a > 0 ? "…" : "") + s.slice(a, b).trim() + (b < s.length ? "…" : "");
  }
  // The full notice text behind a chip (the popup on hover): the whole line that matched. Very long sources (whole documents)
  // are cut back to the sentences around the match.
  function passage(text, m) {
    var raw = String(text), flat = raw.replace(/\s+/g, " ").trim();
    if (flat.length <= 700) return flat;
    var at = raw.slice(0, m.index).replace(/\s+/g, " ").replace(/^ /, "").length;
    var from = Math.max(0, at - 350), to = Math.min(flat.length, at + 450);
    var a = from ? flat.indexOf(". ", from) : -1, b = flat.lastIndexOf(". ", to);
    a = a >= 0 && a < at ? a + 2 : from;
    var cut = to < flat.length && !(b > at);
    var end = to < flat.length && !cut ? b + 1 : to;
    return (a > 0 ? "…" : "") + flat.slice(a, end).trim() + (cut ? "…" : "");
  }
  // First match of each rule across `src` (an array of strings) -> fact list.
  function scan(src, kw) {
    var out = [];
    FACT_RULES.forEach(function (rule) {
      for (var i = 0; i < src.length; i++) {
        var m = rule.re.exec(src[i]);
        if (m) { var f = { label: rule.label, sev: rule.sev, grp: groupOf(rule.label), why: excerpt(src[i], m), text: passage(src[i], m) }; if (rule.gate) f.gate = true; if (rule.note) f.note = true; if (kw) f.kw = true; out.push(f); return; }
      }
    });
    return out;
  }
  // Facts from the full text of a notice and its readable attachments (HTML page text, Word files). Run at fetch time and
  // saved on the record as docFacts. PDFs are read by the model only, so they reach the record through shall/requires.
  function scanText(text) {
    text = String(text || "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
    return text.trim() ? scan([text], false) : [];
  }
  function keyFacts(r) {
    var x = r.details || {};
    var src = [];
    // States whose notices carry no readable documents (NY, WY, DE, TXDOT, ID, KS, PA) get a free keyword match on the title and scope line.
    var kw = !r.aiRead && KEYWORD_ONLY.test(String(r.id || ""));
    if (kw && r.title) src.push(r.title);
    if (r.scope) src.push(r.scope);
    (r.shall || []).forEach(function (s) { src.push(s.text); });
    (x.requirements || []).forEach(function (q) { src.push(q); });
    (r.terms ? TERM_KEYS : []).forEach(function (k) { (r.terms[k] || []).forEach(function (q) { src.push(q); }); }); // AI-read requirement lines
    if (x.restriction) src.push(x.restriction);
    var out = scan(src, kw);
    // Facts found in the attached documents' full text fill in what the short summary lines missed.
    (r.docFacts || []).forEach(function (f) {
      if (!out.some(function (o) { return o.label === f.label; })) out.push(f);
    });
    return out;
  }
  // Plain-language meaning of each chip, for the hover popover. Keyed by FACT_RULES label.
  var EXPLAIN = {
    "TSA-checked workers": "Workers must pass a federal transportation security check (TSA/TWIC) before they can work on site, usually at airports, ports or similar sites. Getting these takes time and money.",
    "Security clearance": "Staff need a government security clearance or similar vetting. If your people do not already have one, you probably cannot bid.",
    "Background checks / fingerprinting": "Your workers must pass background checks or be fingerprinted before getting on site. Plan for the time and cost.",
    "License / certification": "You need a specific trade license or certification (for example electrician, plumber or OSHA training) to bid or do the work.",
    "Minimum experience required": "The buyer requires a minimum number of years of experience. Without it, your bid may be rejected.",
    "Bid bond / bid guarantee": "You must put up a guarantee with your bid (a bond or a deposit, often 5% of the bid). It protects the buyer if you win and then walk away.",
    "Bonding capacity minimum": "You need a surety company willing to back you for a set dollar amount of bonds. Small or new companies often cannot qualify.",
    "Performance / payment bond": "If you win, you must buy a bond from a surety that guarantees you will finish the job and pay your suppliers. It adds to your cost.",
    "Insurance minimums": "You must carry a minimum amount of insurance (such as liability or workers' compensation). Check that your policy is large enough.",
    "Prevailing / living wage": "You must pay workers at least a government-set wage rate, which is often higher than your normal pay. This raises your labor cost.",
    "Mandatory site visit / pre-bid": "You must attend a visit to the site or a pre-bid meeting. If you miss it, your bid can be thrown out.",
    "24/7 or after-hours": "The work may need nights, weekends or on-call response. That means extra staffing and overtime cost.",
    "Domestic-content rule (Buy America / TAA)": "Materials or products must be made in the USA (or in approved trade-deal countries). Imported goods may not be allowed.",
    "Retainage or slow payment terms": "The buyer may hold back part of your pay until the job is done, or pay late (45 to 90 days). Expect slower cash flow.",
    "Liquidated damages for late work": "You pay a set penalty for each day the work is late.",
    "Delivery terms (FOB / inside delivery)": "There are specific delivery rules, such as who pays freight, or delivery inside the building. These can add shipping cost.",
    "Escorted or restricted site access": "The site is secured, so you may need an escort or a badge to get in. Work can be slower and need more planning.",
    "Drug testing of workers": "Your workers must pass drug tests, or you must run a drug-free workplace program.",
    "Certified payroll / compliance reporting": "You must file regular payroll or compliance reports to prove you follow wage and workforce rules. This means extra paperwork.",
    "Permits and fees on the contractor": "You are responsible for getting and paying for permits, so add them to your price.",
    "Hazardous materials handling": "The job involves hazardous materials such as asbestos or lead paint. Special training, handling and disposal are likely needed.",
    "Fixed price, no escalation": "Your price is locked in. If material or labor costs rise, you absorb the increase.",
    "Warranty requirement": "You must stand behind the work or product for a set period and fix defects at your own cost.",
    "Brand-name / \"or equal\" spec": "The buyer names a specific brand. You can offer an equal product, but you must show it matches.",
    "Owner can terminate for convenience": "The buyer can cancel the contract at any time, even if you did nothing wrong. You are usually paid only for work done so far.",
    "Submittals / samples for approval": "You must send samples or documents for approval before starting or ordering. This can slow the schedule.",
    "Local / in-state preference": "The buyer may favor local or in-state businesses. Outside bidders can be at a disadvantage.",
    "Past performance / references": "The buyer will check your past jobs or references. Have similar projects and contacts ready.",
    "Quantities stated": "The notice states how much is wanted. Check you can supply that amount, and price the whole quantity.",
    "Quality / technical standards": "The product or work must meet named industry standards (such as ASTM, ISO, UL or NFPA). Ask your supplier for proof before you bid.",
    "Submission format / method": "The notice sets how your bid must be sent (sealed, electronic, a number of copies, signed or notarized). A bid in the wrong format can be rejected.",
    "Questions / amendment deadline": "Questions about the notice are only accepted until a set date, earlier than the bid deadline. Ask early.",
    "Delivery / completion timeline": "The work or goods are due within a set time after award. Check you can meet it.",
    "Payment terms": "The notice says when and how you get paid (for example net 30, or monthly invoices). Check it fits your cash flow.",
    "Required forms / compliance documents": "You must send extra paperwork with your bid (forms, affidavits, W-9, certificates). Missing one can disqualify the bid.",
    "Multi-year / renewal term": "The contract can run several years or be renewed. That is steady work, but your price is held for a long time."
  };
  var OPEN_ALL = "Open to all businesses";
  EXPLAIN[OPEN_ALL] = "When a notice says no set-aside is used, any company can bid, regardless of size or ownership status. You compete against larger firms, but you also don't need a special certification.";
  // "No Set aside used" (as SAM.gov words it) is shown as "Open to all businesses"
  root.asideLabel = function (s) { return /^\s*no set[- ]?aside( used)?\.?\s*$/i.test(String(s || "")) ? OPEN_ALL : s; };
  function explainFact(label) {
    label = String(label || "");
    if (EXPLAIN[label]) return EXPLAIN[label];
    var l = label.toLowerCase();
    if (/disabled veteran|veteran-owned|^8\(a\)/.test(l) || (/set-aside|only$/.test(l) && !/brand/.test(l)) || /\b(sdvosb|vosb|wosb|edwosb|hubzone|8\(a\)|small business|mbe|wbe|dbe|mwbe|sdvob)\b/.test(l)) {
      var s = [];
      // "Service-Disabled Veteran-Owned Small Business" is one category, not "small business" plus "veteran-owned"
      l = l.replace(/\bm\/?wbe\b/g, "mbe wbe");
      l = l.replace(/(owned|hubzone|8\(a\)|disadvantaged)\s+small business(es)?/g, "$1");
      if (/small business|\bsb\b/.test(l)) s.push("small businesses");
      if (/sdvosb|sdvob/.test(l)) s.push("service-disabled veteran-owned businesses");
      else if (/disabled veteran/.test(l)) s.push("service-disabled veteran-owned businesses");
      else if (/\bvosb\b|veteran-owned/.test(l)) s.push("veteran-owned businesses");
      if (/edwosb/.test(l)) s.push("economically disadvantaged women-owned businesses");
      else if (/wosb/.test(l)) s.push("women-owned businesses");
      if (/hubzone/.test(l)) s.push("businesses in federally designated HUBZone areas");
      if (/8\(a\)/.test(l)) s.push("firms in the SBA 8(a) program");
      if (/mbe|minority/.test(l)) s.push("minority-owned businesses");
      if (/wbe/.test(l) && !/wosb/.test(l)) s.push("women-owned businesses");
      if (/dbe/.test(l)) s.push("disadvantaged businesses");
      var who = s.length ? s.join(", ") : "certain types of businesses";
      if (/subcontracting|goals|participation/.test(l)) return "The winner is expected to give part of the work to " + who + " (shown as goals). Check whether you qualify or can team up with one.";
      var whoText = s.length > 1 ? s.slice(0, -1).join(", ") + " or " + s[s.length - 1] : who;
      return "The buyer set this contract aside: only " + whoText + " can bid. If your company does not officially hold this status, your bid will be rejected, so skip it.";
    }
    if (/optional pre-bid/.test(l)) return "There is a pre-bid meeting, but you do not have to attend. It is still a good chance to ask questions.";
    if (/eligibility not checked/.test(l)) return "The notice documents were not read, so we do not know who is allowed to bid. Open the notice to check.";
    return "";
  }
  root.explainFact = explainFact;
  // Chip labels cut off mid-phrase by older extraction ("... good standing (corporations and") lose the dangling fragment.
  root.cleanLabel = function (s) {
    s = String(s || "").trim();
    var o = s.lastIndexOf("("), c = s.lastIndexOf(")");
    if (o > c && o > 8) s = s.slice(0, o);
    return s.replace(/[\s,;:\-–]+$/, "").replace(/\s+(and|or|for|of|with|in|to|the|a|over|under)$/i, "").trim();
  };
  // Short display form of a chip label: drops the legal tail ("under the ...", "to the extent ...", "issued by ...") and a leading state name, caps at ~34 chars.
  // The full wording stays available through data-key (the hover-for-meaning popup).
  var STATES = "Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming";
  var STATE_RE = new RegExp("^(" + STATES + ")\\s+(?=\\w)", "i");
  root.shortLabel = function (s) {
    s = root.cleanLabel ? root.cleanLabel(s) : String(s || "").trim();
    var t = s.replace(/\s*\([^)]*\)?/g, "")
      .split(/,|;|\s+(?:under|pursuant|per|in accordance|as required|as defined|issued by|granted by|to the extent|that|which|who|if|when|where|with respect|in order|and|naming|including|showing|stating|demonstrating)\b/i)[0]
      .replace(STATE_RE, "")
      .replace(/^(?:a|an|the|valid|current|active|proof of|evidence of)\s+/i, "")
      .replace(/\s+(?:for|of|from|to|in|on|by|the|a|an|and|or|with)$/i, "")
      .trim();
    if (t.length < 4) t = s;
    if (t.length > 34) { t = t.slice(0, 34).replace(/\s+\S*$/, ""); while (/\s+(?:for|of|from|to|in|on|by|the|a|an|and|or|with|at)$/i.test(t)) t = t.replace(/\s+\S+$/, ""); }
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : s;
  };
  // Plain-language meanings for free-form chip wording (anything without a FACT_RULES label or a set-aside).
  // First match wins, so the specific terms come before the broad ones. Say what the thing IS; do not repeat the label.
  var MEANINGS = [
    // federal registrations and certifications (before the state-registration and "certification" catch-alls)
    [/representations and certifications(?!.*sam\.gov)(?!.*sam registration)/, "A standard federal questionnaire about your company (size, ownership, legal history), usually filled in once a year on SAM.gov. Make sure yours is current."],
    [/naics/, "NAICS codes are federal numbers for types of business. Your free SAM.gov registration must list the code this notice names."],
    [/tdp access/, "The drawings and technical files are restricted. You need a SAM.gov account approved for access before you can download them."],
    [/vetcert/, "VetCert is the Small Business Administration's program that verifies veteran-owned firms. You must apply and be approved; saying you are veteran-owned is not enough."],
    [/joint certification|\bjcp\b/, "The Joint Certification Program lets U.S. and Canadian companies receive military technical data that is export-restricted. You apply for it before you can get the drawings."],
    [/sam\.gov|\bsam\b|\bccr\b.*(registration|www)|ccr\.gov/, "SAM.gov is the federal government's vendor list. Your company needs a free, active registration there to be awarded federal work; allow several weeks, and renew it every year."],
    [/export control/, "The item or its drawings are restricted from foreigners by U.S. export law. Your company must be cleared to receive and protect them."],
    // state and local paperwork
    [/certificate of responsibility|\bcor\b/, "Mississippi's Certificate of Responsibility is a state contractor license needed for larger public construction jobs. You apply to the State Board of Contractors, and the number usually goes on the bid envelope."],
    [/debar|suspended/, "Your company and its owners must not be banned from government contracts. You usually sign a statement confirming that."],
    [/tax clearance|compliance express|compliance (\w+ )?(clearances?|certificates?|proof)|tax and (good-standing )?compliance|\bhce\b|dlir/, "You must prove your company is up to date on state and federal taxes and employer obligations (unemployment, workers' comp). Hawaii offers an online service, Hawaii Compliance Express, that produces this proof."],
    [/clia/, "CLIA is the federal approval a medical laboratory needs to test human samples."],
    [/public work|dol 220|dol registration/, "New York requires contractors on public construction and similar jobs to register with the state Department of Labor before bidding or working."],
    [/secretary of state|\bsos\b|good standing|business registration|registered to do business|compliant non-hawaii|^\w+ registration$/, "Your company must be on the state's business register (usually with the Secretary of State) and in good standing, meaning annual filings and fees are up to date. Out-of-state firms need to register too."],
    [/(vendor|supplier|bidder) ?(\w+ ){0,3}registration|registration.*(bidder|vendor)|registered bidder|vendor self|lapac|lagov|unspsc|\bosp\b|vtbuys|magic/, "Sign your company up in the buyer's vendor system before bidding. It is how they identify you, send notices and pay you, and approval can take days."],
    [/sales tax registration/, "You must be registered with the state to collect sales tax, or certify that you will collect it."],
    [/pe registration/, "An engineer licensed by the state (a PE) is required."],
    // odds and ends
    [/newly manufactured/, "Parts must be brand new from production. Used, rebuilt or old surplus stock will not be accepted."],
    [/paratroop/, "Equipment for parachute troops can only come from sources the military has listed as approved for it."],
    [/tec questionnaire/, "A questionnaire the buyer wants filled in and returned with your bid. Look for it in the attachments."],
    [/crisis prevention institute/, "Only the Crisis Prevention Institute, or a seller it has authorized, can supply this training program."],
    // pre-approval lists and accounts
    [/passport/, "PASSPort is New York City's online vendor system. You need an account there, with your company's background questionnaire filled in, to do business with the city. Set it up early."],
    [/accelerator/, "HHS Accelerator is New York City's pre-approval system for health and human services providers. You apply once with company documents, and only approved organizations can compete."],
    [/qpl|qualified products? list|approved (materials?|products?) list/, "The buyer keeps a list of products it has already tested and accepted. Only a product on that list will do, and getting a new one added usually takes too long for this bid."],
    [/approved (\w+ )?source|approved source|source[- ]control|government source approval|source approval|qualified source|anu approval|authorized (\w+ )?source|\b\w+ source$|sole source/, "Only suppliers the buyer has already approved (or the one named company) can provide this item. If you are not that supplier or an authorized seller for them, you would need approval first, which can take months."],
    [/prequalif|pre-qualif|\bpql\b/, "You must be approved by the buyer before you can bid: you send in company history, finances and references, and they decide whether you make the list. \"Unless waived\" means the buyer may let some bidders skip this."],
    [/contract holder|\bmac\b|\bbpa\b|seaport|idiq|gsa|sewp|contract vehicle/, "Only companies that already won an earlier umbrella contract with this buyer can bid here. If you do not hold it, you cannot respond directly, though you may be able to work under a company that does."],
    [/plan ?holder/, "You must get the bid documents from the official source so your company is recorded on the list of people who have them. Bids from companies not on that list may be refused."],
    // dealer / manufacturer standing
    [/(manufacturer|authoriz\w+) (\w+ )?letter|letter.*(dealer|distributor)/, "You need a letter from the manufacturer confirming you are allowed to sell or service its product. Ask them early, since it can take days or weeks."],
    [/oem traceability|traceab/, "You must be able to show paperwork tracing each part back to the original maker, to prove it is genuine."],
    [/distributor|reseller|dealer coverage|\boem\b|authorized (\w+ )*(dealer|vendor|technician|repair|service)|factory[- ]authorized|manufacturer[- ]authorized|manufacturer or|manufacturer status|acceptable brand|authorization$|dealer (normally|status)|seafood dealer/, "The maker of the product must recognize your company (or your technicians) to sell or service it. \"OEM\" means the original manufacturer. Buying the item on the open market and reselling it is usually not enough."],
    // numbers and registrations
    [/cmmc|sprs/, "CMMC is the Defense Department's cybersecurity standard. Your company must meet the stated level and record it in the government's system (SPRS) before award. Level 1 is a self-check of basic protections; higher levels are stricter."],
    [/nonmanufacturer/, "A small business that resells instead of making the item must generally supply a product made by another small U.S. business, unless this rule has been waived."],
    [/dsbs/, "DSBS is the Small Business Administration's online directory of small firms. Your company's profile there must be active, which is managed through your SAM.gov registration."],
    [/vets-?4212/, "Federal contractors file a yearly VETS-4212 report with the Labor Department counting the veterans they employ. You must be up to date with it."],
    [/piee/, "PIEE is the Defense Department's online portal for bids and invoices. You need an account there, and approval of that account can take a while."],
    [/unique entity id|\buei\b|\bcage\b/, "These are ID codes for your company in federal contracting. You get them by registering for free on SAM.gov, which can take a few weeks."],
    [/vendor (id|number)|(sc|state|mdot) (vendor )?number|business account number|tax (account |id )?number|bidder id|cor number|contractor cor/, "This is an ID number the state assigns when you register your company with it. You usually have to include it with your bid, so register first."],
    [/hiepro|njstart|nevada ?epro|impacs|paymode|\bvss\b|supplier portal|bidder profile|seller account|\becds\b|electronic quote|online ordering/, "The buyer runs this through its own online system. Create your company's account there ahead of time; bids, orders or payments may not be accepted any other way."],
    // brands and products
    [/brand|john deere|kohler|cisco|rolls-royce|part number|approved part/, "The buyer wants a particular maker's product or part. Check the notice to see whether a comparable product is allowed; if it is not, you can only bid if you can supply that exact one."],
    // insurance, bonds, money
    [/certificates? of insurance/, "A one-page proof from your insurance broker showing what coverage you carry and for how much. Ask your broker for it before the deadline."],
    [/\bnaic\b|insurer|licensed surety|treasury circular/, "Your insurance or bond must come from a company that meets the buyer's rules, such as being licensed or federally approved. Ask your broker to confirm this before buying."],
    [/bid (bond|security|guarantee)|proposal (guarantee|security)/, "You must send money or a bond along with your bid, usually a percentage of your price. It is a promise that you will sign the contract if you win; walk away and you can lose it."],
    [/line of credit/, "You must show that a bank will lend your company at least this much, as proof you can pay costs before the buyer pays you."],
    [/federal reserve|fdic|state-approved institution/, "Only banks that meet this regulatory status can bid. It protects the public money they would be holding."],
    // standards and certificates
    [/iso ?900\d|quality (system|manual)|qc manual/, "You need a written, working quality-control system: how you check your work, record problems and fix them. ISO 9001 is the common international standard, normally confirmed by an outside auditor."],
    [/nadcap|iso ?17025|nvlap|accredited (toxicology )?(testing )?lab|lab accreditation/, "Testing must be done by a laboratory that an independent body has checked and approved as reliable."],
    [/8130|faa.*(145|repair station)|faa-certified/, "This is aviation approval from the FAA: the repair shop must be FAA-certified, or each part must come with an FAA tag showing it is airworthy."],
    [/certificate of (conformance|compliance$)/, "A signed statement that what you deliver meets the required specifications."],
    [/halal/, "The food must be certified as prepared according to Islamic dietary law, with proof included."],
    // people, training, meetings
    [/pre-?bid training|pre-?proposal|pre-?bid|site visit|job ?site visit|jobsite/, "There is a meeting, training or site visit for bidders. When it is required, anyone who does not attend (and sign in) can have their bid rejected, so check the date now."],
    [/project labor agreement/, "The job runs under a pre-set agreement with construction unions covering pay, hiring and work rules. You must follow it, even if your company is not unionized."],
    [/apprentic/, "Your company must take part in a registered apprenticeship program that trains new workers in the trade."],
    [/confined space/, "Workers who enter tanks, manholes or other tight, hazardous spaces need special safety training and equipment."],
    [/osha/, "OSHA safety training: workers on site need to have completed the course (the number is its length in hours) and be able to show their card."],
    [/security assessment|\bato\b/, "Your computer system must pass an outside security review and be formally approved before it can handle the buyer's data."],
    [/hipaa/, "You will handle private health information, so you must follow federal privacy law and sign an agreement promising to protect it."],
    [/training|numeracy|reading|teach|tccc|instructor/, "The people doing the work need this specific training or approved status. Check that your staff already have it and can show proof."],
    [/key personnel/, "The buyer cares who will do the work: you must name your main people and show their qualifications, and may need approval to replace them."],
    // vehicles, places, capacity
    [/truck|trailer|fleet|vehicles/, "You must have suitable vehicles of the stated kind or number to do the job. Confirm you own or can lease them before bidding."],
    [/within \d+ miles|surrounding|\boffice\b|on-site presence|contact point|on the island|housing facility|service facility|repair facility/, "Your business needs a physical location or local presence in or near the stated area. Companies based far away may not qualify."],
    [/warehouse|storage/, "You need enough storage space to hold the goods. You will be asked to show you have it."],
    [/equipment/, "You must already have the equipment needed to do this work safely."],
    [/website/, "You must have a working website where the buyer can see or order your products."],
    // who you are
    [/501\(c\)|nonprofit|community-based|developer or owner/, "Only a certain kind of organization can apply (such as a registered nonprofit, a local community group or a property developer). A company outside that group would be turned away."],
    [/medicaid/, "You must already be signed up as a Medicaid provider, so the state can pay you for services to Medicaid patients."],
    [/provider approval|capability approval|approval$/, "A government agency must have reviewed and approved your organization for this kind of work before you can win it."],
    [/authorized to (transact|conduct) business|legally authorized|business authorization/, "Your company must be legally allowed to operate in that state, which for out-of-state firms usually means registering with the Secretary of State."],
    [/registered contractor/, "Contractors must be on the government's contractor registry before they can take the job."],
    [/five-year|completed|similar projects|business history|years/, "You must show a track record of this kind of work. Gather past jobs, dates and contact people who can vouch for you."],
    [/public copy/, "Send a second copy of your bid with trade secrets and private details blacked out, because it may be shown to the public."],
    [/locum/, "Only agencies that supply temporary (fill-in) doctors or clinicians fit this."],
    [/landscape horticulturist/, "Someone on your team must hold the state's professional credential for landscaping and plant care."],
    [/health plan|adt solution|test platform/, "Your product or system must already meet the stated bar, with proof it works at that scale or has the required approval."]
  ];
  // Always returns a real sentence for a chip: a specific explanation when we know one, else one built from the wording itself.
  root.describeFact = function (label) {
    var known = explainFact(label);
    if (known) return known;
    var l = String(label || "").toLowerCase();
    for (var i = 0; i < MEANINGS.length; i++) if (MEANINGS[i][0].test(l)) return MEANINGS[i][1];
    if (/secretary of state|good standing|registered (to|with|in)|registration/.test(l)) return "Your company must be officially registered with the state, and in good standing (annual reports filed, fees paid), to win or hold this contract. Check your status with the state's Secretary of State office before you bid.";
    if (/licen[sc]e|licensed|permit/.test(l)) return "You need this license or permit to bid or do the work. If you do not hold it, get it first or team up with a company that does.";
    if (/proprietary|brand.?name|sole.?source|single.?source/.test(l)) return "The buyer specifies a particular brand-name product. Bid only if you are an authorized dealer or reseller of it, or the notice says \"or equal\" and you can offer a comparable product.";
    if (/certif|accredit/.test(l)) return "You need this certification or accreditation. Without it your bid can be rejected.";
    if (/insurance|liability|workers.? comp/.test(l)) return "You must carry this insurance. Confirm your policy meets the stated amounts and ask your broker for a certificate.";
    if (/bond|surety/.test(l)) return "A bond (a guarantee backed by a surety company) is required. It adds cost, and new companies can find it hard to qualify.";
    if (/\bsam\b|system for award|uei|cage|vendor regist|supplier regist|w-?9/.test(l)) return "You must be registered as a vendor (or send the stated form) before you can be paid. Registration can take days or weeks, so start early.";
    if (/gsa|schedule|sewp|contract vehicle|idiq/.test(l)) return "Only companies already on this contract vehicle can bid. If you are not on it, you cannot respond directly.";
    if (/experience|years|past performance|reference/.test(l)) return "The buyer wants proof of relevant experience. Have similar past jobs and references ready.";
    if (/clearance|background|fingerprint|citizen/.test(l)) return "Your staff must pass a background or security check before working for this buyer. Plan for the time and cost.";
    if (/tax|debar|suspen|compliance|affidavit|disclosure|ethic/.test(l)) return "You must be in good legal and tax standing and may need to sign a statement saying so. Gather these documents before the deadline.";
    return "We do not have a plain-language explanation for this one yet. Open the notice to see what it asks for, and ask the buyer's contact if it is unclear.";
  };
  root.computeFacts = keyFacts;
  root.REQ_GROUPS = GROUPS;
  root.reqGroupOf = function (label) { return GROUP_OF[label] || ""; }; // "" = not a checklist item (e.g. a set-aside)
  root.scanText = scanText;
  if (typeof module !== "undefined" && module.exports) module.exports = { computeFacts: keyFacts, scanText: scanText, explainFact: explainFact, GROUPS: GROUPS, groupOf: groupOf };
})(typeof window !== "undefined" ? window : globalThis);
