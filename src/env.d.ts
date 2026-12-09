interface ImportMetaEnv {
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_CONTACT_EMAIL?: string;
  readonly PUBLIC_CONTACT_WHATSAPP?: string;
  readonly PUBLIC_ASSISTANT_URL?: string;
  readonly PUBLIC_SUPABASE_URL?: string;
  readonly PUBLIC_SUPABASE_ANON_KEY?: string;
  readonly PUBLIC_MESURE_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
