import type { ProductView, ContactInfo } from "./content";
import type { Locale } from "./i18n/config";
import en from "./i18n/en";
import fr from "./i18n/fr";
import ar from "./i18n/ar";
import { labelsFromDict, priceSummary, type PriceLabels } from "./pricing";

/**
 * SmartManager site assistant: answers visitors' questions from the site's own published content
 * (products, FAQ) plus a small multilingual intent layer. No external AI service and no API key is needed,
 * and it never invents facts: when it has no answer it says so and points to support.
 */
export type Link = { label: string; href: string; external?: boolean };
export type Reply = { answer: string; links: Link[] };
export type Knowledge = { products: ProductView[]; faqs: { q: string; a: string; topic?: string }[]; contact: ContactInfo };
export type Intent = "order" | "book" | "info";

// ───────────────────────── text normalisation (FR diacritics, Arabic letter variants)
const AR_DIACRITICS = /[ً-ٰٟـ]/g;
export function normalize(s: string): string {
  return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(AR_DIACRITICS, "")
    .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[^\p{L}\p{N}\s@.]/gu, " ").replace(/\s+/g, " ").trim();
}
const STOP = new Set(("the a an and or of to in on for is are do does can i you we it my your how what which with at by from this that me us " +
  "le la les un une des et ou de du en pour est sont je vous nous il mon votre comment quoi que qui avec sur par ce cette " +
  "في من على الى الي ان هل ما كيف هذا هذه عن مع و او").split(" "));
function tokens(s: string): string[] {
  return normalize(s).split(" ").map((w) => w.replace(/^ال(?=\p{L}{3,})/u, "").replace(/(?<=\p{L}{4})(s|es|x)$/u, "")).filter((w) => w.length >= 2 && !STOP.has(w));
}
/** Short keywords match whole words; longer ones (or phrases) match as substrings, so stems like "telecharg" work. */
const has = (q: string, words: string[]) => {
  const n = " " + normalize(q) + " ";
  // "=word" forces a whole-word match (e.g. "=install" must not match "installments")
  return words.some((w) => { const whole = w.startsWith("="); const nw = normalize(whole ? w.slice(1) : w); return !whole && (nw.length > 4 || nw.includes(" ")) ? n.includes(nw) : n.includes(" " + nw + " "); });
};

const LABELS: Record<Locale, PriceLabels> = { en: labelsFromDict(en as any), fr: labelsFromDict(fr as any), ar: labelsFromDict(ar as any) };
const priceOf = (p: ProductView, l: Locale) => priceSummary(p.pricingModel, p.prices, l, LABELS[l]);

