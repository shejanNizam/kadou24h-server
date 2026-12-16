import { z } from "zod";

const envSchema = z.object({
  PORT: z.string().default("7000"),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),

  JWT_ACCESS_SECRET: z.string().min(8, "JWT_ACCESS_SECRET must be at least 8 characters"),
  JWT_ACCESS_EXPIRES: z.string().default("1d"),
  JWT_REFRESH_SECRET: z.string().min(8, "JWT_REFRESH_SECRET must be at least 8 characters"),
  JWT_REFRESH_EXPIRES: z.string().default("30d"),
  JWT_RESET_SECRET: z.string().min(8, "JWT_RESET_SECRET must be at least 8 characters"),

  BCRYPT_SALT_ROUND: z.string().default("10"),

  SUPER_ADMIN_EMAIL: z.string().email("SUPER_ADMIN_EMAIL must be a valid email"),
  SUPER_ADMIN_PASSWORD: z.string().min(8, "SUPER_ADMIN_PASSWORD must be at least 8 characters"),
  ADMIN_EMAIL: z.string().email("ADMIN_EMAIL must be a valid email"),
  ADMIN_PASSWORD: z.string().min(8, "ADMIN_PASSWORD must be at least 8 characters"),

  // Comma-separated OAuth client IDs accepted as the `aud` of Google ID tokens
  // (Android, iOS and web client IDs from Google Cloud Console)
  GOOGLE_CLIENT_IDS: z.string().optional(),
  // Apple Services ID / iOS bundle ID(s), comma-separated
  APPLE_CLIENT_IDS: z.string().optional(),

  // "log" prints SMS to the server log (development only) until a real provider is plugged in
  SMS_PROVIDER: z.enum(["log"]).default("log"),
  SMS_SENDER_ID: z.string().default("Kadou24h"),

  FRONTEND_URL: z.string().default("*"),

  // How many proxies (nginx, Cloudflare…) sit in front of the server. The real client IP
  // (rate limits) is read that many hops back in X-Forwarded-For. 0 = directly exposed.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(1),

  // Shared secret the payment gateway sends in the x-webhook-secret header.
  // No default: without it the webhook is disabled (and production refuses to start).
  PAYMENT_WEBHOOK_SECRET: z.string().min(32, "PAYMENT_WEBHOOK_SECRET must be at least 32 characters").optional(),
  // demo: no gateway is connected yet — the app finishes its own payments ("Demo payment").
  // Set to live once Orange Money / MTN / card are connected.
  PAYMENT_MODE: z.enum(["demo", "live"]).default("demo"),
  // live: the aggregator in use (a gateway registered in modules/payment/gateway/index.ts)
  PAYMENT_PROVIDER: z.string().optional(),

  // Firebase service-account JSON, base64-encoded. Empty = push notifications off.
  FIREBASE_SERVICE_ACCOUNT_BASE64: z.string().optional(),

  CLOUDINARY_CLOUD_NAME: z.string().optional(),
  CLOUDINARY_API_KEY: z.string().optional(),
  CLOUDINARY_API_SECRET: z.string().optional(),

  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().optional(),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  SMTP_FROM: z.string().optional(),

  // Help assistant (in-app AI). Empty key = the assistant is off and the app hides it.
  OPENAI_API_KEY: z.string().optional(),
  // A small, cheap chat model is enough for support answers
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  // Only for tests (a local fake of the API); production talks to OpenAI directly
  OPENAI_BASE_URL: z.string().url().optional(),

  REDIS_HOST: z.string().optional(),
  REDIS_PORT: z.string().optional(),
  REDIS_USERNAME: z.string().optional(),
  REDIS_PASSWORD: z.string().optional(),
  // Put in front of every Redis key and the Socket.io channel, so several projects (and
  // dev/prod) can share one Redis database without touching each other's keys.
  // Empty = kadou24h:<NODE_ENV>
  REDIS_KEY_PREFIX: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const errors = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
  // eslint-disable-next-line no-console
  console.error(`\n❌ Invalid environment variables:\n${errors}\n`);
  process.exit(1);
}

