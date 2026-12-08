import type { FAQItem } from "@/app/ui/assistance/faqAccordion";

export type WelcomeHero = {
  src: string;
  width: number;
  height: number;
  displayWidth?: number;
  alt: string;
};

export type InlineSegment = {
  text: string;
  bold?: boolean;
  italic?: boolean;
};

// A plain string, or a run of segments where some carry emphasis.
export type RichText = string | (string | InlineSegment)[];

export type WelcomeProseBlock = {
  kind: "prose";
  paragraphs: RichText[];
};

export type WelcomeExampleBlock = {
  kind: "example";
  heading: string;
  paragraphs: RichText[];
  imageSide: "left" | "right";
  image: {
    src: string;
    alt: string;
    width: number;
    height: number;
  };
};

export type WelcomeBlock = WelcomeProseBlock | WelcomeExampleBlock;

export type WelcomeSection = {
  heading: string;
  showHeading?: boolean;
  tagline?: string;
  hero?: WelcomeHero;
  blocks?: WelcomeBlock[];
  rows: FAQItem[];
};

export const defaultSection = "welcome";

// Welcome tab content from before the landing page redesign. Incompatible with
// the new landing sections, so it is not rendered; kept for reference, along
// with the welcome-* images it points to.
export const retiredSectionContent: Record<string, WelcomeSection> = {
  welcome: {
    heading: "Universal Brainstorming Nexus (Beta)",
    tagline:
      "Trade your insights to any subject imaginable for rewards and recognition",
    hero: {
      src: "/assets/welcome-nexus.png",
      width: 1024,
      height: 494,
      alt: "",
    },
    rows: [
      {
        question: "What is Ideologi?",
        paragraphs: [
          "Ideologi (pronounced “ideology”) is a new social media platform that turns group brainstorming into an entertaining and enlightening experience for participants and organizers seeking the best answers to any inquiry.",
          "It’s been designed from the ground up to break through the noise of online communication, while creating new possibilities for collaborative work, co-creative discovery, and high-speed consensus generation.",
        ],
        image: {
          src: "/assets/welcome-chair-rows.png",
          alt: "Two facing rows of grey chairs with a single red chair at the centre",
          width: 1024,
          height: 312,
        },
      },
      {
        question: "Is Ideologi free to join?",
        paragraphs: [
          "Membership is free, but the rewards for participation are limitless.",
          "As soon as you sign up, you’re provided a private digital wallet so that the rewards you earn for participation can be instantly redeemed at your convenience. Money, digital currencies, and even discounts for other products and services are all possible assets you can earn with your input.",
        ],
        image: {
          src: "/assets/welcome-red-chair.png",
          alt: "A single red egg chair",
          width: 320,
          height: 320,
          textOffsetClass: "md:pt-4",
        },
      },
      {
        question: "Can anyone organize a brainstorming session?",
        paragraphs: [
          "As a member, you have the power to summon the collective intelligence of the entire community.",
          "Any member can start a brainstorming session—which we call a hyperlogue—by posting its details on the platform, along with any funds to be awarded and the time limits for completing your tasks.",
        ],
        image: {
          src: "/assets/welcome-chair-rows.png",
          alt: "Two facing rows of grey chairs with a single red chair at the centre",
          width: 1024,
          height: 312,
        },
      },
      {
        question: "How do I join a hyperlogue?",
        paragraphs: [
          "Once the details of your hyperlogue are published, any member can submit an entry to participate.",
          "Since the collaborative methodology used for hyperlogues is designed to accommodate an unlimited number of entries, there are no limits as to how many members can join one. If there is an entry fee, the amount would be set by the initiator of the hyperlogue.",
        ],
        image: {
          src: "/assets/welcome-chair-easel.png",
          alt: "A grey chair facing an artist’s easel holding a da Vinci sketch",
          width: 170,
          height: 334,
          displayWidth: 140,
        },
      },
      {
        question: "How does a hyperlogue work?",
        paragraphs: [
          "Once your hyperlogue begins, participants begin working in concert with each other evaluating entries and providing feedback. Here are a few key features that make sure that it’s a productive experience for everyone.",
        ],
        bullets: [
          "Only participants are allowed to evaluate entries from other participants. Even the initiator of the hyperlogue is denied access to the entries and their ongoing evaluation until the hyperlogue is completed.",
          "The task of evaluating the entire stack of entries in a hyperlogue is divided up equally among participants to ease their individual workload and ensure that every entry is reviewed by multiple parties.",
          "Each entry is matched up and scored against other entries multiple times to create a statistically-inferred rank. As a true marketplace of ideas, explicit comparison is the only measure for discovering value.",
        ],
        image: {
          src: "/assets/welcome-hyperlogue-diagram.png",
          alt: "Chairs arranged in a circle around a prism, showing insight transmitted inward and comparative scoring and feedback returned to participants",
          width: 800,
          height: 600,
          layout: "below",
        },
      },
      {
        question: "Will I get to see the results for everyone?",
        paragraphs: [
          "Once your hyperlogue is complete, all of their comparative scores, as well as any anonymous feedback collected during the evaluation phase, are posted on the platform for everyone to see.",
          "In future versions of the platform, organizations will be able to create hyperlogues and their results that will only be viewable by their community.",
        ],
        image: {
          src: "/assets/welcome-results-page.png",
          alt: "A hyperlogue results page listing ranked entries with their mindshare scores and payouts",
          width: 1024,
          height: 733,
          displayWidth: 480,
        },
      },
      {
        question: "When do I get paid for my insights?",
        paragraphs: [
          "Finally, all of the funds reserved for your hyperlogue are distributed to participants based on the scores accumulated by their submissions.",
          "If the initiator of the hyperlogue had set up a participant contribution requirement, then they’ll receive a payment as well.",
          "What’s even more valuable than the financial rewards is the vetted content accumulated in the hyperlogues themselves. For initiators and participants alike, the value of these unique data sets could surpass all of the transaction fees and rewards paid and distributed to collect it!",
        ],
        image: {
          src: "/assets/welcome-coins.png",
          alt: "Three piles of gold coins with a lightbulb above each",
          width: 1024,
          height: 833,
          displayWidth: 480,
        },
      },
      {
        question: "Is this another Zero-Sum game of financial speculation?",
        paragraphs: [
          "What makes Ideologi such a positive-sum game (as opposed to the zero-to-negative-sum outcomes routinely expected with other speculative marketplaces) is that everyone can benefit from being part of its activity, if only to gain better insight on the topic of discussion:",
        ],
        bullets: [
          "Participants receive unbiased and virtually troll-proof feedback to their personal submissions and get to interact with other users who share the same subject-matter interest.",
          "Initiators can exchange financial rewards to divine the wisdom of the crowd for economic and social uses.",
          "Every member of Ideologi’s community has access to the collective intelligence gathered in all previous hyperlogues and an open invitation to all public hyperlogues in the future.",
        ],
        image: {
          src: "/assets/welcome-chairs-globe.png",
          alt: "Grey chairs arranged in a ring around a globe",
          width: 1024,
          height: 648,
          displayWidth: 480,
        },
      },
      {
        question: "Who would benefit from using Ideologi?",
        paragraphs: [],
        bullets: [
          "Online communities (including affinity groups, co-ops, blockchain DAOs, etc.) could use hyperlogues to solicit clearer insight from their members, increase engagement, and build camaraderie, all at the same time.",
          "Enterprises looking for innovative ways to co-develop new products, services, and intellectual property with staff members, partners, and customers without the need to deploy new IT infrastructure or software licenses.",
          "Governments and institutions seeking better tools for soliciting feedback for public works, referendums and initiatives in order to open up the decision-making process to the general public.",
        ],
        image: {
          src: "/assets/welcome-nexus-group.png",
          alt: "Six people seated in a ring around the Ideologi mark, surrounded by engineering sketches",
          width: 1024,
          height: 430,
          displayWidth: 480,
        },
      },
    ],
  },
};

