import {
  buildCvSummaryPrompt,
  buildSystemPrompt,
  cvFacts,
  cvHasContent,
  gnf,
  parseAnswer,
  parseCvSummary,
  type AssistantSettings,
  type CvSummaryInput,
} from "../app/modules/ai_assistant/ai_assistant.prompt";
import { AssistantValidations } from "../app/modules/ai_assistant/ai_assistant.validation";
import { PayoutMethodType } from "../app/modules/settings/settings.interface";
import { AppMode } from "../app/modules/user/user.interface";

const settings: AssistantSettings = {
  platformName: "Kadou24h",
  platformFee: 1000,
  commission: { rate: 10, min: 1000 },
  escrowReleaseHours: 24,
  riderCashLimitDefault: 1000000,
  withdrawalFees: [{ method: PayoutMethodType.orange_money, type: "percent", value: 1.5 }],
  pricing: { jobPublishFee: 5000, cvUnlockFee: 5000, spontaneousApplicationFee: 2000 },
  orders: { acceptMinutes: 480, paymentMinutes: 15 },
  intercity: { firstMileFee: 10000, lastMileFee: 10000, maxAddressKm: 30, homeDeliveryKm: 10, pickupReminderDays: 3 },
  rides: {
    enabled: true,
    baseFare: 3000,
    perKm: 1500,
    minFare: 5000,
    maxRaisePercent: 30,
    searchRadiusKm: 5,
    subscriptionRequired: false,
    trialDays: 30,
  },
  chat: { retentionDays: 90 },
  whatsappSupportNumber: "+224 610 53 71 67",
  assistant: { knowledge: "Livraison gratuite le vendredi." },
};