// ───────────────────────── localized copy
const TXT: Record<Locale, Record<string, string>> = {
  en: {
    greeting: "Hello! I can tell you about SmartManager’s products, pricing, downloads, accounts and support. What would you like to know?",
    thanks: "You’re welcome! Anything else I can help with?",
    order: "You can order through the **SmartManager AI Agent**, an AI assistant that takes orders, bookings and payments for your business, available now on its own platform. For software and other products, open the product page to see how to buy; products marked “coming soon” are not yet on sale, and you can ask to be notified.",
    book: "Bookings and reservations are a feature of the **SmartManager AI Agent**. To arrange a demo or ask about a service, our team will be happy to help — send us a message and we will get back to you.",
    info: "SmartManager is a software company building **AI solutions, SaaS platforms and business applications** that help businesses work smarter and grow. Ask me about any product, pricing, downloads or support.",
    contact: "You can reach us at **{email}** or call **{phone}** ({location}). You can also use the contact form and we will reply by email.",
    pricing: "Prices and plans are shown on each product page as soon as they are published; none are published for products that are still “coming soon”. The AI Agent’s plans are on its own website. For a quote on anything else, contact us.",
    download: "Downloads are listed on the product page. Public files can be downloaded directly; purchased or licensed software is available in your account after purchase. Each file lists its version and SHA-256 checksum.",
    account: "An account is optional: you can browse and buy without one. If you create one you can manage your products, downloads, purchases, subscriptions and licenses in one place.",
    refund: "Refund terms are shown on the plan before you pay and are described in our Refund Policy. To request a refund, email {email} with your order reference.",
    subscription: "Subscriptions renew automatically each billing period until you cancel; after cancelling you keep access until the end of the paid period. See the Subscription Policy for details.",
    languages: "The website is available in English, French and Arabic (with full right-to-left support). Use the language selector in the top bar.",
    pricesIntro: "Published prices:", noPriceProduct: "A price has not been published for {name} yet. Contact us for a quote.", priceWord: "Price",
    products: "Here is what we offer:",
    productAvail: "It is available now.", productSoon: "It is coming soon — availability and pricing will be published when confirmed. You can ask to be notified.",
    features: "Highlights",
    fallback: "I couldn’t find a precise answer to that. You can ask about our products, pricing, downloads, accounts or support — or contact our team and we will help.",
    lProducts: "Browse products", lAgent: "Open the AI Agent", lContact: "Contact us", lFaq: "Read the FAQ", lAbout: "About SmartManager", lLogin: "Sign in", lRegister: "Create an account",
    lRefund: "Refund Policy", lSub: "Subscription Policy", lProduct: "View details", lVisit: "Visit product", lNotify: "Notify me", lAiSolutions: "AI Solutions", lPrivacy: "Privacy Policy",
  },
  fr: {
    greeting: "Bonjour ! Je peux vous renseigner sur les produits, les tarifs, les téléchargements, les comptes et l’assistance de SmartManager. Que souhaitez-vous savoir ?",
    thanks: "Avec plaisir ! Puis-je vous aider sur autre chose ?",
    order: "Vous pouvez commander via **SmartManager AI Agent**, un assistant IA qui prend les commandes, réservations et paiements de votre entreprise, disponible dès maintenant sur sa propre plateforme. Pour les logiciels et autres produits, ouvrez la page du produit pour voir comment l’acheter ; les produits « bientôt disponibles » ne sont pas encore en vente, et vous pouvez demander à être prévenu.",
    book: "Les réservations et rendez-vous sont une fonctionnalité de **SmartManager AI Agent**. Pour organiser une démonstration ou poser une question sur un service, notre équipe vous répondra volontiers — envoyez-nous un message.",
    info: "SmartManager est une entreprise de logiciels qui conçoit des **solutions d’IA, des plateformes SaaS et des applications métier** pour aider les entreprises à travailler plus intelligemment et à se développer. Interrogez-moi sur un produit, les tarifs, les téléchargements ou l’assistance.",
    contact: "Vous pouvez nous joindre à **{email}** ou au **{phone}** ({location}). Vous pouvez aussi utiliser le formulaire de contact : nous répondrons par e-mail.",
    pricing: "Les prix et offres sont affichés sur chaque page produit dès qu’ils sont publiés ; aucun n’est publié pour les produits « bientôt disponibles ». Les offres de l’AI Agent figurent sur son propre site. Pour un devis sur autre chose, contactez-nous.",
    download: "Les téléchargements sont listés sur la page du produit. Les fichiers publics se téléchargent directement ; les logiciels achetés ou sous licence sont disponibles dans votre compte après l’achat. Chaque fichier indique sa version et son empreinte SHA-256.",
    account: "Le compte est facultatif : vous pouvez parcourir et acheter sans compte. Si vous en créez un, vous gérez vos produits, téléchargements, achats, abonnements et licences au même endroit.",
    refund: "Les conditions de remboursement sont affichées sur l’offre avant le paiement et décrites dans notre Politique de remboursement. Pour demander un remboursement, écrivez à {email} avec votre référence de commande.",
    subscription: "Les abonnements se renouvellent automatiquement à chaque période jusqu’à résiliation ; après résiliation, vous gardez l’accès jusqu’à la fin de la période payée. Voir la Politique d’abonnement.",
    languages: "Le site est disponible en anglais, français et arabe (avec prise en charge complète de la droite vers la gauche). Utilisez le sélecteur de langue en haut de page.",
    pricesIntro: "Prix publiés :", noPriceProduct: "Aucun prix n’est encore publié pour {name}. Contactez-nous pour un devis.", priceWord: "Prix",
    products: "Voici notre offre :",
    productAvail: "Il est disponible dès maintenant.", productSoon: "Il sera bientôt disponible — la disponibilité et les prix seront publiés une fois confirmés. Vous pouvez demander à être prévenu.",
    features: "Points clés",
    fallback: "Je n’ai pas trouvé de réponse précise. Vous pouvez m’interroger sur nos produits, tarifs, téléchargements, comptes ou l’assistance — ou contacter notre équipe.",
    lProducts: "Voir les produits", lAgent: "Ouvrir l’AI Agent", lContact: "Nous contacter", lFaq: "Lire la FAQ", lAbout: "À propos de SmartManager", lLogin: "Se connecter", lRegister: "Créer un compte",
    lRefund: "Politique de remboursement", lSub: "Politique d’abonnement", lProduct: "Voir les détails", lVisit: "Visiter le produit", lNotify: "Me prévenir", lAiSolutions: "Solutions IA", lPrivacy: "Politique de confidentialité",
  },
  ar: {
    greeting: "مرحباً! يمكنني إخبارك عن منتجات SmartManager والأسعار والتنزيلات والحسابات والدعم. ماذا تريد أن تعرف؟",
    thanks: "عفواً! هل يمكنني مساعدتك في شيء آخر؟",
    order: "يمكنك الطلب عبر **SmartManager AI Agent**، وهو مساعد ذكي يتلقى الطلبات والحجوزات والمدفوعات لنشاطك، ومتاح الآن على منصته الخاصة. أما البرمجيات والمنتجات الأخرى فافتح صفحة المنتج لمعرفة طريقة الشراء؛ والمنتجات المعلَّمة «قريباً» غير معروضة للبيع بعد ويمكنك طلب إبلاغك.",
    book: "الحجوزات والمواعيد ميزة في **SmartManager AI Agent**. ولترتيب عرض توضيحي أو للاستفسار عن خدمة، يسعد فريقنا مساعدتك — أرسل لنا رسالة وسنعود إليك.",
    info: "SmartManager شركة برمجيات تبني **حلول الذكاء الاصطناعي ومنصات SaaS وتطبيقات الأعمال** لمساعدة الشركات على العمل بذكاء والنمو. اسألني عن أي منتج أو الأسعار أو التنزيلات أو الدعم.",
    contact: "يمكنك مراسلتنا على **{email}** أو الاتصال بالرقم **{phone}** ({location}). كما يمكنك استخدام نموذج التواصل وسنرد عبر البريد الإلكتروني.",
    pricing: "تظهر الأسعار والخطط في صفحة كل منتج فور نشرها، ولا يوجد أسعار منشورة للمنتجات «القريبة». وخطط AI Agent موجودة على موقعه الخاص. وللحصول على عرض سعر لأي شيء آخر تواصل معنا.",
    download: "تظهر التنزيلات في صفحة المنتج. الملفات العامة تُنزَّل مباشرة، أما البرمجيات المشتراة أو المرخّصة فتتوفر في حسابك بعد الشراء. ويُذكر لكل ملف إصداره وبصمة SHA-256.",
    account: "الحساب اختياري: يمكنك التصفح والشراء دونه. وإذا أنشأت حساباً فيمكنك إدارة منتجاتك وتنزيلاتك ومشترياتك واشتراكاتك وتراخيصك في مكان واحد.",
    refund: "تظهر شروط الاسترداد على الخطة قبل الدفع وتُوضَّح في سياسة الاسترداد. ولطلب الاسترداد راسل {email} مع رقم طلبك.",
    subscription: "تتجدد الاشتراكات تلقائياً كل فترة فوترة حتى تلغيها، وبعد الإلغاء تحتفظ بالوصول حتى نهاية الفترة المدفوعة. راجع سياسة الاشتراك.",
    languages: "الموقع متاح بالإنجليزية والفرنسية والعربية (مع دعم كامل للكتابة من اليمين إلى اليسار). استخدم محدد اللغة في الشريط العلوي.",
    pricesIntro: "الأسعار المنشورة:", noPriceProduct: "لم يُنشر سعر لـ {name} بعد. تواصل معنا للحصول على عرض سعر.", priceWord: "السعر",
    products: "هذه عروضنا:",
    productAvail: "متاح الآن.", productSoon: "سيتوفر قريباً — وستُنشر التوفر والأسعار عند تأكيدها. ويمكنك طلب إبلاغك.",
    features: "أبرز المزايا",
    fallback: "لم أجد إجابة دقيقة. يمكنك سؤالي عن المنتجات أو الأسعار أو التنزيلات أو الحسابات أو الدعم — أو التواصل مع فريقنا.",
    lProducts: "تصفح المنتجات", lAgent: "افتح AI Agent", lContact: "تواصل معنا", lFaq: "اقرأ الأسئلة الشائعة", lAbout: "عن SmartManager", lLogin: "تسجيل الدخول", lRegister: "إنشاء حساب",
    lRefund: "سياسة الاسترداد", lSub: "سياسة الاشتراك", lProduct: "عرض التفاصيل", lVisit: "زيارة المنتج", lNotify: "أبلغني", lAiSolutions: "حلول الذكاء الاصطناعي", lPrivacy: "سياسة الخصوصية",
  },
};

