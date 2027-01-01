import { useEffect, useState } from "react";

// Narrower than this, few lines of poetry fit, above all with both languages.
const PHONE = "(max-width: 639px)";

/** The same as useIsPhone, asked once (false on the server). */
export const isPhoneNow = () =>
  typeof window !== "undefined" && Boolean(window.matchMedia?.(PHONE)?.matches);

/** Whether the screen is as narrow as a phone's. */
export const useIsPhone = () => {
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.(PHONE);
    if (!query) return;
    const update = () => setIsPhone(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isPhone;
};
