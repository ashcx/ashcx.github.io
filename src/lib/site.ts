export const site = {
  name: "Ash Chong",
  title: "Event Photography & Social Content | Ash Chong",
  description:
    "Corporate event photography and social media content for businesses and brands in Singapore, from large conferences to small studio launches.",
  whatsapp: "+65 8927 1158"
};

export const featuredEventFilm = {
  videoId: "BefG_TBCul0",
  posterUrl: "/media/films/airwallex-ecom-north/poster.webp",
  linkedinUrl: "https://www.linkedin.com/feed/update/urn:li:activity:7493109029649645568/",
  label: "Featured event film",
  title: "Airwallex x Ecom North.",
  titleLineTwo: "Built to Scale.",
  description:
    "A highlight film from the Airwallex × Ecom North Singapore Summit, bringing together speaker sessions, conversations, and moments from the event."
} as const;

export const eventFilms: { id: string; title: string; description: string; captions?: boolean }[] = [
  {
    id: "lsoooJVGEOg",
    title: "From Vision to Operations",
    description: "A recap of Resorts World Sentosa and Honeywell Technologies' media showcase on using big data, AI, and intelligent systems to optimize building energy and cooling.",
    captions: true
  },
  {
    id: "LffdpeBkFVk",
    title: "Beyond Borders",
    description: "An event recap featuring voices from Airwallex, SleekFlow, and ReturnHelper, alongside conversations from the e-commerce community."
  },
  {
    id: "BEXo0-zZhT4",
    title: "7 Years Young: A Birthday Highlight Film",
    description: "A same-day edit of a KPop Demon Hunters themed birthday party for a 7-year-old, filmed and edited on the day of the celebration. A fast-turnaround example for families and hosts who want the film while the party is still fresh."
  },
  {
    id: "SHuhZGxQrjg",
    title: "The Retail Growth Playbook",
    description: "A recap of the Airwallex and Singapore Retailers Association session on retail growth beyond Singapore, combining speaker perspectives with footage from the event."
  }
];

const walkingTourSlug = "exclusive-private-singapore-walking-tour-by-hello-singapore";

// Hand-picked entries for the home page; the validator fails when one has no published entry.
export const homepage = {
  // Carousel landscape sources: cover images in a curated order (up to 5).
  carouselLandscapeSlugs: [
    "corporate-night-safari-experience-for-visa-leadership",
    "h-ai-ai-festival-empowering-women-in-tech",
    "gracia-eze-wedding-shoot",
    "starrylight-paints-2024-new-year-celebration-fringe-activities",
    walkingTourSlug
  ],
  // Carousel portrait sources alternate between these galleries; the final slide is
  // the second-to-last photo of the walking tour.
  carouselPortraitSlugs: [
    "h-ai-ai-festival-empowering-women-in-tech",
    "eat-the-world-corporate-networking-food-tasting-experience"
  ],
  walkingTourSlug,
  socialLeadSlug: "corporate-lit-driven-beyond-a-lifetime-instagram",
  socialLifestyleSlug: "lifestyle-grace-soh-s26-gold-progress-instagram"
};

// Single source of truth for published pricing figures — referenced by the
// Photography/Social media "What to expect" sections and the Contact page
// pricing teaser, so a number only ever needs to change in one place.
export const pricing = {
  photography: {
    halfDay: 600,
    fullDay: 1400
  },
  content: {
    single: 350,
    campaign: 875,
    retainer: 1200
  }
};

export const terms = {
  turnaround: {
    photography: "Event galleries are delivered within 3 business days.",
    video: "Event video is delivered within 3 business days.",
    content: "A single video is delivered within 3 business days of filming."
  },
  rushDelivery: "Delivery within 1 business day or on the same day may be available by arrangement. Let’s discuss what you need before booking."
};

// Master switch: flip a section to `false` to hide it from the navbar, footer
// sitemap, home page, and sitemap.xml. The page itself still resolves if
// visited directly (soft-hide), so no routing changes are needed.
export const sections = {
  photography: true,
  video: true,
  content: true // Social media page
} satisfies Record<string, boolean>;

export const allNavItems = [
  { id: "photography", href: "/photography/", label: "Photography" },
  { id: "video", href: "/videography/", label: "Event video" },
  { id: "content", href: "/content/", label: "Social media" },
  { id: "contact", href: "/contact/", label: "Contact" }
] as const;

export const navItems = allNavItems.filter((item) => sections[item.id as keyof typeof sections] ?? true);