// ───────────────────────── intent keywords (matched on normalised text)
const KW: Record<string, string[]> = {
  greeting: ["hello", "hi", "hey", "good morning", "good evening", "bonjour", "salut", "bonsoir", "مرحبا", "اهلا", "السلام عليكم", "صباح الخير", "مساء الخير"],
  thanks: ["thank", "thanks", "merci", "شكرا", "شكراً"],
  order: ["order now", "order", "buy", "purchase", "commander", "commande", "acheter", "achat", "شراء", "اشتري", "اطلب", "طلب"],
  book: ["book", "booking", "appointment", "reserve", "reservation", "demo", "reserver", "rendez-vous", "rendez vous", "rdv", "حجز", "احجز", "موعد", "عرض توضيحي"],
  info: ["information", "info", "about", "who are you", "what is smartmanager", "what do you do", "a propos", "qui etes", "qui sommes", "que faites", "معلومات", "عن الشركه", "من انتم", "ماذا تفعلون"],
  contact: ["contact", "support", "email", "phone", "call", "reach", "help", "assistance", "joindre", "telephone", "appeler", "aide", "اتصال", "تواصل", "دعم", "هاتف", "بريد", "مساعده", "ساعدني"],
  pricing: ["price", "prices", "pricing", "cost", "how much", "plan", "plans", "free", "quote", "prix", "tarif", "tarifs", "combien", "cout", "gratuit", "devis", "سعر", "اسعار", "تكلفه", "كم", "مجاني", "عرض سعر"],
  download: ["download", "=install", "=installation", "telecharg", "=installer", "تنزيل", "تحميل", "نزل"],
  account: ["account", "login", "log in", "sign in", "sign up", "register", "password", "compte", "connexion", "se connecter", "inscription", "mot de passe", "حساب", "تسجيل", "كلمه المرور", "دخول"],
  refund: ["refund", "money back", "rembours", "استرداد", "استرجاع"],
  subscription: ["subscription", "subscribe", "cancel", "renew", "abonnement", "resilier", "annuler", "renouvel", "اشتراك", "الغاء", "تجديد"],
  languages: ["language", "arabic", "french", "english", "langue", "arabe", "francais", "anglais", "لغه", "عربي", "فرنسي", "انجليزي"],
  products: ["products", "product", "solutions", "services", "catalog", "offer", "what do you sell", "produits", "produit", "solutions", "offre", "منتجات", "منتج", "حلول", "خدمات"],
};

