import mitt, { Emitter } from "mitt";

import { WordProps } from "./data";

type Events = {
    selectAllIdenticalWords: WordProps;
    // A classroom was created, renamed or deleted; the sidebar list should refresh.
    classroomsChanged: undefined;
    // Open the Help manual (profile menu > Help & tutorial), optionally at one section.
    openHelpManual: { sectionId?: string };
};
  
export const eventBus: Emitter<Events> = mitt<Events>();
