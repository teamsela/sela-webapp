import mitt, { Emitter } from "mitt";

import { WordProps } from "./data";

type Events = {
    selectAllIdenticalWords: WordProps;
    // A classroom was created, renamed or deleted; the sidebar list should refresh.
    classroomsChanged: undefined;
    // Open the Help manual (profile menu > Sela Manual), optionally at one section,
    // or as the small window (the ⓘ pop-ups).
    openHelpManual: { sectionId?: string; minimized?: boolean };
};
  
export const eventBus: Emitter<Events> = mitt<Events>();
