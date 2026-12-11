import type { Locale } from "./i18n/config";
import { env } from "./env";
import { sendMail } from "./mailer";

const T = {
  verify: {
    en: ["Verify your SmartManager email", "Hello {name},\n\nPlease verify your email address by opening this link (valid for 24 hours):\n{url}\n\nIf you did not create an account, you can ignore this message."],
    fr: ["Vérifiez votre e-mail SmartManager", "Bonjour {name},\n\nVeuillez vérifier votre adresse e-mail en ouvrant ce lien (valable 24 heures) :\n{url}\n\nSi vous n’avez pas créé de compte, ignorez ce message."],
    ar: ["تحقق من بريدك الإلكتروني في SmartManager", "مرحباً {name}،\n\nيرجى التحقق من بريدك الإلكتروني عبر فتح هذا الرابط (صالح لمدة 24 ساعة):\n{url}\n\nإذا لم تنشئ حساباً فتجاهل هذه الرسالة."],
  },
  reset: {
    en: ["Reset your SmartManager password", "Hello {name},\n\nUse this link to choose a new password (valid for 1 hour):\n{url}\n\nIf you did not request this, you can ignore this message."],
    fr: ["Réinitialisez votre mot de passe SmartManager", "Bonjour {name},\n\nUtilisez ce lien pour choisir un nouveau mot de passe (valable 1 heure) :\n{url}\n\nSi vous n’êtes pas à l’origine de cette demande, ignorez ce message."],
    ar: ["إعادة تعيين كلمة مرور SmartManager", "مرحباً {name}،\n\nاستخدم هذا الرابط لاختيار كلمة مرور جديدة (صالح لمدة ساعة):\n{url}\n\nإذا لم تطلب ذلك فتجاهل هذه الرسالة."],
  },
  exists: {
    en: ["You already have a SmartManager account", "Hello,\n\nSomeone tried to create an account with this email, but one already exists. You can sign in or reset your password here:\n{url}"],
    fr: ["Vous avez déjà un compte SmartManager", "Bonjour,\n\nQuelqu’un a tenté de créer un compte avec cet e-mail, mais il en existe déjà un. Connectez-vous ou réinitialisez votre mot de passe ici :\n{url}"],
    ar: ["لديك حساب في SmartManager بالفعل", "مرحباً،\n\nحاول أحدهم إنشاء حساب بهذا البريد لكن الحساب موجود بالفعل. يمكنك تسجيل الدخول أو إعادة تعيين كلمة المرور من هنا:\n{url}"],
  },
  deletion: {
    en: ["Account deletion request received", "Hello {name},\n\nWe received your request to delete your SmartManager account. Our team will process it and confirm by email."],
    fr: ["Demande de suppression de compte reçue", "Bonjour {name},\n\nNous avons reçu votre demande de suppression de compte SmartManager. Notre équipe la traitera et vous confirmera par e-mail."],
    ar: ["تم استلام طلب حذف الحساب", "مرحباً {name}،\n\nاستلمنا طلب حذف حسابك في SmartManager. سيعالجه فريقنا ويؤكد عبر البريد الإلكتروني."],
  },
} as const;

export async function sendTemplate(kind: keyof typeof T, to: string, locale: Locale, vars: { name?: string; path?: string }) {
  const [subject, body] = T[kind][locale];
  const url = vars.path ? `${env.siteUrl}${vars.path}` : "";
  return sendMail(to, subject, body.replace("{name}", vars.name || "").replace("{url}", url));
}
