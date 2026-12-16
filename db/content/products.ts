// Seed catalog. Only facts from the approved design and the products' public pages are used.
// Prices are intentionally NOT seeded: commercial terms are managed in /admin → Pricing.
export type SeedProduct = any;

const faqCommon = (en: [string, string][], fr: [string, string][], ar: [string, string][]) => ({
  en: en.map(([q, a]) => ({ q, a })), fr: fr.map(([q, a]) => ({ q, a })), ar: ar.map(([q, a]) => ({ q, a })),
});

export const categories = [
  { slug: "ai-solutions", sort: 1, translations: {
    en: { name: "AI Solutions", description: "Intelligent assistants and automation." },
    fr: { name: "Solutions IA", description: "Assistants intelligents et automatisation." },
    ar: { name: "حلول الذكاء الاصطناعي", description: "مساعدون أذكياء وأتمتة." } } },
  { slug: "saas-platforms", sort: 2, translations: {
    en: { name: "SaaS Platforms", description: "Cloud-based platforms for business operations." },
    fr: { name: "Plateformes SaaS", description: "Plateformes cloud pour les opérations de l’entreprise." },
    ar: { name: "منصات SaaS", description: "منصات سحابية لعمليات الأعمال." } } },
  { slug: "applications", sort: 3, translations: {
    en: { name: "Applications", description: "Practical software for specific business challenges." },
    fr: { name: "Applications", description: "Logiciels pratiques pour des besoins métier précis." },
    ar: { name: "التطبيقات", description: "برمجيات عملية لتحديات أعمال محددة." } } },
];

