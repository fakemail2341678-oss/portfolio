import { useContext } from "react";
import { InsideMain } from "./skip-link";

/** Whether the component renders inside the page's `<main>` (so it must not render another). */
export const useInsideMain = () => useContext(InsideMain);