export const sectionContent: Record<string, WelcomeSection> = {
  welcome: {
    heading: "Universal Brainstorming Nexus (beta)",
    tagline:
      "Trade your insights to any subject imaginable for rewards and recognition",
    rows: [],
  },
  hyperlogue: {
    heading: "A breakthrough in mass collaboration",
    showHeading: true,
    hero: {
      src: "/assets/welcome-hyperlogue-diagram.png",
      width: 800,
      height: 600,
      displayWidth: 600,
      alt: "Chairs arranged in a circle around a prism, showing insight transmitted inward and comparative scoring and feedback returned to participants",
    },
    blocks: [
      {
        kind: "prose",
        paragraphs: [
          "The hyperlogue collaboration process economizes attention (the most precious resource of any collaboration), provides validation (a benefit that is often neglected in social networks) and rewards merit (in a logically-fair manner) in order to integrate the collective wisdom of any crowd.",
          [
            "A ",
            { text: "hyperlogue", bold: true },
            "—which is short for ",
            {
              text: "hyper-tangential (group) dialogue",
              bold: true,
              italic: true,
            },
            "—is a new and elegant solution to the challenge of conducting mass collaboration. As its name implies, the hyperlogue process exploits the natural tendency of large group conversation to fragment into smaller different dimensions or tangents of dialogue and turns that into a part of the process.",
          ],
          [
            "The breakthrough in its design is the use of ",
            { text: "comparative sampling", bold: true, italic: true },
            " to reduce the effort needed by both initiators and individual participants to quickly connect, communicate, deliberate and reach consensus for any subject matter. It also removes the limitations commonly associated with conducting group brainstorming sessions (maximum number of participants, maximum number of allowable submissions, attention spans of participants, etc.). To the end users, this new methodology turns group brainstorming into an engaging collaborative experience.",
          ],
        ],
      },
      {
        kind: "example",
        heading: "“How will Humanity Reach the Stars?”",
        paragraphs: [
          "An online team of scientists, science fiction writers, and their fans evaluating each other’s speculations on world-changing technologies and their effects on life in the future. The subject for their current collaboration is “How will humanity reach the stars?”, with accolades being given to those who presented the most compelling or awe-inspiring concepts (as ranked by other participants).",
        ],
        imageSide: "left",
        image: {
          src: "/assets/welcome-stars-example.jpg",
          alt: "A hyperlogue evaluation screen comparing two starflight concepts, an Alcubierre warp drive against a Bussard ramjet, with a slider splitting 75 and 25 mindshares between them",
          width: 888,
          height: 1024,
        },
      },
      {
        kind: "prose",
        paragraphs: [
          [
            {
              text: "In a hyperlogue, participants exchange unique pairs of anonymous insights from other participants to evaluate and score against each other.",
              bold: true,
            },
            " This evaluation process is repeated multiple times, with a new pair of insights being sent to every participant for review after each match.",
          ],
          [
            "Participants have a chance to accumulate points called ",
            { text: "mindshares", bold: true },
            " each time a fellow participant anonymously evaluates their submitted content (called ",
            { text: "insights", bold: true },
            "). It’s important to note here that participants of a hyperlogue do not get to choose which insights they’ll evaluate and score, nor how many they will evaluate during the course of a hyperlogue. Instead, a sorting algorithm called CHASM creates unique pairs of insights which are randomly sent to other participants for evaluation. For each evaluation pairing, 100 mindshares are given to the evaluator for distribution between the two insights as they see fit. Therefore, the evaluator could choose to distribute all 100 mindshares to one insight and zero to another, or any combination in between (50/50, 65/35, 90/10, etc.). In addition to mindshare distribution, participants also have the option to add anonymous feedback to each insight they evaluate, which will be viewable to the participant who submitted it. This paired evaluation process is repeated multiple times for each participant and their insights until the system can create a relational ranking matrix (called an ",
            { text: "ideogram", bold: true },
            ") for every insight, which then completes the hyperlogue.",
          ],
        ],
      },
      {
        kind: "example",
        heading: "“What will be the best trade this week on Wall Street?”",
        paragraphs: [
          "Professional traders huddling alongside savvy retail investors seeking Alpha (and for bragging rights) in a trading pitch contest: “What will be the best trade this week on Wall Street?” The amount of financial rewards given to each participant is based on the scores they get from fellow traders.",
        ],
        imageSide: "right",
        image: {
          src: "/assets/welcome-trade-example.jpg",
          alt: "A hyperlogue evaluation screen comparing a Palantir call option against a long Ethereum position, with a slider splitting 40 and 60 mindshares between them",
          width: 888,
          height: 1024,
        },
      },
      {
        kind: "prose",
        paragraphs: [
          "For hyperlogues that do offer financial rewards through participation (money, cryptocurrency, privileges, access, etc.), individual payouts are determined by the total accumulated mindshares they received for their submission versus the total amount of mindshares distributed in a hyperlogue, prorated with the same percentage as the total amount crowdfunded by the initiator and/or their participants. This means that there’s never a “single winner” in terms of accumulating mindshare or receiving payouts. Instead, there would be a bell curve distribution across the entire population of participants.",
          [
            "The most surprising feature of a hyperlogue is that it can be used for price discovery for each individual insight in a set of insights, regardless of the number or content involved. This makes the hyperlogue methodology a novel solution for bringing the metaphor of a ",
            { text: "universal marketplace of ideas", bold: true, italic: true },
            " into a functional entity. The opportunities for such a service are as big as the collective ingenuity of its users.",
          ],
        ],
      },
    ],
    rows: [],
  },
  contact: {
    heading: "Contact",
    rows: [],
  },
};