export const products: SeedProduct[] = [
  {
    slug: "smartmanager-ai-agent", category: "ai-solutions", product_type: "ai", status: "available", pricing_model: "subscription",
    cta_mode: "visit", external_url: "https://ai-agent.smartmanager.me/", icon_key: "bot", accent: "#6D5BF6", featured: true, sort: 1,
    translations: {
      en: {
        name: "SmartManager AI Agent", tagline: "Your AI business assistant for ordering, booking and more",
        short: "An intelligent business assistant that communicates with your customers, manages orders and bookings, and helps you automate everyday operations.",
        description: "SmartManager AI Agent answers questions, shows your products or services, and takes orders, bookings and payments — around the clock. It is built for restaurants, shops, salons, gyms, clinics and other customer-facing businesses.\n\nThe AI Agent is an independent product with its own platform and subscriber console, available at ai-agent.smartmanager.me.",
        features: ["AI chat & voice ordering", "QR table ordering", "Cart & secure payment", "Smart recommendations", "Bookings & reservations", "Business analytics"],
        benefits: ["Answer customers instantly, 24/7", "Capture more orders and bookings", "Reduce repetitive work for your team", "See what your customers ask for"],
        how: [{ title: "Set up your business", text: "Add your products, services and business information." }, { title: "Share your assistant", text: "Customers chat or speak with the assistant on your channels." }, { title: "Manage and improve", text: "Review orders, bookings and analytics in the subscriber console." }],
        targets: ["Restaurants and cafés", "Shops and retailers", "Salons and spas", "Gyms and clinics"],
        tech: ["Cloud-based; runs on its own platform at ai-agent.smartmanager.me", "Text and voice conversations", "Separate subscriber console — no SmartManager website account required"],
        faq: [{ q: "Do I need a SmartManager website account?", a: "No. The AI Agent has its own platform and subscriber console. Creating an account on this website is optional." }, { q: "Where do I sign up or try it?", a: "Use the “Visit product” button to open the AI Agent platform. Its own site shows current plans and any trial offer." }],
        seoTitle: "SmartManager AI Agent — AI business assistant for ordering and bookings",
        seoDescription: "AI-powered ordering, booking, customer support and business assistance for restaurants, shops, salons, gyms, clinics and more.",
      },
      fr: {
        name: "SmartManager AI Agent", tagline: "Votre assistant IA pour les commandes, réservations et plus encore",
        short: "Un assistant d’entreprise intelligent qui dialogue avec vos clients, gère commandes et réservations et automatise vos opérations quotidiennes.",
        description: "SmartManager AI Agent répond aux questions, présente vos produits ou services et prend commandes, réservations et paiements — 24 h/24. Il est conçu pour les restaurants, commerces, salons, salles de sport, cliniques et autres entreprises en contact avec leurs clients.\n\nL’AI Agent est un produit indépendant, avec sa propre plateforme et sa console d’abonné, disponible sur ai-agent.smartmanager.me.",
        features: ["Commande par chat et par voix", "Commande par QR code à table", "Panier et paiement sécurisé", "Recommandations intelligentes", "Réservations et rendez-vous", "Analyses de l’activité"],
        benefits: ["Répondre instantanément aux clients, 24 h/24", "Capter plus de commandes et de réservations", "Réduire les tâches répétitives de votre équipe", "Comprendre ce que demandent vos clients"],
        how: [{ title: "Configurez votre activité", text: "Ajoutez vos produits, services et informations." }, { title: "Partagez votre assistant", text: "Vos clients écrivent ou parlent à l’assistant sur vos canaux." }, { title: "Gérez et améliorez", text: "Suivez commandes, réservations et analyses dans la console d’abonné." }],
        targets: ["Restaurants et cafés", "Commerces et boutiques", "Salons et spas", "Salles de sport et cliniques"],
        tech: ["Cloud ; fonctionne sur sa propre plateforme ai-agent.smartmanager.me", "Conversations par texte et par voix", "Console d’abonné distincte — aucun compte sur ce site n’est requis"],
        faq: [{ q: "Ai-je besoin d’un compte SmartManager sur ce site ?", a: "Non. L’AI Agent dispose de sa propre plateforme et console d’abonné. La création d’un compte sur ce site est facultative." }, { q: "Où m’inscrire ou l’essayer ?", a: "Utilisez le bouton « Visiter le produit » pour ouvrir la plateforme AI Agent. Son site présente les offres actuelles et toute offre d’essai." }],
        seoTitle: "SmartManager AI Agent — assistant IA pour commandes et réservations",
        seoDescription: "Commandes, réservations, support client et assistance d’entreprise par IA pour restaurants, commerces, salons, salles de sport, cliniques et plus.",
      },
      ar: {
        name: "SmartManager AI Agent", tagline: "مساعد أعمالك الذكي للطلبات والحجوزات وأكثر",
        short: "مساعد أعمال ذكي يتواصل مع عملائك، ويدير الطلبات والحجوزات، ويساعدك على أتمتة عملياتك اليومية.",
        description: "يجيب SmartManager AI Agent عن الأسئلة، ويعرض منتجاتك أو خدماتك، ويستقبل الطلبات والحجوزات والمدفوعات — على مدار الساعة. وهو مصمم للمطاعم والمتاجر وصالونات التجميل والنوادي الرياضية والعيادات وغيرها من الأعمال المتعاملة مع الجمهور.\n\nالـ AI Agent منتج مستقل بمنصته ولوحة المشترك الخاصة به، ومتاح على ai-agent.smartmanager.me.",
        features: ["طلبات بالمحادثة والصوت", "الطلب عبر رمز QR على الطاولة", "سلة مشتريات ودفع آمن", "توصيات ذكية", "الحجوزات والمواعيد", "تحليلات الأعمال"],
        benefits: ["الرد على العملاء فوراً على مدار الساعة", "زيادة الطلبات والحجوزات", "تقليل المهام المتكررة على فريقك", "معرفة ما يطلبه عملاؤك"],
        how: [{ title: "أعدّ نشاطك", text: "أضف منتجاتك وخدماتك ومعلومات عملك." }, { title: "شارك مساعدك", text: "يتحدث العملاء أو يكتبون إلى المساعد عبر قنواتك." }, { title: "أدر وحسّن", text: "راجع الطلبات والحجوزات والتحليلات في لوحة المشترك." }],
        targets: ["المطاعم والمقاهي", "المتاجر ومحلات البيع", "الصالونات ومراكز السبا", "النوادي الرياضية والعيادات"],
        tech: ["سحابي؛ يعمل على منصته الخاصة ai-agent.smartmanager.me", "محادثات نصية وصوتية", "لوحة مشترك منفصلة — لا حاجة إلى حساب في هذا الموقع"],
        faq: [{ q: "هل أحتاج إلى حساب SmartManager في هذا الموقع؟", a: "لا. لدى AI Agent منصته ولوحة المشترك الخاصة به. إنشاء حساب في هذا الموقع اختياري." }, { q: "أين أشترك أو أجرّبه؟", a: "استخدم زر «زيارة المنتج» لفتح منصة AI Agent. يعرض موقعه الخطط الحالية وأي عرض تجريبي." }],
        seoTitle: "SmartManager AI Agent — مساعد أعمال ذكي للطلبات والحجوزات",
        seoDescription: "طلبات وحجوزات ودعم عملاء ومساعدة أعمال بالذكاء الاصطناعي للمطاعم والمتاجر والصالونات والنوادي والعيادات وغيرها.",
      },
    },
  },
  {
    slug: "smartmanager-ai-ordering-assistant", category: "ai-solutions", product_type: "ai", status: "coming_soon", pricing_model: "contact",
    cta_mode: "contact", external_url: null, icon_key: "chat", accent: "#20C4D8", featured: false, sort: 2,
    translations: {
      en: { name: "SmartManager AI Ordering Assistant", tagline: "Conversational ordering for your customers", short: "An AI assistant focused on taking and organising customer orders through conversation.",
        description: "SmartManager AI Ordering Assistant is planned as a focused AI product for conversational ordering. Details, availability and pricing will be published here when confirmed.",
        features: ["Conversational ordering", "Order organisation"], benefits: [], how: [], targets: ["Businesses that take customer orders"], tech: [], faq: [], seoTitle: "SmartManager AI Ordering Assistant", seoDescription: "Conversational AI ordering for businesses — coming soon." },
      fr: { name: "SmartManager AI Ordering Assistant", tagline: "La commande conversationnelle pour vos clients", short: "Un assistant IA dédié à la prise et à l’organisation des commandes par conversation.",
        description: "SmartManager AI Ordering Assistant est prévu comme un produit d’IA dédié à la commande conversationnelle. Les détails, la disponibilité et les tarifs seront publiés ici une fois confirmés.",
        features: ["Commande conversationnelle", "Organisation des commandes"], benefits: [], how: [], targets: ["Entreprises qui prennent des commandes clients"], tech: [], faq: [], seoTitle: "SmartManager AI Ordering Assistant", seoDescription: "Commande conversationnelle par IA pour les entreprises — bientôt disponible." },
      ar: { name: "SmartManager AI Ordering Assistant", tagline: "طلبات حوارية لعملائك", short: "مساعد ذكاء اصطناعي مخصص لاستقبال طلبات العملاء وتنظيمها عبر المحادثة.",
        description: "يُخطَّط لأن يكون SmartManager AI Ordering Assistant منتجاً مخصصاً للطلبات الحوارية بالذكاء الاصطناعي. ستُنشر التفاصيل والتوفر والأسعار هنا عند تأكيدها.",
        features: ["الطلب عبر المحادثة", "تنظيم الطلبات"], benefits: [], how: [], targets: ["الأعمال التي تستقبل طلبات العملاء"], tech: [], faq: [], seoTitle: "SmartManager AI Ordering Assistant", seoDescription: "طلبات حوارية بالذكاء الاصطناعي للأعمال — قريباً." },
    },
  },
  {
    slug: "smartmanager-clinic", category: "saas-platforms", product_type: "saas", status: "available", pricing_model: "subscription",
    cta_mode: "contact", external_url: null, icon_key: "clinic", accent: "#3478F6", featured: false, sort: 3,
    translations: {
      en: { name: "SmartManager Clinic", tagline: "Complete clinic management", short: "Complete clinic management with appointments, EMR, billing and reports.",
        description: "SmartManager Clinic is a cloud-based platform for managing a clinic: appointments, electronic medical records (EMR), billing and reports in one place. It is available now — contact us to get started.",
        features: ["Appointments", "Electronic medical records (EMR)", "Billing", "Reports"], benefits: ["One platform for daily clinic operations"], how: [], targets: ["Clinics and medical practices"], tech: ["Cloud-based SaaS platform"], faq: [], seoTitle: "SmartManager Clinic — clinic management platform", seoDescription: "Clinic management with appointments, EMR, billing and reports." },
      fr: { name: "SmartManager Clinic", tagline: "La gestion complète de votre clinique", short: "Gestion complète de clinique : rendez-vous, dossier médical, facturation et rapports.",
        description: "SmartManager Clinic est une plateforme cloud pour gérer une clinique : rendez-vous, dossiers médicaux électroniques (DME), facturation et rapports au même endroit. Elle est disponible dès maintenant — contactez-nous pour commencer.",
        features: ["Rendez-vous", "Dossiers médicaux électroniques (DME)", "Facturation", "Rapports"], benefits: ["Une seule plateforme pour l’activité quotidienne de la clinique"], how: [], targets: ["Cliniques et cabinets médicaux"], tech: ["Plateforme SaaS cloud"], faq: [], seoTitle: "SmartManager Clinic — plateforme de gestion de clinique", seoDescription: "Gestion de clinique : rendez-vous, dossier médical, facturation et rapports." },
      ar: { name: "SmartManager Clinic", tagline: "إدارة متكاملة للعيادات", short: "إدارة متكاملة للعيادة تشمل المواعيد والسجلات الطبية والفوترة والتقارير.",
        description: "SmartManager Clinic منصة سحابية لإدارة العيادة: المواعيد والسجلات الطبية الإلكترونية والفوترة والتقارير في مكان واحد. وهي متاحة الآن — تواصل معنا للبدء.",
        features: ["المواعيد", "السجلات الطبية الإلكترونية", "الفوترة", "التقارير"], benefits: ["منصة واحدة للعمليات اليومية للعيادة"], how: [], targets: ["العيادات والمراكز الطبية"], tech: ["منصة SaaS سحابية"], faq: [], seoTitle: "SmartManager Clinic — منصة إدارة العيادات", seoDescription: "إدارة العيادات: المواعيد والسجلات الطبية والفوترة والتقارير." },
    },
  },
  {
    slug: "smartmanager-loyalty", category: "saas-platforms", product_type: "saas", status: "available", pricing_model: "subscription",
    cta_mode: "learn", external_url: null, icon_key: "star", accent: "#F59E0B", featured: false, sort: 4,
    translations: {
      en: { name: "SmartManager Loyalty", tagline: "Customer retention and rewards", short: "Increase customer retention with rewards, VIP programs and smart offers.",
        description: "SmartManager Loyalty is a customer retention and revenue-recovery platform: rewards, VIP programs and smart offers that bring customers back. It is available now — download it from this page and try it free for 7 days.",
        features: ["Rewards", "VIP programs", "Smart offers", "Customer retention"], benefits: ["Encourage repeat visits and purchases"], how: [], targets: ["Retail, food and service businesses"], tech: ["Cloud-based SaaS platform"], faq: [], seoTitle: "SmartManager Loyalty — retention and rewards platform", seoDescription: "Customer retention platform with rewards, VIP programs and smart offers." },
      fr: { name: "SmartManager Loyalty", tagline: "Fidélisation et récompenses", short: "Améliorez la fidélisation avec des récompenses, des programmes VIP et des offres intelligentes.",
        description: "SmartManager Loyalty est une plateforme de fidélisation et de reconquête de revenus : récompenses, programmes VIP et offres intelligentes qui font revenir les clients. Il est disponible dès maintenant — téléchargez-le depuis cette page et essayez-le gratuitement pendant 7 jours.",
        features: ["Récompenses", "Programmes VIP", "Offres intelligentes", "Fidélisation client"], benefits: ["Encourager les visites et achats récurrents"], how: [], targets: ["Commerces, restauration et services"], tech: ["Plateforme SaaS cloud"], faq: [], seoTitle: "SmartManager Loyalty — plateforme de fidélisation", seoDescription: "Plateforme de fidélisation avec récompenses, programmes VIP et offres intelligentes." },
      ar: { name: "SmartManager Loyalty", tagline: "ولاء العملاء والمكافآت", short: "زد ولاء العملاء عبر المكافآت وبرامج كبار العملاء والعروض الذكية.",
        description: "SmartManager Loyalty منصة لولاء العملاء واستعادة الإيرادات: مكافآت وبرامج VIP وعروض ذكية تعيد العملاء إليك. وهو متاح الآن — نزّله من هذه الصفحة وجرّبه مجانًا لمدة 7 أيام.",
        features: ["المكافآت", "برامج VIP", "العروض الذكية", "الاحتفاظ بالعملاء"], benefits: ["تشجيع الزيارات والمشتريات المتكررة"], how: [], targets: ["المتاجر والمطاعم وقطاع الخدمات"], tech: ["منصة SaaS سحابية"], faq: [], seoTitle: "SmartManager Loyalty — منصة الولاء والمكافآت", seoDescription: "منصة ولاء العملاء مع المكافآت وبرامج VIP والعروض الذكية." },
    },
  },
  {
    slug: "smartmanager-installments", category: "applications", product_type: "web-app", status: "available", pricing_model: "contact",
    cta_mode: "contact", external_url: null, icon_key: "coins", accent: "#D97706", featured: false, sort: 5,
    translations: {
      en: { name: "SmartManager Installments", tagline: "Installment sales made simple", short: "Manage installment sales, customers, payments and follow-ups easily.",
        description: "SmartManager Installments is a business application for managing installment sales — customers, payments and follow-ups. It is available now — download it from this page and try it free for 7 days.",
        features: ["Installment sales", "Customers", "Payments", "Follow-ups"], benefits: [], how: [], targets: ["Businesses that sell on installments"], tech: [], faq: [], seoTitle: "SmartManager Installments — installment sales application", seoDescription: "Manage installment sales, customers, payments and follow-ups." },
      fr: { name: "SmartManager Installments", tagline: "La vente à tempérament simplifiée", short: "Gérez facilement les ventes à tempérament, les clients, les paiements et les relances.",
        description: "SmartManager Installments est une application métier pour gérer les ventes à tempérament — clients, paiements et suivis. Elle est disponible dès maintenant — téléchargez-la depuis cette page et essayez-la gratuitement pendant 7 jours.",
        features: ["Ventes à tempérament", "Clients", "Paiements", "Relances"], benefits: [], how: [], targets: ["Entreprises vendant à tempérament"], tech: [], faq: [], seoTitle: "SmartManager Installments — application de ventes à tempérament", seoDescription: "Gérez les ventes à tempérament, clients, paiements et relances." },
      ar: { name: "SmartManager Installments", tagline: "مبيعات التقسيط بكل سهولة", short: "أدر مبيعات التقسيط والعملاء والمدفوعات والمتابعات بسهولة.",
        description: "SmartManager Installments تطبيق أعمال لإدارة مبيعات التقسيط — العملاء والمدفوعات والمتابعات. وهو متاح الآن — نزّله من هذه الصفحة وجرّبه مجانًا لمدة 7 أيام.",
        features: ["مبيعات التقسيط", "العملاء", "المدفوعات", "المتابعات"], benefits: [], how: [], targets: ["الأعمال التي تبيع بالتقسيط"], tech: [], faq: [], seoTitle: "SmartManager Installments — تطبيق مبيعات التقسيط", seoDescription: "أدر مبيعات التقسيط والعملاء والمدفوعات والمتابعات." },
    },
  },
];
void faqCommon;
