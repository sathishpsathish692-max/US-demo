import { getStore } from "./store.mjs";
import { DEFAULT_ORG_ID } from "./seed-data.mjs";

const store = getStore();
const seeded = store.resetDemoData(DEFAULT_ORG_ID);
console.log(
  `Seeded demo database for ${seeded.organizations[0].name}: ` +
  `${seeded.leads.length} leads, ${seeded.appointments.length} appointments, ` +
  `${seeded.followUps.length} follow-ups, ${seeded.communications.length} communications.`
);