const interp = (s: string, c: ContactInfo) => s.replace("{email}", c.supportEmail).replace("{phone}", c.phone).replace("{location}", c.location);

function productReply(p: ProductView, tx: Record<string, string>, locale: Locale): Reply {
  const lines = [`**${p.name}** — ${p.tagline}`, p.short];
  if (p.features.length) lines.push(`${tx.features}: ${p.features.slice(0, 4).join(" · ")}.`);
  const price = priceOf(p, locale); if (price && p.pricingModel !== "contact") lines.push(`${tx.priceWord}: **${price}**`);
  lines.push(p.status === "available" || p.status === "beta" ? tx.productAvail : tx.productSoon);
  const links: Link[] = [{ label: tx.lProduct, href: `/${locale}/products/${p.slug}` }];
  if ((p.status === "available" || p.status === "beta") && p.externalUrl) links.push({ label: tx.lVisit, href: p.externalUrl, external: true });
  else if (p.status === "coming_soon") links.push({ label: tx.lNotify, href: `/${locale}/contact?subject=${encodeURIComponent(`${tx.lNotify}: ${p.name}`)}` });
  return { answer: lines.join("\n\n"), links };
}

export function answer(q: string, locale: Locale, k: Knowledge, intent?: Intent): Reply {
  const tx = TXT[locale];
  const L = (s: string) => `/${locale}${s}`;
  const contactLink: Link = { label: tx.lContact, href: L("/contact") };
  const productsLink: Link = { label: tx.lProducts, href: L("/products") };
  const agent = k.products.find((p) => p.externalUrl && p.status === "available");
  const agentLink: Link[] = agent?.externalUrl ? [{ label: tx.lAgent, href: agent.externalUrl, external: true }] : [];
  const text = q.slice(0, 300);

  // 1) explicit quick-action intent
  if (intent === "order") return { answer: tx.order, links: [...agentLink, productsLink] };
  if (intent === "book") return { answer: tx.book, links: [contactLink, ...agentLink] };
  if (intent === "info") return { answer: tx.info, links: [productsLink, { label: tx.lAbout, href: L("/about") }, { label: tx.lFaq, href: L("/faq") }] };

  // 2) a specific product mentioned by name
  const qt = new Set(tokens(text));
  let best: { p: ProductView; s: number } | null = null;
  for (const p of k.products) {
    const pt = tokens(`${p.name} ${p.slug.replace(/-/g, " ")}`).filter((w) => w !== "smartmanager");
    const hit = pt.filter((w) => qt.has(w)).length;
    if (hit && (!best || hit > best.s)) best = { p, s: hit };
  }
  const generic = (has(text, KW.products) && !best);

  // 3) intents
  if (has(text, KW.thanks)) return { answer: tx.thanks, links: [] };
  if (best && !has(text, KW.pricing) && !has(text, KW.download)) return productReply(best.p, tx, locale);
  if (best && has(text, KW.pricing)) {
    const price = priceOf(best.p, locale); const own = { label: tx.lProduct, href: L(`/products/${best.p.slug}#pricing`) };
    return price && best.p.pricingModel !== "contact"
      ? { answer: `**${best.p.name}** — ${price}`, links: [own, contactLink] }
      : { answer: tx.noPriceProduct.replace("{name}", best.p.name), links: [contactLink, own] };
  }
  if (has(text, KW.pricing)) {
    const priced = k.products.map((p) => ({ p, s: priceOf(p, locale) })).filter((x) => x.s && x.p.pricingModel !== "contact");
    const list = priced.length ? `${tx.pricesIntro}\n\n${priced.map((x) => `- **${x.p.name}** — ${x.s}`).join("\n")}\n\n` : "";
    return { answer: `${list}${tx.pricing}`, links: [productsLink, ...agentLink, contactLink] };
  }
  if (has(text, KW.refund)) return { answer: interp(tx.refund, k.contact), links: [{ label: tx.lRefund, href: L("/refund-policy") }, contactLink] };
  if (has(text, KW.subscription)) return { answer: tx.subscription, links: [{ label: tx.lSub, href: L("/subscription-policy") }] };
  if (has(text, KW.download)) return { answer: tx.download, links: [productsLink] };
  if (has(text, KW.account)) return { answer: tx.account, links: [{ label: tx.lLogin, href: L("/login") }, { label: tx.lRegister, href: L("/register") }] };
  if (has(text, KW.languages)) return { answer: tx.languages, links: [] };
  if (has(text, KW.book)) return { answer: tx.book, links: [contactLink, ...agentLink] };
  if (has(text, KW.order)) return { answer: tx.order, links: [...agentLink, productsLink] };
  if (has(text, KW.contact)) return { answer: interp(tx.contact, k.contact), links: [contactLink, { label: tx.lFaq, href: L("/faq") }] };
  if (generic || has(text, KW.products)) {
    const list = k.products.map((p) => `- **${p.name}** — ${p.tagline}`).join("\n");
    return { answer: `${tx.products}\n\n${list}`, links: [productsLink, { label: tx.lAiSolutions, href: L("/ai-solutions") }] };
  }
  if (has(text, KW.info)) return { answer: tx.info, links: [productsLink, { label: tx.lAbout, href: L("/about") }] };
  if (has(text, KW.greeting) && qt.size <= 3) return { answer: tx.greeting, links: [] };

  // 4) retrieval over published FAQs and product FAQs (IDF-weighted token overlap)
  const docs = [
    ...k.faqs.map((f) => ({ q: f.q, a: f.a, href: L("/faq"), label: tx.lFaq })),
    ...k.products.flatMap((p) => p.faq.map((f) => ({ q: f.q, a: f.a, href: L(`/products/${p.slug}`), label: tx.lProduct }))),
  ];
  if (docs.length && qt.size) {
    const dt = docs.map((d) => new Set(tokens(d.q + " " + d.q + " " + d.a)));
    const df = new Map<string, number>(); dt.forEach((s) => s.forEach((w) => df.set(w, (df.get(w) ?? 0) + 1)));
    let top = { i: -1, s: 0 };
    dt.forEach((s, i) => { let sc = 0; for (const w of qt) if (s.has(w)) sc += Math.log(1 + docs.length / (df.get(w) ?? 1)); if (sc > top.s) top = { i, s: sc }; });
    const need = Math.min(2.2, 0.9 * Math.log(1 + docs.length) );
    if (top.i >= 0 && top.s >= need) { const d = docs[top.i]; return { answer: `**${d.q}**\n\n${d.a}`, links: [{ label: d.label, href: d.href }] }; }
  }
  return { answer: tx.fallback, links: [contactLink, { label: tx.lFaq, href: L("/faq") }, productsLink] };
}

export function greeting(locale: Locale) { return TXT[locale].greeting; }
