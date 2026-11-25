import { SUPABASE_URL, SUPABASE_KEY } from "astro:env/server";

export interface ConfigStatus {
  name: string;
  configured: boolean;
  message: string;
  docsUrl?: string;
  docsLabel?: string;
}

export const configStatuses: ConfigStatus[] = [
  {
    name: "Supabase",
    configured: Boolean(SUPABASE_URL && SUPABASE_KEY),
    message:
      "Supabase nie jest skonfigurowany — funkcje uwierzytelniania są wyłączone. Ustaw SUPABASE_URL i SUPABASE_KEY (README, sekcja Supabase Configuration).",
  },
];

export const missingConfigs = configStatuses.filter((s) => !s.configured);