const env = parsed.data;

// Production: say loudly what is weak (the server still starts)
if (env.NODE_ENV === "production") {
  const weak: string[] = (["JWT_ACCESS_SECRET", "JWT_REFRESH_SECRET", "JWT_RESET_SECRET"] as const).filter((k) => env[k].length < 32);
  if (new Set([env.JWT_ACCESS_SECRET, env.JWT_REFRESH_SECRET, env.JWT_RESET_SECRET]).size < 3) weak.push("the three JWT secrets must differ");
  // eslint-disable-next-line no-console
  if (weak.length) console.warn(`\n⚠️  Weak secrets: ${weak.join(", ")} — use 32+ random characters each\n`);
  // eslint-disable-next-line no-console
  if (env.FRONTEND_URL === "*") console.warn("\n⚠️  FRONTEND_URL=* lets any website call the API from a browser — set the dashboard URL(s)\n");
}

if (env.NODE_ENV === "production" && !env.PAYMENT_WEBHOOK_SECRET) {
  // eslint-disable-next-line no-console
  console.error("\n❌ PAYMENT_WEBHOOK_SECRET is required in production\n");
  process.exit(1);
}

function splitList(value?: string): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);
}

export const configs = {
  port: env.PORT,
  database_url: env.DATABASE_URL,
  node_env: env.NODE_ENV,

  jwt_access_secret: env.JWT_ACCESS_SECRET,
  jwt_access_expires: env.JWT_ACCESS_EXPIRES,
  jwt_refresh_secret: env.JWT_REFRESH_SECRET,
  jwt_refresh_expires: env.JWT_REFRESH_EXPIRES,
  jwt_reset_secret: env.JWT_RESET_SECRET,

  bcrypt_salt_round: env.BCRYPT_SALT_ROUND,

  super_admin_email: env.SUPER_ADMIN_EMAIL,
  super_admin_password: env.SUPER_ADMIN_PASSWORD,

  admin_email: env.ADMIN_EMAIL,
  admin_password: env.ADMIN_PASSWORD,

  OAUTH: {
    google_client_ids: splitList(env.GOOGLE_CLIENT_IDS),
    apple_client_ids: splitList(env.APPLE_CLIENT_IDS),
  },

  SMS: {
    provider: env.SMS_PROVIDER,
    sender_id: env.SMS_SENDER_ID,
  },

  frontend_url: env.FRONTEND_URL === "*" ? "*" : splitList(env.FRONTEND_URL),
  payment_webhook_secret: env.PAYMENT_WEBHOOK_SECRET,
  payment_mode: env.PAYMENT_MODE,
  trust_proxy: env.TRUST_PROXY,
  payment_provider: env.PAYMENT_PROVIDER,
  firebase_service_account_base64: env.FIREBASE_SERVICE_ACCOUNT_BASE64,

  CLOUDINARY: {
    cloudinary_cloud_name: env.CLOUDINARY_CLOUD_NAME,
    cloudinary_api_key: env.CLOUDINARY_API_KEY,
    cloudinary_api_secret: env.CLOUDINARY_API_SECRET,
  },

  EMAIL_SENDER: {
    smtp_host: env.SMTP_HOST,
    smtp_port: env.SMTP_PORT,
    smtp_user: env.SMTP_USER,
    smtp_pass: env.SMTP_PASS,
    smtp_from: env.SMTP_FROM,
  },

  OPENAI: {
    api_key: env.OPENAI_API_KEY?.trim() || undefined,
    model: env.OPENAI_MODEL,
    base_url: env.OPENAI_BASE_URL,
  },

  REDIS: {
    redis_host: env.REDIS_HOST,
    redis_port: env.REDIS_PORT,
    redis_username: env.REDIS_USERNAME,
    redis_password: env.REDIS_PASSWORD,
    key_prefix: (env.REDIS_KEY_PREFIX?.trim() || `kadou24h:${env.NODE_ENV}`).replace(/:+$/, ""),
  },
};
