import { registerWorkflows } from "@lovable.dev/workflows-sdk";

import { eventReminder } from "./event-reminder";

export default registerWorkflows({ workflows: [eventReminder] });
