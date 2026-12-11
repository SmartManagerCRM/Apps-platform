// Completes the product pages (benefits / how it works / tech / FAQ) for the "coming soon" products and
// extends the AI Agent FAQ. Only statements supported by each product's existing description are made:
// no availability dates, prices, certifications or compliance claims are invented.
type QA = { q: string; a: string };
type Step = { title: string; text: string };
type Extra = { benefits?: string[]; how?: Step[]; tech?: string[]; faq?: QA[]; faqAppend?: QA[] };
type Lang = "en" | "fr" | "ar";

const SUPPORT: Record<Lang, QA> = {
  en: { q: "How can I be informed when it launches?", a: "Contact us at support@smartmanager.me and we will tell you when it becomes available. Plans and pricing are published on this page only once they are confirmed." },
  fr: { q: "Comment être informé de son lancement ?", a: "Écrivez-nous à support@smartmanager.me et nous vous préviendrons de sa disponibilité. Les offres et les prix ne sont publiés sur cette page qu’une fois confirmés." },
  ar: { q: "كيف أعرف عند إطلاقه؟", a: "راسلنا على support@smartmanager.me وسنخبرك عند توفره. ولا تُنشر الخطط والأسعار في هذه الصفحة إلا بعد تأكيدها." },
};

export const extras: Record<string, Record<Lang, Extra>> = {
  "smartmanager-ai-agent": {
    en: { faqAppend: [
      { q: "Is the AI Agent available now?", a: "Yes. The SmartManager AI Agent is available on its own platform at ai-agent.smartmanager.me. Use the “Visit” button on this page to open it." },
      { q: "What kinds of business is it for?", a: "It is built for customer-facing businesses such as restaurants and cafés, shops, salons, gyms and clinics." },
      { q: "Where do I find pricing and support?", a: "Plans and pricing for the AI Agent are shown on its own website. For questions, contact support@smartmanager.me." }] },
    fr: { faqAppend: [
      { q: "L’AI Agent est-il disponible dès maintenant ?", a: "Oui. SmartManager AI Agent est disponible sur sa propre plateforme à l’adresse ai-agent.smartmanager.me. Utilisez le bouton « Visiter » de cette page pour l’ouvrir." },
      { q: "Pour quels types d’entreprises est-il conçu ?", a: "Il est conçu pour les entreprises en contact avec la clientèle, comme les restaurants et cafés, les commerces, les salons, les salles de sport et les cliniques." },
      { q: "Où trouver les tarifs et l’assistance ?", a: "Les offres et tarifs de l’AI Agent sont affichés sur son propre site. Pour toute question, écrivez à support@smartmanager.me." }] },
    ar: { faqAppend: [
      { q: "هل AI Agent متاح الآن؟", a: "نعم. SmartManager AI Agent متاح على منصته الخاصة عبر ai-agent.smartmanager.me. استخدم زر «زيارة» في هذه الصفحة لفتحه." },
      { q: "لأي أنواع الأعمال هو مناسب؟", a: "صُمّم للأعمال التي تتعامل مع العملاء مباشرة مثل المطاعم والمقاهي والمتاجر وصالونات التجميل والنوادي الرياضية والعيادات." },
      { q: "أين أجد الأسعار والدعم؟", a: "تُعرض خطط AI Agent وأسعاره على موقعه الخاص. ولأي استفسار راسل support@smartmanager.me." }] },
  },

  "smartmanager-ai-ordering-assistant": {
    en: {
      benefits: ["Let customers order through natural conversation", "Keep incoming orders organised in one place", "Cut down manual order entry for your team"],
      how: [{ title: "Add your menu or catalog", text: "Tell the assistant what you sell." }, { title: "Customers order by chatting", text: "The assistant takes the order in conversation and confirms the details." }, { title: "Review and manage orders", text: "Orders arrive organised so your team can prepare them." }],
      tech: ["Planned AI product built around conversational ordering", "Details, integrations and availability will be confirmed before launch"],
      faq: [
        { q: "Is the AI Ordering Assistant available?", a: "Not yet. It is planned and marked “coming soon”. This page will be updated when details and availability are confirmed." },
        { q: "How is it different from the AI Agent?", a: "The SmartManager AI Agent is available today and covers ordering, bookings and more. The AI Ordering Assistant is planned as a focused product for conversational ordering." }, SUPPORT.en] },
    fr: {
      benefits: ["Laisser vos clients commander par simple conversation", "Garder les commandes entrantes organisées au même endroit", "Réduire la saisie manuelle des commandes pour votre équipe"],
      how: [{ title: "Ajoutez votre menu ou catalogue", text: "Indiquez à l’assistant ce que vous vendez." }, { title: "Les clients commandent en discutant", text: "L’assistant prend la commande en conversation et confirme les détails." }, { title: "Consultez et gérez les commandes", text: "Les commandes arrivent organisées pour que votre équipe les prépare." }],
      tech: ["Produit d’IA prévu, centré sur la commande conversationnelle", "Les détails, intégrations et la disponibilité seront confirmés avant le lancement"],
      faq: [
        { q: "L’AI Ordering Assistant est-il disponible ?", a: "Pas encore. Il est prévu et marqué « bientôt disponible ». Cette page sera mise à jour lorsque les détails et la disponibilité seront confirmés." },
        { q: "En quoi diffère-t-il de l’AI Agent ?", a: "SmartManager AI Agent est disponible dès aujourd’hui et couvre la commande, les réservations et plus encore. L’AI Ordering Assistant est prévu comme un produit ciblé sur la commande conversationnelle." }, SUPPORT.fr] },
    ar: {
      benefits: ["تمكين العملاء من الطلب عبر محادثة طبيعية", "إبقاء الطلبات الواردة منظمة في مكان واحد", "تقليل إدخال الطلبات يدوياً على فريقك"],
      how: [{ title: "أضف قائمتك أو كتالوجك", text: "عرّف المساعد بما تبيعه." }, { title: "يطلب العملاء بالمحادثة", text: "يأخذ المساعد الطلب في محادثة ويؤكد التفاصيل." }, { title: "راجع الطلبات وأدِرها", text: "تصل الطلبات منظمة ليجهزها فريقك." }],
      tech: ["منتج ذكاء اصطناعي مخطط له يركّز على الطلب عبر المحادثة", "ستُؤكَّد التفاصيل والتكاملات وموعد التوفر قبل الإطلاق"],
      faq: [
        { q: "هل AI Ordering Assistant متاح؟", a: "ليس بعد. إنه مخطط له ومعلَّم «قريباً». ستُحدَّث هذه الصفحة عند تأكيد التفاصيل والتوفر." },
        { q: "ما الفرق بينه وبين AI Agent؟", a: "SmartManager AI Agent متاح اليوم ويشمل الطلبات والحجوزات وغيرها. أما AI Ordering Assistant فمخطط له كمنتج مركّز على الطلب عبر المحادثة." }, SUPPORT.ar] },
  },

  "smartmanager-clinic": {
    en: {
      how: [{ title: "Set up your clinic", text: "Add your practice details, staff and services." }, { title: "Run daily operations", text: "Manage appointments and keep electronic medical records in one place." }, { title: "Bill and review", text: "Handle billing and follow your activity through reports." }],
      faq: [
        { q: "Is SmartManager Clinic available?", a: "Not yet. It is marked “coming soon”. Availability and subscription plans will be published here when confirmed." },
        { q: "What will it cover?", a: "Appointments, electronic medical records (EMR), billing and reports for clinics and medical practices." },
        { q: "How will patient data be protected?", a: "Medical records are sensitive. Details about hosting, security and data protection will be published before launch. You can already read how we handle personal data in our Privacy Policy." }, SUPPORT.en] },
    fr: {
      how: [{ title: "Configurez votre clinique", text: "Ajoutez les informations de votre cabinet, votre équipe et vos prestations." }, { title: "Gérez l’activité quotidienne", text: "Gérez les rendez-vous et tenez les dossiers médicaux électroniques au même endroit." }, { title: "Facturez et analysez", text: "Gérez la facturation et suivez votre activité grâce aux rapports." }],
      faq: [
        { q: "SmartManager Clinic est-il disponible ?", a: "Pas encore. Il est marqué « bientôt disponible ». La disponibilité et les offres d’abonnement seront publiées ici une fois confirmées." },
        { q: "Que couvrira-t-il ?", a: "Les rendez-vous, les dossiers médicaux électroniques (DME), la facturation et les rapports pour les cliniques et cabinets médicaux." },
        { q: "Comment les données des patients seront-elles protégées ?", a: "Les dossiers médicaux sont sensibles. Les informations sur l’hébergement, la sécurité et la protection des données seront publiées avant le lancement. Vous pouvez déjà consulter notre Politique de confidentialité." }, SUPPORT.fr] },
    ar: {
      how: [{ title: "جهّز عيادتك", text: "أضف بيانات عيادتك وفريقك وخدماتك." }, { title: "أدِر العمل اليومي", text: "نظّم المواعيد واحتفظ بالسجلات الطبية الإلكترونية في مكان واحد." }, { title: "الفوترة والمتابعة", text: "تعامل مع الفوترة وتابع نشاطك عبر التقارير." }],
      faq: [
        { q: "هل SmartManager Clinic متاح؟", a: "ليس بعد. إنه معلَّم «قريباً». ستُنشر هنا التوفر وخطط الاشتراك عند تأكيدها." },
        { q: "ماذا سيغطي؟", a: "المواعيد والسجلات الطبية الإلكترونية (EMR) والفوترة والتقارير للعيادات والممارسات الطبية." },
        { q: "كيف ستُحمى بيانات المرضى؟", a: "السجلات الطبية حساسة. ستُنشر تفاصيل الاستضافة والأمان وحماية البيانات قبل الإطلاق. ويمكنك الاطلاع حالياً على كيفية تعاملنا مع البيانات الشخصية في سياسة الخصوصية." }, SUPPORT.ar] },
  },

  "smartmanager-loyalty": {
    en: {
      how: [{ title: "Define your rewards", text: "Set up rewards, VIP tiers and offers for your customers." }, { title: "Customers earn and return", text: "Customers collect rewards and receive smart offers that bring them back." }, { title: "Track retention", text: "See how your customers respond and keep improving your offers." }],
      faq: [
        { q: "Is SmartManager Loyalty available?", a: "Not yet. It is marked “coming soon”. Availability and subscription plans will be published here when confirmed." },
        { q: "What will it cover?", a: "Rewards, VIP programs, smart offers and customer-retention tools for retail, food and service businesses." }, SUPPORT.en] },
    fr: {
      how: [{ title: "Définissez vos récompenses", text: "Configurez récompenses, niveaux VIP et offres pour vos clients." }, { title: "Les clients cumulent et reviennent", text: "Les clients cumulent des récompenses et reçoivent des offres intelligentes qui les font revenir." }, { title: "Suivez la fidélisation", text: "Observez la réaction de vos clients et améliorez continuellement vos offres." }],
      faq: [
        { q: "SmartManager Loyalty est-il disponible ?", a: "Pas encore. Il est marqué « bientôt disponible ». La disponibilité et les offres d’abonnement seront publiées ici une fois confirmées." },
        { q: "Que couvrira-t-il ?", a: "Les récompenses, programmes VIP, offres intelligentes et outils de fidélisation pour les commerces, la restauration et les services." }, SUPPORT.fr] },
    ar: {
      how: [{ title: "حدّد مكافآتك", text: "أعدّ المكافآت ومستويات VIP والعروض لعملائك." }, { title: "يجمع العملاء ويعودون", text: "يجمع العملاء المكافآت ويتلقون عروضاً ذكية تعيدهم إليك." }, { title: "تابع الاحتفاظ بالعملاء", text: "اطّلع على تفاعل عملائك وواصل تحسين عروضك." }],
      faq: [
        { q: "هل SmartManager Loyalty متاح؟", a: "ليس بعد. إنه معلَّم «قريباً». ستُنشر هنا التوفر وخطط الاشتراك عند تأكيدها." },
        { q: "ماذا سيغطي؟", a: "المكافآت وبرامج VIP والعروض الذكية وأدوات الاحتفاظ بالعملاء لأنشطة التجزئة والمطاعم والخدمات." }, SUPPORT.ar] },
  },

  "smartmanager-installments": {
    en: {
      benefits: ["Keep installment sales and customers in one place", "Track payments and what is still due", "Stay on top of follow-ups instead of relying on notes"],
      how: [{ title: "Record the sale", text: "Add the customer and the installment sale." }, { title: "Track payments", text: "Record each payment as it is received." }, { title: "Follow up", text: "See who is due and follow up on time." }],
      tech: ["Business application for managing installment sales", "Licensing and deployment details will be confirmed before launch"],
      faq: [
        { q: "Is SmartManager Installments available?", a: "Not yet. It is marked “coming soon”. Availability, licensing and pricing will be published here when confirmed." },
        { q: "What will it manage?", a: "Installment sales, customers, payments and follow-ups." }, SUPPORT.en] },
    fr: {
      benefits: ["Garder ventes à tempérament et clients au même endroit", "Suivre les paiements et ce qui reste dû", "Maîtriser les relances plutôt que de compter sur des notes"],
      how: [{ title: "Enregistrez la vente", text: "Ajoutez le client et la vente à tempérament." }, { title: "Suivez les paiements", text: "Enregistrez chaque paiement reçu." }, { title: "Relancez", text: "Voyez qui doit payer et relancez à temps." }],
      tech: ["Application métier de gestion des ventes à tempérament", "Les détails de licence et de déploiement seront confirmés avant le lancement"],
      faq: [
        { q: "SmartManager Installments est-il disponible ?", a: "Pas encore. Il est marqué « bientôt disponible ». La disponibilité, la licence et les prix seront publiés ici une fois confirmés." },
        { q: "Que permettra-t-il de gérer ?", a: "Les ventes à tempérament, les clients, les paiements et les relances." }, SUPPORT.fr] },
    ar: {
      benefits: ["إبقاء مبيعات التقسيط والعملاء في مكان واحد", "تتبع الدفعات وما لا يزال مستحقاً", "متابعة التحصيل بدلاً من الاعتماد على الملاحظات"],
      how: [{ title: "سجّل عملية البيع", text: "أضف العميل وعملية البيع بالتقسيط." }, { title: "تتبّع الدفعات", text: "سجّل كل دفعة عند استلامها." }, { title: "تابع التحصيل", text: "اعرف من حان موعد سداده وتابعه في وقته." }],
      tech: ["تطبيق أعمال لإدارة مبيعات التقسيط", "ستُؤكَّد تفاصيل الترخيص والنشر قبل الإطلاق"],
      faq: [
        { q: "هل SmartManager Installments متاح؟", a: "ليس بعد. إنه معلَّم «قريباً». ستُنشر هنا التوفر والترخيص والأسعار عند تأكيدها." },
        { q: "ماذا سيدير؟", a: "مبيعات التقسيط والعملاء والدفعات ومتابعات التحصيل." }, SUPPORT.ar] },
  },
};

/** Merge extras into the seed products without overwriting content that already exists. */
export function applyExtras(products: any[]) {
  for (const p of products) {
    const ex = extras[p.slug];
    if (!ex) continue;
    for (const lang of ["en", "fr", "ar"] as Lang[]) {
      const t = p.translations[lang], e = ex[lang];
      if (!e) continue;
      for (const k of ["benefits", "how", "tech", "faq"] as const) if (e[k]?.length && !t[k]?.length) t[k] = e[k];
      if (e.faqAppend?.length) t.faq = [...(t.faq ?? []), ...e.faqAppend.filter((x) => !(t.faq ?? []).some((y: QA) => y.q === x.q))];
    }
  }
  return products;
}
