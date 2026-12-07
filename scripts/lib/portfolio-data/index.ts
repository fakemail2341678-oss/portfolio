/**
 * The portfolio's content: the owner's profile and four products, nothing
 * invented (decision 0340). scripts/seed/portfolio.ts writes it to the
 * database (`pnpm db:seed portfolio`); replace it, or edit the content in the
 * admin (docs/guides/portfolio.md).
 */
export { capabilities } from "./capabilities.ts";
export { experience } from "./experience.ts";
export { posts } from "./posts/index.ts";
export { processSteps } from "./process.ts";
export { profile } from "./profile.ts";
export { projects } from "./projects/index.ts";
export { testimonials } from "./testimonials.ts";