describe("Help assistant", () => {
  describe("prompt", () => {
    it("writes money the way the app does", () => {
      expect(gnf(1000000)).toBe("1 000 000 GNF");
      expect(gnf(500)).toBe("500 GNF");
      expect(gnf(undefined)).toBe("0 GNF");
    });

    it("takes the fees from the live settings, not from the code", () => {
      const prompt = buildSystemPrompt(settings, { mode: AppMode.customer, locale: "fr" });
      expect(prompt).toContain("service fee of 1 000 GNF");
      expect(prompt).toContain("within 480 minutes");
      expect(prompt).toContain("within 10 km of the town centre");
      expect(prompt).toContain("reminded after 3 days");
      expect(prompt).toContain("commission of 10% per sale (minimum 1 000 GNF)");
      expect(prompt).toContain("orange_money: 1.5%");
      expect(prompt).toContain("WhatsApp +224 610 53 71 67");
      expect(prompt).toContain("Livraison gratuite le vendredi.");
    });

    it("tells the model the safety rules", () => {
      const prompt = buildSystemPrompt(settings, { mode: AppMode.customer, locale: "fr" });
      expect(prompt).toMatch(/Never give the phone number or email of a store, a rider or a customer/);
      expect(prompt).toMatch(/Never ask for or repeat a password, a code/);
      expect(prompt).toMatch(/Set needsHuman to true/);
    });

    it("lists the person's own orders, with each store's state", () => {
      const prompt = buildSystemPrompt(settings, {
        mode: AppMode.customer,
        locale: "en",
        orders: [
          {
            orderNumber: "KD-0042",
            placedAt: new Date("2026-11-27T10:00:00Z"),
            status: "active",
            paymentMethod: "cod",
            paymentStatus: "unpaid",
            total: 125000,
            stores: [{ storeName: "TechHub", status: "in_delivery" }],
          },
        ],
      });
      expect(prompt).toContain("KD-0042 (2026-11-27), active, cod, payment unpaid, total 125 000 GNF [TechHub: in_delivery]");
    });

    it("leaves out the team's notes when there are none", () => {
      const prompt = buildSystemPrompt({ ...settings, assistant: { knowledge: "  " } }, { mode: AppMode.rider, locale: "fr", rider: { approvalStatus: "approved", isOnline: true } });
      expect(prompt).not.toContain("More information from the Kadou24h team");
      expect(prompt).toContain("Their rider profile: moto, application approved, online.");
    });
  });

  describe("app map (client, 2026-11-29)", () => {
    const prompt = buildSystemPrompt(settings, { mode: AppMode.customer, locale: "fr" });

    it("tells where the CV is, with the app's menu names", () => {
      expect(prompt).toContain("Profil > Emploi > Mon CV");
      expect(prompt).toContain("Créer le PDF");
    });

    it("never sends people to another app for what Kadou24h does", () => {
      expect(prompt).toContain("Never send people to another app");
    });
  });

  describe("CV presentation", () => {
    const cv: CvSummaryInput = {
      profession: "Comptable",
      experienceYears: 4,
      experience: [{ title: "Aide-comptable", company: "Bolloré", from: "2021-03", current: true, description: "Factures et paie" }],
      education: [{ degree: "BTS Comptabilité", institution: "ISCAE", year: "2020" }],
      skills: ["Sage", "Excel"],
      languages: ["Français", "Soussou"],
      achievements: [],
    };

    it("lists the CV content for the model", () => {
      const facts = cvFacts(cv);
      expect(facts).toContain("- Profession wanted: Comptable");
      expect(facts).toContain("- Experience: Aide-comptable at Bolloré (2021-03 – now): Factures et paie");
      expect(facts).toContain("- Education: BTS Comptabilité, ISCAE (2020)");
      expect(facts).toContain("- Skills: Sage, Excel");
      expect(facts).not.toContain("Achievements");
    });

    it("needs a profession, an experience or skills", () => {
      expect(cvHasContent(cv)).toBe(true);
      expect(cvHasContent({ ...cv, profession: " ", experience: [], skills: [] })).toBe(false);
    });

    it("writes in the app language, first person, only true facts, no contacts", () => {
      expect(buildCvSummaryPrompt("fr")).toContain("Write in French");
      expect(buildCvSummaryPrompt("en")).toContain("Write in English");
      expect(buildCvSummaryPrompt("fr")).toMatch(/Never invent an employer/);
      expect(buildCvSummaryPrompt("fr")).toMatch(/No name, no phone, no email/);
    });

    it("reads the model's answer", () => {
      expect(parseCvSummary('{"summary":"  Je suis comptable.  "}')).toBe("Je suis comptable.");
      expect(parseCvSummary("Je suis comptable.")).toBe("Je suis comptable.");
      expect(parseCvSummary(null)).toBe("");
      expect(parseCvSummary(JSON.stringify({ summary: "a".repeat(3000) }))).toHaveLength(2000);
    });
  });

  describe("answer", () => {
    it("reads the structured answer", () => {
      expect(parseAnswer('{"reply":"Bonjour","needsHuman":true}')).toEqual({ reply: "Bonjour", needsHuman: true });
    });

    it("keeps plain text when the model did not answer in JSON", () => {
      expect(parseAnswer("Bonjour")).toEqual({ reply: "Bonjour", needsHuman: false });
      expect(parseAnswer('{"other":1}')).toEqual({ reply: '{"other":1}', needsHuman: false });
      expect(parseAnswer(null)).toEqual({ reply: "", needsHuman: false });
    });
  });

  describe("validation", () => {
    it("accepts a normal question and trims it", async () => {
      const parsed = await AssistantValidations.sendMessageZodSchema.parseAsync({ body: { text: "  Où est ma commande ?  " } });
      expect(parsed.body.text).toBe("Où est ma commande ?");
    });

    it("refuses empty, too long or a wrong mode", async () => {
      await expect(AssistantValidations.sendMessageZodSchema.parseAsync({ body: { text: " " } })).rejects.toThrow();
      await expect(AssistantValidations.sendMessageZodSchema.parseAsync({ body: { text: "a".repeat(501) } })).rejects.toThrow();
      await expect(AssistantValidations.sendMessageZodSchema.parseAsync({ body: { text: "Bonjour", mode: "admin" } })).rejects.toThrow();
    });
  });
});
