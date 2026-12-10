import { IconInfoCircle } from "@tabler/icons-react";

// Shared look for every info popup (template: the Sounds and Letters tooltips).
// Headings are the app blue, body text the app's body grey, and notes,
// disclaimers and sources one size smaller. Only colours defined in
// tailwind.config.ts work here: Tailwind's gray-500/700/900 shades do not exist
// in this app, so classes such as text-gray-700 silently do nothing.
export const INFO_TITLE = "text-lg font-semibold text-primary";
export const INFO_HEADING = "mt-5 text-base font-semibold text-primary";
export const INFO_BODY = "text-sm leading-relaxed text-body dark:text-bodydark";
export const INFO_NOTE = "text-xs leading-relaxed text-body dark:text-bodydark";

/** Title row: blue info icon and blue title, clear of the close button. */
export const InfoTitle = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <div className="flex items-center gap-2 pr-10 text-primary">
    <IconInfoCircle size={22} stroke={2.2} aria-hidden="true" />
    <h3 id={id} className={INFO_TITLE}>
      {children}
    </h3>
  </div>
);
