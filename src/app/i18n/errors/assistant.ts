import type { LocalizedMessages } from "./types";

/** The help assistant (AI). */
export const assistantErrors = {
  ASSISTANT_UNAVAILABLE: {
    en: "The assistant is not available right now. Please contact the support team.",
    fr: "L'assistant n'est pas disponible pour le moment. Veuillez contacter l'équipe d'assistance.",
  },
  ASSISTANT_DAILY_LIMIT: {
    en: "You have asked {limit} questions today, the daily maximum. Try again tomorrow or contact the support team.",
    fr: "Vous avez posé {limit} questions aujourd'hui, le maximum par jour. Réessayez demain ou contactez l'équipe d'assistance.",
  },
  ASSISTANT_BUSY: {
    en: "The assistant is very busy today. Please contact the support team.",
    fr: "L'assistant est très sollicité aujourd'hui. Veuillez contacter l'équipe d'assistance.",
  },
  ASSISTANT_FAILED: {
    en: "The assistant could not answer. Please try again in a moment.",
    fr: "L'assistant n'a pas pu répondre. Veuillez réessayer dans un instant.",
  },
  ASSISTANT_NOTHING_TO_SEND: {
    en: "Ask the assistant a question first, or write your request to the support team directly.",
    fr: "Posez d'abord une question à l'assistant, ou écrivez directement à l'équipe d'assistance.",
  },
  CV_AI_UNAVAILABLE: {
    en: "Writing with AI is not available right now. You can write your presentation yourself.",
    fr: "La rédaction par IA n'est pas disponible pour le moment. Vous pouvez écrire votre présentation vous-même.",
  },
  CV_AI_BUSY: {
    en: "Writing with AI is very busy today. Try again tomorrow, or write your presentation yourself.",
    fr: "La rédaction par IA est très sollicitée aujourd'hui. Réessayez demain, ou écrivez votre présentation vous-même.",
  },
  CV_AI_DAILY_LIMIT: {
    en: "You have used your {limit} AI texts for today. Try again tomorrow, or edit the text yourself.",
    fr: "Vous avez utilisé vos {limit} textes IA du jour. Réessayez demain, ou modifiez le texte vous-même.",
  },
  CV_AI_NEEDS_INFO: {
    en: "Add your profession, an experience or your skills first, so the AI has something true to write about.",
    fr: "Ajoutez d'abord votre métier, une expérience ou vos compétences, pour que l'IA écrive à partir d'informations vraies.",
  },
  CV_AI_FAILED: {
    en: "The text could not be written. Please try again in a moment.",
    fr: "Le texte n'a pas pu être rédigé. Veuillez réessayer dans un instant.",
  },
  ASSISTANT_TOO_FAST: {
    en: "Please wait a moment before asking another question.",
    fr: "Patientez un instant avant de poser une autre question.",
  },
} satisfies LocalizedMessages;
