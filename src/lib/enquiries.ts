import { site } from "@lib/site";

type EnquiryService = "photography" | "video";

const generalMessage = `Hi Ash, I’d like to enquire about a project.

Service needed:
Date or timeframe:
Location:
Requirements:

Could you let me know your availability?`;

const serviceMessages: Record<EnquiryService, string> = {
  photography: `Hi Ash, I’d like to check your availability for photography.\n\nDate:\nVenue:\nEvent or shoot type:\nCoverage hours:\nRequirements:`,
  video: `Hi Ash, I’d like to check your availability for event video coverage.\n\nDate:\nVenue:\nCoverage hours:\nIntended use:\nVideo requirements:`
};

export const getWhatsAppUrl = (service?: EnquiryService): string => {
  const phone = site.whatsapp.replace(/\D/g, "");
  const text = encodeURIComponent(service ? serviceMessages[service] : generalMessage);
  return `https://api.whatsapp.com/send/?phone=${phone}&text=${text}&type=phone_number&app_absent=0`;
};

export const getBriefUrl = (service?: EnquiryService): string =>
  service ? `/contact/?service=${service}` : "/contact/";
