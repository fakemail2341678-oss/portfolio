import { useContext } from "react";
import { SectionHomeContext } from "./section-home";

/** The section's home link and heading face, or null for the site's own. */
export const useSectionHome = () => useContext(SectionHomeContext);
